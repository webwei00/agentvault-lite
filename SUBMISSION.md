# Submission — AgentVault Lite

## Project name
**AgentVault Lite**

## Track
**AI Agent**

## One-line
A guardrailed on-chain spending vault that lets an owner safely delegate a
budget to a single autonomous AI agent — capped per call, kill-switchable,
and fully audited on-chain.

## Summary
Autonomous agents increasingly need to *pay* for things — API credits,
compute, data, tips to other agents. Handing an agent a raw private key is
reckless: one bad prompt and the wallet is drained. AgentVault Lite is the
guardrail layer. The owner funds a vault contract and grants spend rights
to exactly one approved agent address. That agent may call `agentSpend`,
but the contract enforces a per-call maximum, a global pause (kill switch),
and a balance floor — and every spend is written to an immutable on-chain
ledger with a human-readable reason. The owner can rotate the agent, change
the cap, or freeze the vault instantly. The agent can never escalate its own
privileges.

The dApp is a dark "vault console": a lock/coverage gauge, live guardrail
readout, an agent-spend terminal, and the reconstructed `AgentSpend` log —
all reading and writing against the live deployment.

## Deployed contract (BOT Chain / Bohr testnet)
- **Network:** Bohr / BOT Chain Testnet
- **Chain ID:** `968`
- **RPC:** `https://rpc.bohr.life`
- **Contract:** `AgentVaultLite`
- **Address:** `0xBfB848344bAD60F7EDEEDcbBa287b44aAa149f9c`
- **Transaction hash:** `0x13c48d68bb6b45232746c9473b8cc2e7ea86bde76f70b7719a40311701e6f49c`
- **Explorer (address):** https://scan.bohr.life/address/0xBfB848344bAD60F7EDEEDcbBa287b44aAa149f9c
- **Explorer (tx):** https://scan.bohr.life/tx/0x13c48d68bb6b45232746c9473b8cc2e7ea86bde76f70b7719a40311701e6f49c

## Technical write-up — how it uses BOT Chain
- **Contract.** `AgentVaultLite` (Solidity 0.8.24) holds native BOT. State:
  `owner`, `approvedAgent`, `maxSpend`, `paused`. It exposes owner-only
  policy setters (`setApprovedAgent`, `setMaxSpend`, `setPaused`) and a
  single agent-only mover, `agentSpend(recipient, amount, reason)`.
- **On-chain enforcement.** `agentSpend` reverts unless the caller is the
  approved agent, the vault is unpaused, `amount <= maxSpend`, and the
  balance covers it — then transfers and emits
  `AgentSpend(agent, recipient, amount, reason)`. Guardrails are contract
  logic, not UI suggestions.
- **Deployment.** Deployed to Bohr (chainId 968) via Hardhat over the
  `https://rpc.bohr.life` RPC. Address + tx hash are pinned in
  `deployments/bohr-testnet.json`, which is the single source of truth the
  frontend imports.
- **Frontend ↔ chain.** React + ethers v6. Reads use a `JsonRpcProvider`
  against the Bohr RPC (`owner/approvedAgent/maxSpend/paused` + vault
  balance). Writes route through the connected wallet's signer after an
  EIP-6963 wallet pick and an automatic `wallet_switchEthereumChain` /
  `wallet_addEthereumChain` to Bohr. The spend ledger is rebuilt live from
  `AgentSpend` logs via `queryFilter`, so the audit trail is read straight
  from chain state — nothing is stored off-chain.
- **Self-contained.** No external CDNs, fonts, or backends. `npm run build`
  produces a static bundle; all state lives on BOT Chain.

## Live demo
**https://agentvault-lite.vercel.app/** — the live vault console on Bohr. Browse the
guardrails and spend ledger with no wallet; connect as owner to set policy, or as the
approved agent to run an `agentSpend`.

## Run
```bash
npm install
npm run dev      # http://127.0.0.1:4314
```
Connect an injected EVM wallet; as owner deposit + set policy, then connect
the approved agent address and run an `agentSpend`.

## Next steps
- **ERC-20 support** so agents can hold and spend stablecoins, not just BOT.
- **Rolling daily/weekly budgets** in addition to per-call caps.
- **Allowlisted recipients** and per-recipient sub-limits.
- **Multi-agent roles** with independent caps under one vault.
- **Session keys / expiry** so an agent's authority auto-revokes.
- **Webhook + on-chain alert** when spends approach the cap or the vault is frozen.

## Draft X post
> Gave an AI agent a wallet and slept fine. 😴
>
> AgentVault Lite = a spending vault with a leash: one approved agent, a
> hard per-call cap, an instant kill switch, and every spend logged
> on-chain with a reason. Owner stays in control.
>
> Live on @BOTChain_ai testnet 🔒
> #AIAgents #Web3
