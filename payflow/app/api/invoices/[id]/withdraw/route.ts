import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getPrivateKeyForInvoice } from "@/lib/address-generator";
import {
  getAddressUtxos,
  calculateAdaBalance,
  getLatestBlock,
  submitTransaction,
} from "@/lib/blockfrost";
import { blake2b } from "@noble/hashes/blake2b";

function extractAddress(invoiceAddresses: any): string | null {
  if (!invoiceAddresses) return null;
  if (Array.isArray(invoiceAddresses)) {
    return invoiceAddresses[0]?.address || null;
  }
  // Some Supabase joins return an object when the relation is 1-1
  if (typeof invoiceAddresses === "object") {
    return (invoiceAddresses as any).address || null;
  }
  return null;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: invoiceId } = await params;
    console.log(`[Withdraw POST] Starting withdrawal for invoice: ${invoiceId}`);
    
    const supabase = await createClient();
    const serviceSupabase = await createServiceClient();

    // Get the current user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      console.log("[Withdraw POST] Unauthorized - no user");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { destinationAddress } = body;

    if (!destinationAddress) {
      return NextResponse.json(
        { error: "Destination address is required" },
        { status: 400 }
      );
    }

    // Validate destination address format
    if (
      !destinationAddress.startsWith("addr1") &&
      !destinationAddress.startsWith("addr_test1")
    ) {
      return NextResponse.json(
        { error: "Invalid Cardano address format" },
        { status: 400 }
      );
    }

    console.log(`[Withdraw POST] Destination: ${destinationAddress.slice(0, 20)}...`);

    // Get the invoice with address
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select(
        `
        *,
        invoice_addresses (address, derivation_path, derivation_index)
      `
      )
      .eq("id", invoiceId)
      .eq("user_id", user.id)
      .single();

    if (invoiceError) {
      console.error("[Withdraw POST] Invoice query error:", invoiceError);
      return NextResponse.json({ 
        error: "Invoice not found",
        details: invoiceError.message 
      }, { status: 404 });
    }

    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    // Cast to access nested properties
    const invoiceData = invoice as any;
    console.log(`[Withdraw POST] Invoice #${invoiceData.invoice_number}, status: ${invoiceData.status}`);
    
    let sourceAddress = extractAddress(invoiceData.invoice_addresses);

    // Fallback: fetch directly from invoice_addresses in case the join shape changes
    if (!sourceAddress) {
      const { data: addrRow } = await supabase
        .from("invoice_addresses")
        .select("address")
        .eq("invoice_id", invoiceId)
        .maybeSingle();
      sourceAddress = (addrRow as any)?.address || null;
    }

    if (!sourceAddress) {
      console.log("[Withdraw POST] No payment address found");
      return NextResponse.json(
        { error: "Invoice has no payment address. The payment address may not have been generated." },
        { status: 400 }
      );
    }

    console.log(`[Withdraw POST] Source address: ${sourceAddress.slice(0, 20)}...`);

    // Get UTXOs at source address
    const utxos = await getAddressUtxos(sourceAddress);
    console.log(`[Withdraw POST] Found ${utxos.length} UTXOs`);
    
    if (utxos.length === 0) {
      return NextResponse.json(
        { 
          error: "No funds available to withdraw",
          details: "The payment address has no unspent transaction outputs (UTXOs). This could mean: 1) No payments were made to this address, 2) Funds were already withdrawn, or 3) The invoice status was manually changed without an actual payment."
        },
        { status: 400 }
      );
    }

    // Calculate total balance
    const totalAda = calculateAdaBalance(utxos);
    console.log(`[Withdraw POST] Total balance: ${totalAda} ADA`);
    
    const fee = 0.3; // ~0.3 ADA fee estimate
    const amountToSend = totalAda - fee;

    if (amountToSend <= 0) {
      return NextResponse.json(
        { 
          error: "Insufficient balance to cover transaction fee",
          details: `Current balance: ${totalAda.toFixed(6)} ADA, Required fee: ~${fee} ADA`
        },
        { status: 400 }
      );
    }
    
    console.log(`[Withdraw POST] Amount to send: ${amountToSend} ADA (after ${fee} ADA fee)`);

    // Get private key for signing
    console.log(`[Withdraw POST] Getting private key for invoice #${invoiceData.invoice_number}`);
    const privateKey = await getPrivateKeyForInvoice(
      invoiceData.invoice_number,
      user.id
    );

    console.log("[Withdraw POST] Building transaction...");
    // Build and sign transaction using Cardano serialization lib
    const CardanoWasm = await import("@emurgo/cardano-serialization-lib-nodejs");

    // Build transaction inputs
    const txInputs = CardanoWasm.TransactionInputs.new();
    let totalInputLovelace = BigInt(0);

    for (const utxo of utxos) {
      const txHash = CardanoWasm.TransactionHash.from_bytes(
        Buffer.from(utxo.tx_hash, "hex")
      );
      txInputs.add(CardanoWasm.TransactionInput.new(txHash, utxo.output_index));

      const adaAmount = utxo.amount.find((a) => a.unit === "lovelace");
      if (adaAmount) {
        totalInputLovelace += BigInt(adaAmount.quantity);
      }
    }

    // Build transaction output
    const txOutputs = CardanoWasm.TransactionOutputs.new();
    const destAddr = CardanoWasm.Address.from_bech32(destinationAddress);
    const feeLovelace = BigInt(Math.floor(fee * 1_000_000));
    const outputLovelace = totalInputLovelace - feeLovelace;

    const value = CardanoWasm.Value.new(
      CardanoWasm.BigNum.from_str(outputLovelace.toString())
    );
    txOutputs.add(CardanoWasm.TransactionOutput.new(destAddr, value));

    // Get latest block for TTL
    const latestBlock = await getLatestBlock();
    const ttl = latestBlock.slot + 7200; // ~2 hours validity

    // Build transaction body (v1 tx, simple ADA-only withdrawal)
    const txBody = CardanoWasm.TransactionBody.new(
      txInputs,
      txOutputs,
      CardanoWasm.BigNum.from_str(feeLovelace.toString())
    );
    txBody.set_ttl(CardanoWasm.BigNum.from_str(ttl.toString()));

    // Hash and sign (CSL v15 has no hash_transaction helper; use blake2b-256 of tx body)
    const txBodyBytes = txBody.to_bytes();
    const txHashBytes = blake2b(txBodyBytes, { dkLen: 32 });
    const txHash = CardanoWasm.TransactionHash.from_bytes(Buffer.from(txHashBytes));
    const witnesses = CardanoWasm.TransactionWitnessSet.new();
    const vkeyWitnesses = CardanoWasm.Vkeywitnesses.new();
    vkeyWitnesses.add(CardanoWasm.make_vkey_witness(txHash, privateKey));
    witnesses.set_vkeys(vkeyWitnesses);

    // Create final transaction
    const transaction = CardanoWasm.Transaction.new(txBody, witnesses, undefined);

    // Submit transaction
    console.log("[Withdraw POST] Submitting transaction to blockchain...");
    let submittedTxHash: string;
    try {
      submittedTxHash = await submitTransaction(transaction.to_bytes());
      // Blockfrost may return the hash as plain text; strip any accidental quotes
      submittedTxHash = submittedTxHash.replace(/"/g, "").trim();
      console.log(`[Withdraw POST] Transaction submitted: ${submittedTxHash}`);
    } catch (submitError) {
      console.error("[Withdraw POST] Transaction submission failed:", submitError);
      return NextResponse.json(
        {
          error: "Transaction submission failed",
          details: submitError instanceof Error ? submitError.message : "Unknown error",
        },
        { status: 500 }
      );
    }

    // Record withdrawal in database
    const { error: withdrawalError } = await (serviceSupabase as any)
      .from("withdrawals")
      .insert({
        user_id: user.id,
        invoice_ids: [invoiceId],
        destination_address: destinationAddress,
        amount: amountToSend.toFixed(6),
        currency: "ADA",
        tx_hash: submittedTxHash,
        status: "completed", // Mark as completed once submitted; no extra confirmations required
      });

    if (withdrawalError) {
      console.error("[Withdraw POST] Error recording withdrawal:", withdrawalError);
      // Still return success since the transaction was submitted
    }

    console.log(`[Withdraw POST] Withdrawal complete: ${amountToSend} ADA sent`);
    return NextResponse.json({
      success: true,
      txHash: submittedTxHash,
      amount: amountToSend,
      fee,
    });
  } catch (err) {
    console.error("[Withdraw POST] Error:", err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to process withdrawal",
        details: err instanceof Error ? err.stack : undefined,
      },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: invoiceId } = await params;
    console.log(`[Withdraw GET] Checking balance for invoice: ${invoiceId}`);
    
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      console.log("[Withdraw GET] Unauthorized - no user");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get the invoice with address
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select(
        `
        *,
        invoice_addresses (address)
      `
      )
      .eq("id", invoiceId)
      .eq("user_id", user.id)
      .single();

    if (invoiceError) {
      console.error("[Withdraw GET] Invoice query error:", invoiceError);
      return NextResponse.json({ 
        error: "Invoice not found",
        details: invoiceError.message 
      }, { status: 404 });
    }

    if (!invoice) {
      console.log("[Withdraw GET] Invoice not found for id:", invoiceId);
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const invoiceDataGet = invoice as any;
    console.log(`[Withdraw GET] Invoice found: #${invoiceDataGet.invoice_number}, status: ${invoiceDataGet.status}`);
    console.log(`[Withdraw GET] Invoice addresses:`, invoiceDataGet.invoice_addresses);
    
    let address = extractAddress(invoiceDataGet.invoice_addresses);

    // Fallback: fetch address directly if relation shape is object not array
    if (!address) {
      const { data: addrRow } = await supabase
        .from("invoice_addresses")
        .select("address")
        .eq("invoice_id", invoiceId)
        .maybeSingle();
      address = (addrRow as any)?.address || null;
    }

    if (!address) {
      console.log("[Withdraw GET] No payment address found for invoice");
      return NextResponse.json({
        available: false,
        balance: 0,
        message: "No payment address generated for this invoice",
        invoiceStatus: invoiceDataGet.status,
      });
    }

    console.log(`[Withdraw GET] Checking UTXOs for address: ${address.slice(0, 20)}...`);
    
    // Check balance
    const utxos = await getAddressUtxos(address);
    const balance = calculateAdaBalance(utxos);
    
    console.log(`[Withdraw GET] Found ${utxos.length} UTXOs, balance: ${balance} ADA`);

    return NextResponse.json({
      available: balance > 0.5, // Need at least 0.5 ADA to cover fees
      balance,
      utxoCount: utxos.length,
      address: address.slice(0, 20) + "...", // Partial address for debugging
      invoiceStatus: invoiceDataGet.status,
    });
  } catch (err) {
    console.error("[Withdraw GET] Error:", err);
    return NextResponse.json(
      { 
        error: "Failed to check withdrawal status",
        details: err instanceof Error ? err.message : "Unknown error"
      },
      { status: 500 }
    );
  }
}
