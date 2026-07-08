import React, { useEffect, useState, useCallback } from "react";
import { createRoot } from "react-dom/client";
import { ethers } from "ethers";
import {
  VAULT_ADDRESS,
  EXPLORER_ADDRESS_URL,
  explorerTx,
  vaultWriter,
  readVaultState,
  readSpendLedger
} from "./chain";
import { KeyholderConnect } from "./KeyholderConnect";
import { ensureBohrNetwork, getWalletProvider } from "./wallet";
import "./console.css";

const short = (v) => (v ? `${v.slice(0, 6)}…${v.slice(-4)}` : "—");
const ZERO = "0x0000000000000000000000000000000000000000";
const eq = (a, b) => a && b && a.toLowerCase() === b.toLowerCase();

// Gauge: how full is the vault relative to one max-spend allowance.
function coverageRatio(balanceEth, maxSpendEth) {
  const b = Number(balanceEth) || 0;
  const m = Number(maxSpendEth) || 0;
  if (m <= 0) return 0;
  return Math.min(b / m, 1);
}

function LockGauge({ ratio, paused }) {
  const size = 132;
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const filled = c * ratio;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="gauge">
      <circle cx={size / 2} cy={size / 2} r={r} className="gauge-track" strokeWidth={stroke} fill="none" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        className={`gauge-fill ${paused ? "muted" : ""}`}
        strokeWidth={stroke}
        fill="none"
        strokeDasharray={`${filled} ${c - filled}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <g className="gauge-lock">
        <rect x={size / 2 - 15} y={size / 2 - 4} width="30" height="24" rx="4" />
        <path d={`M ${size / 2 - 9} ${size / 2 - 4} v -7 a 9 9 0 0 1 18 0 v 7`} fill="none" strokeWidth="4" />
      </g>
    </svg>
  );
}

function App() {
  const [account, setAccount] = useState("");
  const [state, setState] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [status, setStatus] = useState({ tone: "idle", text: "Reading vault state from BOT Chain…" });
  const [form, setForm] = useState({
    agent: "",
    maxSpend: "0.01",
    fund: "0.01",
    payTo: "",
    payAmount: "0.001",
    reason: ""
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const refresh = useCallback(async () => {
    const [s, l] = await Promise.all([readVaultState(), readSpendLedger().catch(() => [])]);
    setState(s);
    setLedger(l);
  }, []);

  useEffect(() => {
    refresh()
      .then(() => setStatus({ tone: "ok", text: "Live vault state loaded." }))
      .catch(() => setStatus({ tone: "err", text: "Could not reach the vault contract." }));
  }, [refresh]);

  const isOwner = state && eq(account, state.owner);
  const isAgent = state && eq(account, state.approvedAgent);

  async function guardedTx(label, fn) {
    try {
      setStatus({ tone: "pending", text: `Awaiting wallet signature — ${label}…` });
      const vault = await vaultWriter();
      const tx = await fn(vault);
      setStatus({ tone: "pending", text: `Broadcast ${short(tx.hash)} — waiting for confirmation…` });
      await tx.wait();
      setStatus({ tone: "ok", text: `${label} confirmed on-chain.` });
      await refresh();
    } catch (e) {
      setStatus({ tone: "err", text: e.shortMessage || e.reason || e.message });
    }
  }

  const setAgent = () =>
    guardedTx("Assign approved agent", (v) => v.setApprovedAgent(form.agent.trim()));
  const setMax = () =>
    guardedTx("Update max-spend policy", (v) => v.setMaxSpend(ethers.parseEther(form.maxSpend || "0")));
  const togglePause = () =>
    guardedTx(state?.paused ? "Resume vault" : "Freeze vault", (v) => v.setPaused(!state.paused));
  const agentSpend = () =>
    guardedTx("Agent spend", (v) =>
      v.agentSpend(form.payTo.trim(), ethers.parseEther(form.payAmount || "0"), form.reason || "unspecified")
    );

  async function fundVault() {
    try {
      setStatus({ tone: "pending", text: "Awaiting funding signature…" });
      const provider = getWalletProvider();
      await ensureBohrNetwork(provider);
      await provider.request({ method: "eth_requestAccounts" });
      const bp = new ethers.BrowserProvider(provider);
      const signer = await bp.getSigner();
      const tx = await signer.sendTransaction({
        to: VAULT_ADDRESS,
        value: ethers.parseEther(form.fund || "0")
      });
      setStatus({ tone: "pending", text: `Funding ${short(tx.hash)} — confirming…` });
      await tx.wait();
      setStatus({ tone: "ok", text: "Vault funded." });
      await refresh();
    } catch (e) {
      setStatus({ tone: "err", text: e.shortMessage || e.message });
    }
  }

  const ratio = state ? coverageRatio(state.balanceEth, state.maxSpendEth) : 0;
  const armed = state && !state.paused && state.approvedAgent !== ZERO;

  return (
    <div className="console">
      <header className="masthead">
        <div className="mark">
          <span className="mark-glyph"><img src="/logo.svg" width="38" height="38" alt="AgentVault Lite" /></span>
          <div>
            <b>AGENTVAULT</b>
            <small>Lite · autonomous-agent treasury guardrails</small>
          </div>
        </div>
        <div className="masthead-right">
          <span className={`net-pill ${state ? "up" : ""}`}>BOT Chain · 968</span>
          <KeyholderConnect account={account} onConnected={(a) => { setAccount(a); refresh(); }} />
        </div>
      </header>

      <div className={`statusbar ${status.tone}`}>
        <span className="status-dot" />
        {status.text}
      </div>

      <main className="grid">
        {/* CENTRAL VAULT / GAUGE */}
        <section className="panel vault-core">
          <div className="panel-tag">Vault seal</div>
          <div className={`seal ${state?.paused ? "frozen" : armed ? "armed" : ""}`}>
            <LockGauge ratio={ratio} paused={state?.paused} />
            <div className="seal-state">
              {state?.paused ? "FROZEN" : armed ? "ARMED" : "STANDBY"}
            </div>
          </div>
          <dl className="core-facts">
            <div>
              <dt>Held balance</dt>
              <dd>{state ? Number(state.balanceEth).toFixed(4) : "—"} <em>BOT</em></dd>
            </div>
            <div>
              <dt>Max spend / call</dt>
              <dd>{state ? Number(state.maxSpendEth).toFixed(4) : "—"} <em>BOT</em></dd>
            </div>
            <div>
              <dt>Coverage</dt>
              <dd>{(ratio * 100).toFixed(0)}<em>%</em></dd>
            </div>
          </dl>
          <a className="explore-link" href={EXPLORER_ADDRESS_URL} target="_blank" rel="noreferrer">
            {VAULT_ADDRESS} ↗
          </a>
        </section>

        {/* GUARDRAILS COLUMN */}
        <section className="panel">
          <div className="panel-tag">Guardrails</div>

          <div className="guard-row">
            <span className="guard-label">Owner</span>
            <span className="guard-val mono" title={state?.owner}>
              {short(state?.owner)} {isOwner && <b className="you">you</b>}
            </span>
          </div>

          <div className="guard-row">
            <span className="guard-label">Approved agent</span>
            <span className="guard-val mono" title={state?.approvedAgent}>
              {state?.approvedAgent === ZERO ? "none set" : short(state?.approvedAgent)}
              {isAgent && <b className="you">you</b>}
            </span>
          </div>

          <div className="guard-row">
            <span className="guard-label">Kill switch</span>
            <span className={`badge ${state?.paused ? "red" : "green"}`}>
              {state?.paused ? "PAUSED" : "ACTIVE"}
            </span>
          </div>

          <button
            className={`freeze-btn ${state?.paused ? "resume" : ""}`}
            disabled={!isOwner}
            onClick={togglePause}
          >
            {state?.paused ? "▶ Resume vault" : "⏻ Emergency freeze"}
          </button>

          <div className="fieldset">
            <label>Approved agent address</label>
            <input value={form.agent} onChange={(e) => set("agent", e.target.value)} placeholder="0x…" />
            <button className="amber" disabled={!isOwner} onClick={setAgent}>Authorize agent</button>
          </div>

          <div className="fieldset">
            <label>Max spend per call (BOT)</label>
            <input value={form.maxSpend} onChange={(e) => set("maxSpend", e.target.value)} />
            <button className="amber" disabled={!isOwner} onClick={setMax}>Set spend cap</button>
          </div>

          {!isOwner && <p className="hint">Owner controls are locked — connect the owner keyholder to edit policy.</p>}
        </section>

        {/* OPERATIONS COLUMN */}
        <section className="panel">
          <div className="panel-tag">Operations</div>

          <div className="fieldset">
            <label>Fund the vault (BOT)</label>
            <input value={form.fund} onChange={(e) => set("fund", e.target.value)} />
            <button className="ghost" onClick={fundVault}>Deposit to vault</button>
          </div>

          <div className="agent-console">
            <div className="agent-console-head">
              <span>Agent spend</span>
              <span className={`badge sm ${isAgent ? "green" : "grey"}`}>
                {isAgent ? "authorized" : "agent-only"}
              </span>
            </div>
            <label>Recipient</label>
            <input value={form.payTo} onChange={(e) => set("payTo", e.target.value)} placeholder="0x…" />
            <label>Amount (BOT)</label>
            <input value={form.payAmount} onChange={(e) => set("payAmount", e.target.value)} />
            <label>Reason (logged on-chain)</label>
            <input value={form.reason} onChange={(e) => set("reason", e.target.value)} placeholder="e.g. API credits top-up" />
            <button className="spend-btn" disabled={!isAgent || state?.paused} onClick={agentSpend}>
              Execute agentSpend
            </button>
            {state?.paused && isAgent && <p className="hint red">Vault is frozen — spends are blocked.</p>}
          </div>
        </section>
      </main>

      {/* SPEND LEDGER */}
      <section className="panel ledger">
        <div className="panel-tag">Immutable spend ledger · on-chain AgentSpend log</div>
        {ledger.length === 0 ? (
          <p className="ledger-empty">No agent spends recorded yet. Every agentSpend call appends a permanent, reasoned entry here.</p>
        ) : (
          <table className="ledger-table">
            <thead>
              <tr><th>Block</th><th>Agent</th><th>Recipient</th><th>Amount</th><th>Reason</th><th>Tx</th></tr>
            </thead>
            <tbody>
              {ledger.map((row) => (
                <tr key={row.txHash}>
                  <td className="mono">#{row.block}</td>
                  <td className="mono">{short(row.agent)}</td>
                  <td className="mono">{short(row.recipient)}</td>
                  <td className="amt">{Number(row.amountEth).toFixed(4)} BOT</td>
                  <td className="reason">{row.reason || "—"}</td>
                  <td><a href={explorerTx(row.txHash)} target="_blank" rel="noreferrer">{short(row.txHash)} ↗</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <footer className="foot">
        AgentVault Lite — a guardrailed spending vault for a single autonomous agent. Live on BOT Chain testnet.
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
