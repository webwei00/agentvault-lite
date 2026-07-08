import React, { useEffect, useState } from "react";
import { connectWallet, discoverWallets } from "./wallet";

const short = (v) => (v ? `${v.slice(0, 6)}…${v.slice(-4)}` : "Connect keyholder");

// Wallet picker styled as a "keyholder" selector for the vault console.
export function KeyholderConnect({ account, onConnected }) {
  const [wallets, setWallets] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    discoverWallets().then(setWallets).catch(() => setWallets([]));
  }, []);

  async function pick(provider) {
    try {
      setError("");
      const address = await connectWallet(provider);
      onConnected(address);
      setOpen(false);
    } catch (e) {
      setError(e.shortMessage || e.message);
    }
  }

  const list = wallets.length
    ? wallets
    : [{ info: { name: "Injected wallet" }, provider: window.ethereum }];

  return (
    <div className="keyholder">
      <button
        type="button"
        className={`key-btn ${account ? "linked" : ""}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="key-dot" />
        {short(account)}
      </button>
      {open && (
        <div className="key-menu" role="menu">
          {list.map((w) => (
            <button
              key={w.info.rdns || w.info.name}
              type="button"
              onClick={() => pick(w.provider)}
            >
              {w.info.icon && <img src={w.info.icon} alt="" />}
              <span>{w.info.name}</span>
            </button>
          ))}
          {error && <p className="key-err">{error}</p>}
        </div>
      )}
    </div>
  );
}
