// On-chain access layer for the AgentVault Lite treasury contract.
// All reads go through a dedicated JSON-RPC provider; writes are routed
// through the connected wallet signer. The deployed address and explorer
// links are pinned in deployments/bohr-testnet.json and must not change.

import deployment from "../deployments/bohr-testnet.json";
import { ethers } from "ethers";
import { ensureBohrNetwork, getWalletProvider } from "./wallet";

export const VAULT_ADDRESS = deployment.address;
export const EXPLORER_ADDRESS_URL = deployment.explorerAddress;
export const EXPLORER_TX_URL = deployment.explorerTransaction;
export const RPC_URL = "https://rpc.bohr.life";
export const CHAIN_ID = deployment.chainId;

// Full guardrail surface of the vault: policy reads, owner controls,
// and the single agent-facing spend path plus its audit event.
export const VAULT_ABI = [
  "function owner() view returns (address)",
  "function approvedAgent() view returns (address)",
  "function maxSpend() view returns (uint256)",
  "function paused() view returns (bool)",
  "function setApprovedAgent(address agent)",
  "function setMaxSpend(uint256 newMaxSpend)",
  "function setPaused(bool isPaused)",
  "function agentSpend(address payable recipient, uint256 amount, string reason)",
  "event AgentSpend(address indexed agent, address indexed recipient, uint256 amount, string reason)"
];

const explorer = (hash) => `https://scan.bohr.life/tx/${hash}`;
export const explorerTx = explorer;

let readProviderSingleton = null;
function readProvider() {
  if (!readProviderSingleton) {
    readProviderSingleton = new ethers.JsonRpcProvider(RPC_URL, CHAIN_ID);
  }
  return readProviderSingleton;
}

// Read-only vault handle backed by the public RPC.
export function vaultReader() {
  return new ethers.Contract(VAULT_ADDRESS, VAULT_ABI, readProvider());
}

// Signer-bound vault handle. Ensures the wallet is on Bohr first.
export async function vaultWriter() {
  const walletProvider = getWalletProvider();
  if (!walletProvider) throw new Error("No EVM wallet detected.");
  await ensureBohrNetwork(walletProvider);
  const browserProvider = new ethers.BrowserProvider(walletProvider);
  const signer = await browserProvider.getSigner();
  return new ethers.Contract(VAULT_ADDRESS, VAULT_ABI, signer);
}

// Pull the live guardrail state in one round-trip-ish batch.
export async function readVaultState() {
  const vault = vaultReader();
  const provider = readProvider();
  const [owner, approvedAgent, maxSpend, paused, balance] = await Promise.all([
    vault.owner(),
    vault.approvedAgent(),
    vault.maxSpend(),
    vault.paused(),
    provider.getBalance(VAULT_ADDRESS)
  ]);
  return {
    owner,
    approvedAgent,
    maxSpend,
    maxSpendEth: ethers.formatEther(maxSpend),
    paused,
    balance,
    balanceEth: ethers.formatEther(balance)
  };
}

// Reconstruct the immutable spend ledger from AgentSpend logs.
export async function readSpendLedger(lookbackBlocks = 200000) {
  const vault = vaultReader();
  const provider = readProvider();
  const head = await provider.getBlockNumber();
  const from = head > lookbackBlocks ? head - lookbackBlocks : 0;
  const events = await vault.queryFilter(vault.filters.AgentSpend(), from, head);
  return events
    .map((log) => ({
      txHash: log.transactionHash,
      block: log.blockNumber,
      agent: log.args.agent,
      recipient: log.args.recipient,
      amount: log.args.amount,
      amountEth: ethers.formatEther(log.args.amount),
      reason: log.args.reason
    }))
    .reverse();
}
