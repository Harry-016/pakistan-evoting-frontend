import eVotingSystemArtifact from "./abis/eVotingSystem.json";
import EVTArtifact from "./abis/EVT.json";

// Wallet that opens Admin Portal and is set as contract owner on deploy
export const ADMIN_ADDRESS = "0x8A92eE482620685d24Ea0DB581677e9379Cd2390";

// ─── Deployed contract addresses ─────────────────────────────────────────────
export const CONTRACT_ADDRESSES = {
  eVotingSystem: "0x4B767a2856F695Cb1e797879236cfa306B5eC4F0",
  EVT:           "0x80F11925940F0aEF883B03B17fD9A4220aBF4302",
};

// ─── Ethereum Sepolia Testnet Network Info ──────────────────────────────────
export const NETWORK_INFO = {
  chainId: 11155111,
  chainName: "Sepolia",
  rpcUrls: [
    "https://ethereum-sepolia-rpc.publicnode.com",
    "https://rpc.sepolia.org",
    "https://1rpc.io/sepolia",
  ],
  blockExplorerUrls: ["https://sepolia.etherscan.io"],
  nativeCurrency: { name: "SepoliaETH", symbol: "ETH", decimals: 18 },
};

// ─── ABIs (Hardhat artifact format — has .abi property) ───────────────────────
export const ABIS = {
  eVotingSystem: (eVotingSystemArtifact as any).abi,
  EVT:           (EVTArtifact as any).abi,
};
