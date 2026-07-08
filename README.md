# AgentVault Lite

**A spending vault with a hard leash for one autonomous agent.**

Give an AI agent money and it will spend money. AgentVault Lite is the
piece in between: a treasury contract the *owner* funds and governs, and
that exactly *one* approved agent may draw from — never above a per-call
cap, never while the kill switch is pulled, and never without writing a
reason into a permanent on-chain ledger.

It ships as a dark "vault console": a lock gauge for coverage, a live
guardrail readout (owner, approved agent, kill switch, spend cap), an
agent spend terminal, and the immutable `AgentSpend` log rebuilt straight
from chain events.

Built for the **AI Agent** track on **BOT Chain** (Bohr testnet).

---

## The guardrails

| Guardrail | Enforced where | Meaning |
|-----------|----------------|---------|
| **Single approved agent** | `onlyAgent` modifier | Only one address can ever call `agentSpend`. Owner can rotate it. |
| **Per-call spend cap** | `require(amount <= maxSpend)` | No individual spend can exceed the policy limit. |
| **Kill switch** | `require(!paused)` | Owner can freeze all spends instantly, no migration needed. |
| **Reasoned audit trail** | `AgentSpend` event | Every spend emits `(agent, recipient, amount, reason)` — unforgeable, permanent. |
| **Balance floor** | `require(balance >= amount)` | The vault can never overdraw. |

Ownership and policy edits are `onlyOwner`. The agent holds spend rights
only — it can never change its own cap, unfreeze the vault, or reassign
itself.

---

## Deployed contract (do not redeploy)

| | |
|---|---|
| Network | Bohr / BOT Chain Testnet |
| Chain ID | `968` |
| RPC | `https://rpc.bohr.life` |
| Contract | `AgentVaultLite` |
| Address | `0xBfB848344bAD60F7EDEEDcbBa287b44aAa149f9c` |
| Deploy tx | `0x13c48d68bb6b45232746c9473b8cc2e7ea86bde76f70b7719a40311701e6f49c` |
| Explorer | https://scan.bohr.life/address/0xBfB848344bAD60F7EDEEDcbBa287b44aAa149f9c |

The console reads and writes against this exact deployment. The ABI in
`src/chain.js` matches the deployed bytecode.

---

## Run the console

```bash
npm install
npm run dev
```

Then open **http://127.0.0.1:4314**. Connect an injected EVM wallet
(MetaMask, Rabby, OKX…); the console adds/switches it to Bohr automatically.

Typical demo path:

1. **As owner** — deposit BOT, authorize an agent address, set the max
   spend cap.
2. **Flip the kill switch** — watch the seal turn red and spends lock.
3. **As the agent** (connect the approved address) — run an `agentSpend`
   with a recipient, amount, and reason.
4. The spend appears in the **immutable ledger** below, linked to its tx.

### Production build

```bash
npm run build      # emits dist/
npm run preview    # serves the built console on http://127.0.0.1:4414
```

---

## Layout

```
contracts/AgentVaultLite.sol   the vault + guardrails (Solidity 0.8.24)
scripts/deploy.cjs             hardhat deploy → writes deployments/*.json
deployments/bohr-testnet.json  pinned address + tx hash (source of truth)
src/chain.js                   ABI, RPC readers, ledger reconstruction
src/wallet.js                  EIP-6963 wallet discovery + Bohr guard
src/KeyholderConnect.jsx       wallet picker
src/App.jsx                    the vault console UI
src/console.css                dark-slate / amber theme
```

## Contracts

```bash
npm run contract:compile
# deploying requires PRIVATE_KEY in .env — see .env.example.
# The address above is already live; there is no need to redeploy.
```

No secrets are committed. `.env` is gitignored and absent from this repo.

## License

MIT.
