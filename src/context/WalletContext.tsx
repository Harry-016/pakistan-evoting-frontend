"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { ethers } from "ethers";
import { CONTRACT_ADDRESSES, ABIS, NETWORK_INFO, ADMIN_ADDRESS } from "@/config/contracts";

function isAdminWallet(addr: string | null | undefined) {
  return !!addr && addr.toLowerCase() === ADMIN_ADDRESS.toLowerCase();
}

// ─── Types ────────────────────────────────────────────────────────────────────
interface WalletContextState {
  address: string | null;
  provider: ethers.BrowserProvider | null;
  signer: ethers.JsonRpcSigner | null;
  eVotingContract: ethers.Contract | null;
  evtContract: ethers.Contract | null;
  isOwner: boolean;
  isCandidate: boolean;
  isRegistered: boolean;
  isVerified: boolean;
  networkError: string | null;
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
  refreshState: () => Promise<void>;
}

const WalletContext = createContext<WalletContextState | undefined>(undefined);

// ─── Helper: Safely get the injected ethereum provider ───────────────────────
// Works with MetaMask, Coinbase Wallet, Brave Wallet etc.
function getInjectedProvider(): any {
  if (typeof window === "undefined") return null;

  const { ethereum } = window as any;
  if (!ethereum) return null;

  // Multiple wallets installed → prefer MetaMask
  if (Array.isArray(ethereum.providers) && ethereum.providers.length > 0) {
    const mm = ethereum.providers.find((p: any) => p.isMetaMask);
    return mm ?? ethereum.providers[0];
  }

  return ethereum;
}

// ─── Helper: Switch to / Add Hardhat Local network ───────────────────────────
async function switchToCorrectNetwork(ethereum: any): Promise<boolean> {
  const targetChainHex = "0x" + NETWORK_INFO.chainId.toString(16); // 0x7A69

  try {
    const currentChain: string = await ethereum.request({ method: "eth_chainId" });
    if (currentChain.toLowerCase() === targetChainHex.toLowerCase()) return true;

    // Try switching first
    try {
      await ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: targetChainHex }],
      });
      return true;
    } catch (switchErr: any) {
      // 4902 = chain not found in MetaMask → add it
      if (switchErr.code === 4902 || switchErr.code === -32603) {
        await ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: targetChainHex,
              chainName: NETWORK_INFO.chainName,
              rpcUrls: NETWORK_INFO.rpcUrls,
              nativeCurrency: NETWORK_INFO.nativeCurrency,
              blockExplorerUrls: (NETWORK_INFO as any).blockExplorerUrls,
            },
          ],
        });
        return true;
      }
      throw switchErr;
    }
  } catch (err: any) {
    console.error("[Wallet] Network switch failed:", err);
    return false;
  }
}

// ─── Provider Component ───────────────────────────────────────────────────────
export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [signer, setSigner] = useState<ethers.JsonRpcSigner | null>(null);
  const [eVotingContract, setEVotingContract] = useState<ethers.Contract | null>(null);
  const [evtContract, setEvtContract] = useState<ethers.Contract | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [isCandidate, setIsCandidate] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);

  // ── Fetch on-chain voter / owner state ────────────────────────────────────
  const updateChainState = useCallback(
    async (sign: ethers.JsonRpcSigner, votingContract: ethers.Contract) => {
      try {
        const userAddr = await sign.getAddress();
        let chainOwner = false;
        try {
          const ownerAddr = await votingContract.owner();
          chainOwner = ownerAddr.toLowerCase() === userAddr.toLowerCase();
        } catch {
          chainOwner = false;
        }
        setIsOwner(chainOwner || isAdminWallet(userAddr));
        try {
          setIsCandidate(await votingContract.isCandidate(userAddr));
        } catch {
          setIsCandidate(false);
        }
        const info = await votingContract.voters(userAddr);
        let isAuthWallet = false;
        try {
          isAuthWallet = await votingContract.authorizedVoterWallets(userAddr);
        } catch {}
        setIsRegistered(info.isRegistered || isAuthWallet);
        setIsVerified(info.isVerified || isAuthWallet);
      } catch (err) {
        console.error("[Wallet] updateChainState error:", err);
      }
    },
    []
  );

  // ── Core connect logic (reused by button + auto-reconnect) ────────────────
  const _connect = useCallback(
    async (ethereum: any) => {
      // 1. Request account access → triggers MetaMask popup
      const accounts: string[] = await ethereum.request({
        method: "eth_requestAccounts",
      });
      if (!accounts || accounts.length === 0) return;

      // 2. Make sure we are on the right network
      const ok = await switchToCorrectNetwork(ethereum);
      if (!ok) {
        setNetworkError(
          `Please switch MetaMask to "${NETWORK_INFO.chainName}" (Chain ID ${NETWORK_INFO.chainId})`
        );
        return;
      }
      setNetworkError(null);

      // 3. Build ethers wrappers
      const prov = new ethers.BrowserProvider(ethereum);
      const sign = await prov.getSigner();
      const userAddr = await sign.getAddress();

      const voting = new ethers.Contract(
        CONTRACT_ADDRESSES.eVotingSystem,
        ABIS.eVotingSystem,
        sign
      );
      const evt = new ethers.Contract(
        CONTRACT_ADDRESSES.EVT,
        ABIS.EVT,
        sign
      );

      // 4. Save state
      setProvider(prov);
      setSigner(sign);
      setAddress(userAddr);
      setEVotingContract(voting);
      setEvtContract(evt);

      await updateChainState(sign, voting);
    },
    [updateChainState]
  );

  // ── Public connect (called by "Connect Wallet" button) ────────────────────
  const connectWallet = useCallback(async () => {
    const ethereum = getInjectedProvider();

    if (!ethereum) {
      alert(
        "⚠️ MetaMask not detected!\n\n" +
          "1. Install MetaMask extension from metamask.io\n" +
          "2. Unlock your MetaMask wallet\n" +
          "3. Refresh this page"
      );
      return;
    }

    try {
      await _connect(ethereum);
    } catch (err: any) {
      console.error("[Wallet] connectWallet error:", err);
      if (err.code === 4001) {
        // User rejected
        alert("Connection cancelled. Please click 'Connect' in MetaMask.");
      } else {
        alert("Wallet error: " + (err?.message ?? String(err)));
      }
    }
  }, [_connect]);

  // ── Disconnect ────────────────────────────────────────────────────────────
  const disconnectWallet = useCallback(() => {
    setAddress(null);
    setProvider(null);
    setSigner(null);
    setEVotingContract(null);
    setEvtContract(null);
    setIsOwner(false);
    setIsCandidate(false);
    setIsRegistered(false);
    setIsVerified(false);
    setNetworkError(null);
  }, []);

  // ── Refresh on-chain state (called after transactions) ───────────────────
  const refreshState = useCallback(async () => {
    if (signer && eVotingContract) {
      await updateChainState(signer, eVotingContract);
    }
  }, [signer, eVotingContract, updateChainState]);

  // ── Auto-reconnect + event listeners (only runs in browser) ──────────────
  useEffect(() => {
    const ethereum = getInjectedProvider();
    if (!ethereum) return; // no wallet → nothing to do

    // Silently reconnect if already authorized (no popup)
    ethereum
      .request({ method: "eth_accounts" })
      .then((accounts: string[]) => {
        if (accounts && accounts.length > 0) {
          _connect(ethereum).catch(console.error);
        }
      })
      .catch(() => {/* ignore */});

    // ── Listeners ──────────────────────────────────────────────────────────
    const onAccountsChanged = (accounts: string[]) => {
      if (accounts.length === 0) {
        disconnectWallet();
      } else {
        _connect(ethereum).catch(console.error);
      }
    };

    const onChainChanged = () => {
      // MetaMask recommends full reload on chain change
      window.location.reload();
    };

    ethereum.on("accountsChanged", onAccountsChanged);
    ethereum.on("chainChanged", onChainChanged);

    return () => {
      if (typeof ethereum.removeListener === "function") {
        ethereum.removeListener("accountsChanged", onAccountsChanged);
        ethereum.removeListener("chainChanged", onChainChanged);
      }
    };
  }, [_connect, disconnectWallet]);

  return (
    <WalletContext.Provider
      value={{
        address,
        provider,
        signer,
        eVotingContract,
        evtContract,
        isOwner,
        isCandidate,
        isRegistered,
        isVerified,
        networkError,
        connectWallet,
        disconnectWallet,
        refreshState,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export const useWallet = () => {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used within a WalletProvider");
  return ctx;
};
