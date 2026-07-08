// Wallet discovery + Bohr network guard for the vault console.
// Uses EIP-6963 multi-injected discovery with a window.ethereum fallback.

export const BOHR_HEX_CHAIN_ID = "0x3c8"; // 968
const BOHR_NETWORK_PARAMS = {
  chainId: BOHR_HEX_CHAIN_ID,
  chainName: "Bohr / BOT Chain Testnet",
  nativeCurrency: { name: "BOT", symbol: "BOT", decimals: 18 },
  rpcUrls: ["https://rpc.bohr.life"],
  blockExplorerUrls: ["https://scan.bohr.life"]
};

let activeProvider = null;

// Discover available injected EVM wallets (EIP-6963), falling back to
// a legacy window.ethereum entry if nothing announces itself.
export async function discoverWallets() {
  const found = new Map();

  const onAnnounce = (event) => {
    const { info, provider } = event.detail;
    found.set(info.rdns || info.name, { info, provider });
  };

  window.addEventListener("eip6963:announceProvider", onAnnounce);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise((r) => setTimeout(r, 250));
  window.removeEventListener("eip6963:announceProvider", onAnnounce);

  const alreadyListed = [...found.values()].some((w) => w.provider === window.ethereum);
  if (window.ethereum && !alreadyListed) {
    found.set("injected", {
      info: { name: window.ethereum.isMetaMask ? "MetaMask" : "Browser Wallet", rdns: "injected" },
      provider: window.ethereum
    });
  }
  return [...found.values()];
}

// Switch the wallet to Bohr, adding the network if it is unknown.
export async function ensureBohrNetwork(provider) {
  if (!provider) throw new Error("No EVM wallet provider found.");
  try {
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: BOHR_HEX_CHAIN_ID }]
    });
  } catch (error) {
    if (error.code !== 4902) throw error;
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [BOHR_NETWORK_PARAMS]
    });
  }
}

// Connect a specific provider (or the first discovered one) and return
// the active account address.
export async function connectWallet(provider) {
  const chosen = provider || (await discoverWallets())[0]?.provider;
  if (!chosen) throw new Error("Install MetaMask, Rabby, OKX, or another EVM wallet.");
  activeProvider = chosen;
  await ensureBohrNetwork(chosen);
  const [address] = await chosen.request({ method: "eth_requestAccounts" });
  return address;
}

export function getWalletProvider() {
  return activeProvider || window.ethereum || null;
}
