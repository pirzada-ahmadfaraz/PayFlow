Strategic Pivot: Web-Based SME Payment Solutions ("PayFlow")Hackathon Track: General DApp/AdoptionObjective: Build a "Stripe for Cardano" MVP in 30 hours.1. Executive SummaryThis report outlines the strategy to pivot from a Telegram bot to a web-based DApp. The goal is to build a "Payment Link Generator" that allows merchants to create professional, shareable invoices without needing a database or complex backend. This directly addresses the Adoption track by lowering the barrier to entry for Small and Medium Enterprises (SMEs) to accept ADA and Stablecoins (USDM).2. Visual Architecture & Algorithms2.1 System FlowchartThe following diagram illustrates the stateless architecture. No database is required for the MVP; all invoice data is encoded directly into the URL.Code snippetgraph TD
    subgraph Merchant_Flow
    A -->|Input: Item, Price, Currency| B(Generate Link Logic)
    B -->|Encode JSON to Base64| C
    C -->|Copy Link| D{Social Sharing}
    D -->|Twitter/WhatsApp/Telegram| E[Customer Clicks]
    end

    subgraph Customer_Flow
    E -->|Next.js Parses URL| F[Payment Landing Page]
    F -->|Dynamic OG Image Generated| G(Social Preview Card)
    F -->|Connect Wallet| H
    H -->|Check Balance| I{Has Funds?}
    I -- No --> J
    I -- Yes --> K
    end

    subgraph On_Chain_Logic
    K -->|Input: Customer UTXOs| L
    L -->|Output 1: Merchant Address + Token| M[Main Payment]
    L -->|Output 2: Platform Fee Address| N[1% Fee]
    L -->|Output 3: Customer Change| O
    L -->|Metadata: Order ID| P[On-Chain Proof]
    end
    
    P -->|Sign & Submit| Q
    Q -->|Block Confirmation| R
2.2 The "Stateless Invoice" AlgorithmThis algorithm ensures you can build the entire app using only a frontend framework (Next.js), significantly reducing complexity for the hackathon.Step 1: Link Generation (Merchant Side)JavaScript// Algorithm: Encode Invoice Data into URL
Function GeneratePaymentLink(MerchantAddress, Amount, AssetPolicyID, Memo):
    1. Create a JSON object:
       data = {
         "r": MerchantAddress,  // Recipient
         "a": Amount,           // Amount
         "c": AssetPolicyID,    // Currency (ADA or USDM)
         "m": Memo              // Item Name/Order ID
       }
    2. Convert JSON to String.
    3. Encode String to Base64 (to make it URL-safe).
       encodedData = Base64Encode(data)
    4. Return URL:
       "https://payflow.app/pay?q=" + encodedData
Step 2: Transaction Building (Customer Side)JavaScript// Algorithm: Construct Split Payment Transaction
Function BuildTransaction(Wallet, InvoiceData):
    1. Parse "q" param from URL -> Decode Base64 -> Get InvoiceData.
    
    2. Define Constants:
       FeeAddress = "addr_test..." // Your team's wallet
       FeePercentage = 0.01        // 1% Platform Fee
    
    3. Calculate Amounts:
       TotalAmount = InvoiceData.Amount
       PlatformFee = TotalAmount * FeePercentage
       MerchantAmount = TotalAmount - PlatformFee
    
    4. Handle "Min-ADA" (Crucial for Cardano Native Tokens):
       If Currency is NOT ADA (e.g., USDM):
          Calculate Minimum ADA required to send with the Token (approx 1.5 ADA).
          Add this Min-ADA to the TotalTransactionCost.
    
    5. Initialize MeshTxBuilder:
       tx = new Transaction({ initiator: Wallet })
    
    6. Add Outputs:
       // Output to Merchant
       tx.sendAssets(InvoiceData.MerchantAddress,)
       // Output to Platform (You)
       tx.sendAssets(FeeAddress,)
       // Add Metadata for Reconciliation
       tx.setMetadata(674, InvoiceData.Memo)
       
    7. Build & Sign:
       unsignedTx = tx.build()
       signedTx = Wallet.sign(unsignedTx)
       txHash = Wallet.submit(signedTx)
       
    8. Return txHash
3. Detailed Strategic Analysis3.1 Why Pivot from Telegram to Web?Trust & Branding: A web interface allows for a professional "Invoice Dashboard" that mimics Web2 giants like Stripe. Telegram bots often feel informal or risky to traditional business owners.1Platform Risk: Telegram has introduced "Telegram Stars" and restrictive policies on digital goods. A web DApp is censorship-resistant and complies with hackathon goals of "Open Ecosystem".3Rich UI: A web app allows you to generate Dynamic Open Graph Images. When a merchant shares their link, the preview image will automatically show "Invoice for 50 ADA" instead of a generic logo. This is a high-impact "wow factor" for judges.43.2 Tech Stack SelectionFrontend: Next.js (React). Chosen for its routing capabilities and Server-Side Rendering (SSR) needed for dynamic link previews.6Cardano SDK: MeshJS. Chosen over Lucid for this specific use case because Mesh has pre-built React components (<CardanoWallet />) and a high-level Transaction class that simplifies asset transfers and metadata attachment.7Smart Contract: Aiken (Optional but recommended). Use Aiken if you need to enforce complex vesting, but for a 30-hour sprint, standard MeshJS transactions are faster and safer.9Stablecoins:USDM (Mehen): Fiat-backed. Use this for the "SME/Business" demo. Policy ID (Preprod): c48cbb3d5e57ed56e276bc45f99ab39abe94e6cd7ac39fb402da47ad.11DJED: Algorithmic. Use as a backup or alternative option.134. Execution Plan (30-Hour Sprint)PhaseTimeTaskKey Technical Detail10h - 4hScaffoldingnpx create-mesh-app. Setup Blockfrost (Preprod) and local Yaci Devnet for fast testing.1424h - 10hLink LogicImplement the Base64 encoding/decoding logic. Create the "Merchant Form" (Item, Price).9310h - 18hTx BuilderImplement the BuildTransaction algorithm. Handle the Min-ADA calculation logic for native tokens (USDM).15418h - 22hSocial CardsUse @vercel/og to generate the dynamic receipt images. This makes the links "pop" on social media.4522h - 26hUI PolishApply a clean "Stripe-like" CSS theme. Add "Copy to Clipboard" and QR Code generation features.6626h - 30hPitch/DemoRecord the video. Do not demo live. Pre-record the flow: Generate Link -> Share -> Click -> Pay -> Confirm.5. Hackathon "Winning" Checklist[ ] Mobile First: The payment page must look perfect on a phone. Judges will likely open the link on their mobiles.16[ ] No Wallet Frictions: Use MeshJS to auto-detect installed wallets (Nami, Eternl, Flint).[ ] Real-World Asset: Use USDM on Preprod (or a mock token named USDM) to demonstrate stability. Do not just use ADA; merchants care about stable value.17[ ] Metadata: Show the transaction on Cardanoscan during the demo. Point out the "Order ID" in the metadata to prove it's a business-grade tool.18