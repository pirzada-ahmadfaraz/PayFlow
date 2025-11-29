# Hydra on Cardano: What It Is, Fit for Our Project, and Integration Path

## What Hydra Is
- Hydra is a family of isomorphic state channels (“Hydra Heads”) for Cardano. Participants lock UTxOs on L1, open a head, and transact off-chain with Cardano semantics (same scripts/UTxO rules). Closing rolls up the final UTxO set to L1.
- It gives sub-second finality for head participants, high throughput, and near-zero per-tx cost inside the head. It is not a rollup and does not let arbitrary outsiders transact unless they are head participants.
- Funds in a head are limited to what was committed when it opened; topping up generally requires closing/reopening (or pre-funding sufficiently).

## Fit for Our Project (ADA→USDA payflow for merchants)
- Primary payer flow (one-off customers) is not a good Hydra fit: they are ephemeral, would have to join a head, and we need Minswap on L1 for swaps.
- Best-fit use case: **merchant settlement channel** between us (platform) and a recurring merchant. We pre-fund a head with ADA/USDA liquidity, then credit/debit the merchant’s balance inside the head with instant finality and negligible fees. We settle back to L1 periodically.
- Secondary fit: **demo/latency wow-factor** in hackathon judging—show instant balance updates/withdrawals for opted-in merchants without waiting for L1.
- Non-fit: swapping (Minswap is L1), random payers, adding liquidity per invoice (heads aren’t designed for continual top-ups without reopening).

## Benefits We Can Get
- Instant settlement for participating merchants; no 20–40s L1 wait.
- Fee savings when sending many small payouts/refunds to the same merchant (amortize a single open/close fee over many transfers).
- Same Plutus/UTxO semantics, so we can reuse CSL transaction building and existing address formats.

## Limitations / Risks
- Head participants must lock funds up front; adding more later typically requires close/reopen. We need a funded buffer per merchant head.
- Only participants can transact; random customers stay on L1.
- Tooling is Haskell-first (hydra-node CLI/WebSocket). JS/TS support is via API calls, not a polished SDK.
- Operational overhead: run hydra-node(s), monitor, handle head lifecycle, and guard against loss of connectivity (though the head state is recoverable from snapshots).

## Recommended Integration Pattern (Merchant Settlement Head)
1) **Opt-in flag:** Merchants toggle “Hydra settlement” in their settings. Default stays L1.
2) **Provision Hydra head:** Run a platform hydra-node and have the merchant run one (or run both in custody for demo). Exchange verification/public keys.
3) **Fund the head:** Platform commits USDA (or ADA) liquidity sized for expected payouts. Merchant may optionally commit to enable refunds/bi-directional flows. Accept the one-time open/close L1 fee.
4) **Continue L1 payer flow:** Customer pays ADA → we detect → swap to USDA on L1 (Minswap). We keep the swapped USDA in a platform vault address (as designed).
5) **Credit via Hydra:** When swap confirms, we create an off-chain Hydra transaction that transfers USDA from the platform’s head UTxO to the merchant’s head UTxO (both already in the head). Update our DB ledger to mirror the head state.
6) **Withdraw/settle:** Merchant withdraws instantly inside the head (for intra-head spending) or requests L1 settlement. We fanout/close (or do a partial “decommit” when supported) to settle USDA to the merchant’s L1 address.
7) **Replenish:** When buffer runs low or after N cycles, close/fanout and reopen with fresh liquidity.

## Implementation Steps (codebase-level)
- **Config:** Add `hydra-node` endpoint(s), participant keys, and a “hydra_enabled” merchant flag in DB.
- **Service:** New `hydra/` module that wraps the hydra-node WebSocket/HTTP API for: open head, commit UTxOs, submit transactions, observe snapshots, close/fanout.
- **Ledger sync:** Extend our settlement service to mirror Hydra head balances (platform vs merchant) and mark which invoices/payouts are “in-head” vs “on L1”.
- **Lifecycle jobs:** Cron/task to (a) open heads for opted-in merchants, (b) monitor head health, (c) close/fanout on thresholds (time, buffer low, or merchant request).
- **Safety:** Pre-fund head with sufficient ADA to meet min-ADA for USDA outputs; enforce single in-flight operation per head; fall back to L1 payout if head unavailable.
- **Testing:** Local devnet with hydra-node docker images; scripted open→commit→pay→fanout flow; verify final UTxO on L1 matches expected balances.

## Quickstart (dev/test outline)
- Run a local cluster (example):
  ```bash
  docker run --rm -p 5001:5001 ghcr.io/input-output-hk/hydra-node:latest \
    --api-host 0.0.0.0 --api-port 5001 \
    --host 127.0.0.1 --port 5002 \
    --monitoring-port 6001 \
    --node-socket /node-ipc/node.socket \
    --network-magic 1 \
    --cardano-signing-key hydra-keys/party1.sk \
    --verification-key hydra-keys/party1.vk \
    --hydra-signing-key hydra-keys/party1.hsk \
    --hydra-verification-key hydra-keys/party1.hvk
  ```
  (Use matching keys/magic per env; for multi-party, run a node per participant.)
- Open a head, commit UTxOs, submit a simple ADA transfer inside the head, then close/fanout. Capture the final L1 UTxO to verify reconciliation.

## Where to Start in Our Project
- Add merchant flag + config scaffolding (DB + env).
- Prototype a small `hydraService` that can: `openHead()`, `commit()`, `submitTx(cbor)`, `fanout()`, and `observeSnapshots()` via WebSocket.
- For demo: run both party nodes locally, pre-fund a head with small ADA/USDA, and show instant merchant balance updates after a swap settles on L1 (we keep payer path unchanged).

## When Not to Use Hydra
- One-off customer payments (they aren’t participants).
- Frequent top-ups per invoice (head needs pre-funding or reopen).
- Swaps (DEX liquidity is on L1).
