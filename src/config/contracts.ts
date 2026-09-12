import eVotingSystemArtifact from "./abis/eVotingSystem.json";
import EVTArtifact from "./abis/EVT.json";

// Wallet that opens Admin Portal and is set as contract owner on deploy
export const ADMIN_ADDRESS = "0x041F913a616362e67CdcE5d476F6BDeC7776f309";

// ─── Deployed contract addresses ─────────────────────────────────────────────
export const CONTRACT_ADDRESSES = {
  eVotingSystem: "0xD9ECc4660549587A8c7655A4D219FcBed85CADbD",
  EVT:           "0x7f1FcfDcAE345708739fD324FE7E3AD6f5709BC1",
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
