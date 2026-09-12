"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@/context/WalletContext";
import { useNotification } from "@/context/NotificationContext";
import {
  Vote, Clock, CheckCircle, AlertTriangle, Award, ShieldAlert,
  Wallet, ArrowRight, UserCheck, Shield, AlertCircle, Sparkles,
  Activity, ExternalLink, Copy, Search, Flame, ShieldCheck, Check
} from "lucide-react";
import { ethers } from "ethers";
import { motion } from "framer-motion";
import Link from "next/link";

interface VoteAuditRecord {
  voter: string;
  candidateId: number;
  candidateName: string;
  partyName: string;
  imageURL?: string;
  blockNumber: number;
  txHash: string;
  timeStr: string;
  round?: number;
}

const GovButton = ({
  onClick, disabled, children, variant = "primary", fullWidth = false
}: {
  onClick?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "gold" | "danger" | "outline";
  fullWidth?: boolean;
}) => {
  const styles: Record<string, React.CSSProperties> = {
    primary: { background: "linear-gradient(135deg, #016630, #00A651)", color: "white", boxShadow: "0 4px 16px rgba(1,102,48,0.25)" },
    secondary: { background: "linear-gradient(135deg, #013220, #016630)", color: "white", boxShadow: "0 4px 16px rgba(1,50,32,0.25)" },
    gold: { background: "linear-gradient(135deg, #C9A84C, #F0D080)", color: "#013220", boxShadow: "0 4px 16px rgba(201,168,76,0.3)" },
    danger: { background: "linear-gradient(135deg, #dc2626, #ef4444)", color: "white", boxShadow: "0 4px 16px rgba(220,38,38,0.25)" },
    outline: { background: "white", color: "#016630", border: "1.5px solid #016630" },
  };
  return (
    <motion.button
      onClick={onClick}
      disabled={disabled}
      whileHover={!disabled ? { scale: 1.015, y: -1 } : {}}
      whileTap={!disabled ? { scale: 0.985 } : {}}
      style={{
        ...styles[variant],
        width: fullWidth ? "100%" : "auto",
        padding: "13px 28px",
        borderRadius: "12px",
        fontWeight: 800,
        fontSize: "15px",
        border: styles[variant]?.border || "none",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.45 : 1,
        display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
        transition: "all 0.2s ease",
      }}
    >
      {children}
    </motion.button>
  );
};

export default function VotingPoolPage() {
  const {
    address, eVotingContract, evtContract, isVerified,
    isOwner, isCandidate, refreshState, connectWallet
  } = useWallet();
  const { showNotification } = useNotification();
  const router = useRouter();

  const [isProcessing, setIsProcessing] = useState(false);
  const [electionState, setElectionState] = useState<number>(0);
  const [evtBalance, setEvtBalance] = useState("0");
  const [candidates, setCandidates] = useState<any[]>([]);
  const [candidateVotes, setCandidateVotes] = useState<Record<number, number>>({});
  const [totalCandidateVotes, setTotalCandidateVotes] = useState<Record<number, number>>({});
  const [hasVoted, setHasVoted] = useState(false);
  const [currentRound, setCurrentRound] = useState<number>(0);
  const [isVotingWindowOpen, setIsVotingWindowOpen] = useState(false);
  const [votingWindowEnd, setVotingWindowEnd] = useState<number>(0);
  const [remainingTimeStr, setRemainingTimeStr] = useState<string>("");
  const [candidateToVote, setCandidateToVote] = useState<any | null>(null);
  const [electionResult, setElectionResult] = useState<{
    winnerName: string;
    winnerVotes: number;
    isDraw: boolean;
    partyName: string;
    isZeroVotes: boolean;
  } | null>(null);

  // Live Audit Ledger State
  const [voteHistory, setVoteHistory] = useState<VoteAuditRecord[]>([]);
  const [historySearch, setHistorySearch] = useState("");
  const [historyRoundFilter, setHistoryRoundFilter] = useState<string>("all");
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [copiedTx, setCopiedTx] = useState<string | null>(null);

  // Exact countdown timer running every 1 second (supporting Days, Hours, Mins, Secs)
  useEffect(() => {
    const updateCountdown = () => {
      if (!isVotingWindowOpen || votingWindowEnd <= 0) {
        setRemainingTimeStr("");
        return;
      }
      const nowSec = Math.floor(Date.now() / 1000);
      const diff = votingWindowEnd - nowSec;
      if (diff <= 0) {
        setRemainingTimeStr("00:00 (Ended)");
        setIsVotingWindowOpen(false);
      } else {
        const d = Math.floor(diff / 86400);
        const h = Math.floor((diff % 86400) / 3600);
        const m = Math.floor((diff % 3600) / 60);
        const s = diff % 60;
        if (d > 0) {
          setRemainingTimeStr(`${d}d ${h}h ${m}m ${s}s`);
        } else if (h > 0) {
          setRemainingTimeStr(`${h}h ${m}m ${s}s`);
        } else {
          setRemainingTimeStr(`${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`);
        }
      }
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [isVotingWindowOpen, votingWindowEnd]);

  // Admin is allowed to observe the voting pool in Observer Mode without auto-redirect

  useEffect(() => {
    if (eVotingContract && address) loadPoolData();
  }, [eVotingContract, address]);

  // Auto-refresh every 15s
  useEffect(() => {
    const interval = setInterval(() => {
      if (eVotingContract && address) loadPoolData();
    }, 15000);
    return () => clearInterval(interval);
  }, [eVotingContract, address]);

  const loadPoolData = async () => {
    try {
      if (!eVotingContract || !evtContract || !address) return;
      const state = await eVotingContract.getElectionState();
      setElectionState(Number(state));
      const round = await eVotingContract.currentRound();
      const roundNum = Number(round);
      setCurrentRound(roundNum);

      // Voting window check from contract
      try {
        const active = await eVotingContract.isVotingActive();
        setIsVotingWindowOpen(active);
        const wEnd = await eVotingContract.votingEndTime();
        setVotingWindowEnd(Number(wEnd));
      } catch {
        const now = new Date();
        const pktHour = (now.getUTCHours() + 5) % 24;
        setIsVotingWindowOpen(pktHour >= 10 && pktHour < 17);
      }

      if (roundNum > 0) {
        const voted = await eVotingContract.hasVotedInRound(roundNum, address);
        setHasVoted(voted);
      }
      const bal = await evtContract.balanceOf(address);
      setEvtBalance(ethers.formatUnits(bal, 18));

      // Load candidates in active round & candidate vote counts
      const loadedCandidates = [];
      const votesMap: Record<number, number> = {};
      const totalVotesMap: Record<number, number> = {};
      let maxVotesCount = 0;
      let totalRoundVotes = 0;

      try {
        const count = await eVotingContract.getCandidateCount();
        for (let i = 0; i < Number(count); i++) {
          try {
            const c = await eVotingContract.candidates(i);
            if (c.isActive) {
              loadedCandidates.push(c);
              if (roundNum > 0) {
                try {
                  const v = await eVotingContract.votesInRound(roundNum, i);
                  const numVotes = Number(v);
                  votesMap[i] = numVotes;
                  totalRoundVotes += numVotes;
                  if (numVotes > maxVotesCount) maxVotesCount = numVotes;
                } catch {}

                let allRoundsVotes = 0;
                for (let r = 1; r <= roundNum; r++) {
                  try {
                    const vr = await eVotingContract.votesInRound(r, i);
                    allRoundsVotes += Number(vr);
                  } catch {}
                }
                totalVotesMap[i] = allRoundsVotes;
              }
            }
          } catch (err) {
            console.error(err);
          }
        }
      } catch {
        let i = 0;
        while (true) {
          try {
            const c = await eVotingContract.candidates(i);
            if (c.isActive) {
              loadedCandidates.push(c);
              if (roundNum > 0) {
                try {
                  const v = await eVotingContract.votesInRound(roundNum, i);
                  const numVotes = Number(v);
                  votesMap[i] = numVotes;
                  totalRoundVotes += numVotes;
                  if (numVotes > maxVotesCount) maxVotesCount = numVotes;
                } catch {}

                let allRoundsVotes = 0;
                for (let r = 1; r <= roundNum; r++) {
                  try {
                    const vr = await eVotingContract.votesInRound(r, i);
                    allRoundsVotes += Number(vr);
                  } catch {}
                }
                totalVotesMap[i] = allRoundsVotes;
              }
            }
            i++;
          } catch {
            break;
          }
        }
      }

      setCandidates(loadedCandidates);
      setCandidateVotes(votesMap);
      setTotalCandidateVotes(totalVotesMap);

      // Results evaluation when Election Ended
      if (Number(state) === 2) {
        try {
          const res = await eVotingContract.getElectionResult();
          const highestVotes = Number(res[2]);
          const isDraw = res[3];
          const rawWinnerName = res[1];

          // Condition 1: 0 votes cast across all candidates
          if (highestVotes === 0 || totalRoundVotes === 0) {
            setElectionResult({
              winnerName: "",
              winnerVotes: 0,
              isDraw: false,
              partyName: "",
              isZeroVotes: true,
            });
          }
          // Condition 2: Tie / Same votes cast
          else if (isDraw) {
            setElectionResult({
              winnerName: "",
              winnerVotes: highestVotes,
              isDraw: true,
              partyName: "",
              isZeroVotes: false,
            });
          }
          // Condition 3: Clear winner with highest votes
          else {
            let partyName = "";
            try {
              const cand = await eVotingContract.candidates(Number(res[0]));
              partyName = cand.partyName || "";
            } catch {}
            setElectionResult({
              winnerName: rawWinnerName,
              winnerVotes: highestVotes,
              isDraw: false,
              partyName,
              isZeroVotes: false,
            });
          }
        } catch {
          if (totalRoundVotes === 0) {
            setElectionResult({
              winnerName: "",
              winnerVotes: 0,
              isDraw: false,
              partyName: "",
              isZeroVotes: true,
            });
          }
        }
      } else {
        setElectionResult(null);
      }

      // Query on-chain VoteCast events for the Live Activity & Audit Ledger
      try {
        setIsLoadingHistory(true);
        const provider = eVotingContract.runner?.provider;
        const currentBlock = provider ? await provider.getBlockNumber() : 0;
        const fromBlock = Math.max(0, currentBlock - 9000);
        const filter = eVotingContract.filters.VoteCast();
        const events = await eVotingContract.queryFilter(filter, fromBlock);

        const historyList: VoteAuditRecord[] = [];
        for (let i = events.length - 1; i >= 0; i--) {
          const ev: any = events[i];
          const voter = ev.args ? ev.args[0] : "";
          const candId = ev.args ? Number(ev.args[1]) : 0;
          const matchedCand = loadedCandidates.find((c: any) => Number(c.id) === candId);

          let voteRound = roundNum;
          for (let r = 1; r <= roundNum; r++) {
            try {
              const voted = await eVotingContract.hasVotedInRound(r, voter);
              if (voted) {
                voteRound = r;
                break;
              }
            } catch {}
          }

          historyList.push({
            voter,
            candidateId: candId,
            candidateName: matchedCand?.name || `Candidate #${candId}`,
            partyName: matchedCand?.partyName || "Independent",
            imageURL: matchedCand?.imageURL,
            blockNumber: ev.blockNumber,
            txHash: ev.transactionHash,
            timeStr: `Block #${ev.blockNumber}`,
            round: voteRound,
          });
        }
        setVoteHistory(historyList);
      } catch (err) {
        console.warn("VoteCast queryFilter warning:", err);
      } finally {
        setIsLoadingHistory(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleTransaction = async (txCall: () => Promise<ethers.ContractTransactionResponse>, successMsg: string) => {
    if (!eVotingContract || isProcessing) return;
    setIsProcessing(true);
    try {
      showNotification("Waiting for MetaMask confirmation...", "pending");
      const tx = await txCall();
      showNotification("Transaction submitted to blockchain...", "info");
      await tx.wait();
      showNotification(successMsg, "success");
      await refreshState();
      await loadPoolData();
    } catch (err: any) {
      console.error(err);
      if (err.code === "ACTION_REJECTED" || err?.info?.error?.code === 4001) {
        showNotification("Transaction cancelled in MetaMask.", "error");
      } else {
        showNotification(err.reason || err.message || "Blockchain transaction failed.", "error");
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClaimToken = async () => {
    handleTransaction(
      () => eVotingContract!.claimVoteToken(),
      `✅ 1 EVT Voting Token Claimed for Round #${currentRound || 1}! You can now cast your ballot.`
    );
  };

  if (!address) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "75vh", padding: "24px" }}>
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          style={{
            background: "white", border: "1.5px solid #c8e6d4",
            borderRadius: "28px", padding: "64px 48px", textAlign: "center",
            maxWidth: "480px", boxShadow: "0 12px 48px rgba(1,100,50,0.12)",
          }}
        >
          <div style={{
            width: "88px", height: "88px", borderRadius: "24px",
            background: "linear-gradient(135deg, #013220, #016630)",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 24px", boxShadow: "0 8px 24px rgba(1,50,32,0.25)"
          }}>
            <Vote style={{ width: "44px", height: "44px", color: "#F0D080" }} />
          </div>
          <h2 style={{ fontSize: "26px", fontWeight: 900, color: "#013220", marginBottom: "12px" }}>
            Official Voting Pool
          </h2>
          <p style={{ color: "#4a6957", marginBottom: "32px", lineHeight: 1.6, fontSize: "15px" }}>
            Connect your registered voter MetaMask wallet to access the official ballot frame and cast your vote on the blockchain.
          </p>
          <GovButton onClick={connectWallet} variant="primary" fullWidth>
            <Wallet style={{ width: "18px", height: "18px" }} />
            Connect MetaMask Wallet
          </GovButton>
        </motion.div>
      </div>
    );
  }

  if (isCandidate) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "75vh", padding: "24px" }}>
        <div style={{
          background: "white", border: "1.5px solid #fde68a",
          borderRadius: "28px", padding: "56px 40px", textAlign: "center",
          maxWidth: "500px", boxShadow: "0 12px 48px rgba(245,158,11,0.12)",
        }}>
          <AlertTriangle style={{ width: "52px", height: "52px", color: "#f59e0b", margin: "0 auto 16px" }} />
          <h2 style={{ fontWeight: 900, color: "#b45309", marginBottom: "12px", fontSize: "24px" }}>Candidate Wallet Restricted</h2>
          <p style={{ color: "#4a6957", lineHeight: 1.6, fontSize: "15px", marginBottom: "24px" }}>
            This wallet is an officially registered candidate in the election. Candidates cannot cast votes for themselves or other candidates.
          </p>
          <Link href="/candidate" style={{ textDecoration: "none" }}>
            <GovButton variant="secondary" fullWidth>Go to Candidate Portal</GovButton>
          </Link>
        </div>
      </div>
    );
  }

  const isNADRAAuthorized = isVerified || Number(evtBalance) >= 1;

  return (
    <div style={{ background: "#f0faf4", minHeight: "calc(100vh - 64px)", padding: "36px 24px 80px" }}>
      <div style={{ maxWidth: "1280px", margin: "0 auto" }}>

        {/* ── Top Header Frame ── */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            background: "linear-gradient(135deg, #013220 0%, #014d25 50%, #016630 100%)",
            borderRadius: "24px",
            padding: "32px 40px",
            color: "white",
            boxShadow: "0 10px 40px rgba(1,50,32,0.25)",
            marginBottom: "32px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "24px",
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div style={{
            position: "absolute", right: "-40px", bottom: "-40px",
            width: "220px", height: "220px", borderRadius: "50%",
            background: "rgba(240,208,128,0.06)", pointerEvents: "none"
          }} />

          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: "rgba(240,208,128,0.18)", border: "1px solid rgba(240,208,128,0.35)", borderRadius: "20px", padding: "4px 14px", marginBottom: "12px" }}>
              <Vote style={{ width: "14px", height: "14px", color: "#F0D080" }} />
              <span style={{ color: "#F0D080", fontSize: "12px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px" }}>
                National Election Ballot · Round #{currentRound || 1}
              </span>
            </div>
            <h1 style={{ fontSize: "clamp(26px, 3.5vw, 36px)", fontWeight: 900, margin: "0 0 6px 0", letterSpacing: "-0.5px" }}>
              Official Voting Pool
            </h1>
            <p style={{ color: "rgba(255,255,255,0.85)", margin: 0, fontSize: "15px", maxWidth: "600px", lineHeight: 1.6 }}>
              Review the certified candidates below. Each verified voter holds <b>1 EVT token</b> to cast <b>1 immutable vote</b>.
            </p>
          </div>

          {/* Metric Status Badges */}
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <div style={{
              background: "rgba(255,255,255,0.1)",
              backdropFilter: "blur(10px)",
              border: "1px solid rgba(255,255,255,0.2)",
              borderRadius: "16px",
              padding: "12px 20px",
              textAlign: "center",
              minWidth: "120px",
            }}>
              <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.7)", textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.5px" }}>
                Voting Power
              </div>
              <div style={{ fontSize: "22px", fontWeight: 900, color: "#00ff88", marginTop: "2px" }}>
                {evtBalance} <span style={{ fontSize: "13px", color: "white" }}>EVT</span>
              </div>
            </div>

            <div style={{
              background: "rgba(255,255,255,0.1)",
              backdropFilter: "blur(10px)",
              border: "1px solid rgba(255,255,255,0.2)",
              borderRadius: "16px",
              padding: "12px 20px",
              textAlign: "center",
              minWidth: "160px",
            }}>
              <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.7)", textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.5px" }}>
                Voting Window
              </div>
              <div style={{ fontSize: "14px", fontWeight: 800, marginTop: "4px", color: isVotingWindowOpen ? "#00ff88" : "#F0D080", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                <Clock style={{ width: "15px", height: "15px" }} />
                {isVotingWindowOpen
                  ? remainingTimeStr
                    ? `⏳ ${remainingTimeStr} left`
                    : "Window Open"
                  : electionState === 1
                  ? "Closed"
                  : "Not Started"
                }
              </div>
            </div>

            <div style={{
              background: "rgba(255,255,255,0.1)",
              backdropFilter: "blur(10px)",
              border: "1px solid rgba(255,255,255,0.2)",
              borderRadius: "16px",
              padding: "12px 20px",
              textAlign: "center",
              minWidth: "140px",
            }}>
              <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.7)", textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.5px" }}>
                NADRA Status
              </div>
              <div style={{ fontSize: "14px", fontWeight: 800, marginTop: "4px", color: isNADRAAuthorized ? "#00ff88" : "#ff8080", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                <UserCheck style={{ width: "16px", height: "16px" }} />
                {isNADRAAuthorized ? "Verified Voter ✓" : "Pending Approval"}
              </div>
            </div>
          </div>
        </motion.div>

        {/* ── Warning if Not Authorized ── */}
        {!isNADRAAuthorized && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              padding: "18px 24px", background: "#fff8e6", border: "1.5px solid #fde68a",
              borderRadius: "18px", marginBottom: "32px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "16px"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <ShieldAlert style={{ width: "28px", height: "28px", color: "#b45309", flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 800, color: "#92400e", fontSize: "15px" }}>
                  Wallet Awaiting NADRA Authorization
                </div>
                <div style={{ fontSize: "13.5px", color: "#b45309", marginTop: "2px" }}>
                  Your wallet has not been authorized in NADRA records yet. You will automatically receive 1 EVT token once verified.
                </div>
              </div>
            </div>
            <Link href="/dashboard" style={{ textDecoration: "none" }}>
              <GovButton variant="gold">
                Register as Voter <ArrowRight style={{ width: "15px", height: "15px" }} />
              </GovButton>
            </Link>
          </motion.div>
        )}

        {/* ── Election Announcements & Results Section ── */}
        {hasVoted ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            style={{
              textAlign: "center", padding: "28px 24px",
              background: "linear-gradient(135deg, #e6f7ed, #f0faf4)",
              border: "1.5px solid #a7f3d0", borderRadius: "20px",
              marginBottom: "32px", boxShadow: "0 6px 24px rgba(1,100,50,0.06)"
            }}
          >
            <CheckCircle style={{ width: "44px", height: "44px", color: "#016630", margin: "0 auto 10px" }} />
            <h3 style={{ fontSize: "23px", fontWeight: 900, color: "#013220", margin: "0 0 6px" }}>
              Vote Cast & Permanently Recorded!
            </h3>
            <p style={{ color: "#4a6957", margin: 0, fontSize: "14.5px", maxWidth: "600px", marginInline: "auto" }}>
              Your vote for Round {currentRound} has been confirmed on the Ethereum blockchain. 1 EVT token burned. You cannot change your vote or cast another ballot.
            </p>
          </motion.div>
        ) : electionState === 0 ? (
          <div style={{
            display: "flex", alignItems: "center", gap: "16px",
            padding: "20px 24px", background: "#fff8e6", border: "1.5px solid #fde68a",
            borderRadius: "18px", marginBottom: "32px",
          }}>
            <ShieldAlert style={{ width: "28px", height: "28px", color: "#b45309", flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 800, color: "#92400e", fontSize: "16px" }}>
                Election Has Not Started Yet
              </div>
              <div style={{ fontSize: "14px", color: "#b45309", marginTop: "4px" }}>
                The administrator has not started the election timer. You can preview all registered candidates on the official ballot frame below.
              </div>
            </div>
          </div>
        ) : electionState === 1 && !isVotingWindowOpen ? (
          <div style={{
            display: "flex", alignItems: "center", gap: "16px",
            padding: "20px 24px", background: "#fff8e6", border: "1.5px solid #fde68a",
            borderRadius: "18px", marginBottom: "32px",
          }}>
            <Clock style={{ width: "28px", height: "28px", color: "#b45309", flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 800, color: "#92400e", fontSize: "16px" }}>
                Voting Window is Currently Closed
              </div>
              <div style={{ fontSize: "14px", color: "#b45309", marginTop: "4px" }}>
                The election is in progress, but the voting window is closed. Voting will be activated once the admin sets the window or uses Instant Start.
              </div>
            </div>
          </div>
        ) : electionState === 2 ? (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              padding: "36px 32px", borderRadius: "22px", marginBottom: "36px",
              background: electionResult?.isZeroVotes
                ? "linear-gradient(135deg, #f8fafc, #f1f5f9)"
                : electionResult?.isDraw
                ? "linear-gradient(135deg, #fffbeb, #fef3c7)"
                : "linear-gradient(135deg, #ecfdf5, #d1fae5)",
              border: `2px solid ${
                electionResult?.isZeroVotes
                  ? "#cbd5e1"
                  : electionResult?.isDraw
                  ? "#fde68a"
                  : "#6ee7b7"
              }`,
              textAlign: "center",
              boxShadow: "0 8px 30px rgba(0,0,0,0.05)"
            }}
          >
            {/* Condition 1: Zero Votes Cast */}
            {electionResult?.isZeroVotes ? (
              <div>
                <AlertCircle style={{ width: "48px", height: "48px", color: "#64748b", margin: "0 auto 12px" }} />
                <h3 style={{ fontSize: "24px", fontWeight: 900, color: "#334155", margin: "0 0 8px" }}>
                  ⚪ No Winner Announced — 0 Votes Cast
                </h3>
                <p style={{ color: "#64748b", margin: 0, fontSize: "15px", maxWidth: "550px", marginInline: "auto" }}>
                  No votes were cast during this round. A winner cannot be declared with zero votes. Admin may schedule a new voting window or reset the round.
                </p>
              </div>
            ) : electionResult?.isDraw ? (
              /* Condition 2: Tie Detected (Equal votes) */
              <div>
                <AlertTriangle style={{ width: "48px", height: "48px", color: "#b45309", margin: "0 auto 12px" }} />
                <h3 style={{ fontSize: "25px", fontWeight: 900, color: "#92400e", margin: "0 0 8px" }}>
                  🤝 Round Ended in a TIE! Next Round Required
                </h3>
                <div style={{ display: "inline-block", background: "#fde68a", color: "#92400e", padding: "4px 16px", borderRadius: "20px", fontWeight: 800, fontSize: "14px", marginBottom: "10px" }}>
                  Tied with {electionResult.winnerVotes} vote{electionResult.winnerVotes !== 1 ? "s" : ""} each
                </div>
                <p style={{ color: "#b45309", margin: "6px 0 0", fontSize: "15px", maxWidth: "600px", marginInline: "auto" }}>
                  Candidates received equal votes. The election administrator must trigger the <b>Runoff Round</b> from the Admin Portal to break the tie.
                </p>
              </div>
            ) : electionResult?.winnerName ? (
              /* Condition 3: Clear Winner */
              <div>
                <Award style={{ width: "52px", height: "52px", color: "#016630", margin: "0 auto 12px" }} />
                <h3 style={{ fontSize: "28px", fontWeight: 900, color: "#013220", margin: "0 0 8px" }}>
                  🏆 {electionResult.winnerName} Won the Election!
                </h3>
                {electionResult.partyName && (
                  <div style={{ display: "inline-block", background: "linear-gradient(135deg, #C9A84C, #F0D080)", color: "#013220", padding: "4px 18px", borderRadius: "16px", fontWeight: 900, fontSize: "14px", marginBottom: "10px", boxShadow: "0 2px 8px rgba(201,168,76,0.3)" }}>
                    🚩 {electionResult.partyName}
                  </div>
                )}
                <p style={{ color: "#016630", margin: "8px 0 0", fontSize: "16px", fontWeight: 700 }}>
                  Victor with <span style={{ fontSize: "18px", color: "#013220" }}>{electionResult.winnerVotes}</span> vote{electionResult.winnerVotes !== 1 ? "s" : ""}. Official round results recorded.
                </p>
              </div>
            ) : (
              <div>
                <CheckCircle style={{ width: "48px", height: "48px", color: "#016630", margin: "0 auto 12px" }} />
                <h3 style={{ fontSize: "22px", fontWeight: 900, color: "#013220", margin: "0 0 6px" }}>Election Round Ended</h3>
                <p style={{ color: "#4a6957", margin: 0, fontSize: "15px" }}>Official results will be verified by the administrator.</p>
              </div>
            )}
          </motion.div>
        ) : electionState === 1 && isVotingWindowOpen ? (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              padding: "24px 32px",
              background: "linear-gradient(135deg, #e6f7ed 0%, #f0faf4 100%)",
              border: "2px solid #016630",
              borderRadius: "20px",
              marginBottom: "32px",
              boxShadow: "0 8px 30px rgba(1, 102, 48, 0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "20px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <div style={{
                width: "48px", height: "48px", borderRadius: "14px",
                background: "linear-gradient(135deg, #013220, #016630)",
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "0 4px 14px rgba(1, 50, 32, 0.25)"
              }}>
                <Vote style={{ width: "26px", height: "26px", color: "#F0D080" }} />
              </div>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "3px" }}>
                  <span style={{
                    display: "inline-flex", alignItems: "center", gap: "6px",
                    background: "#016630", color: "#F0D080", padding: "3px 10px",
                    borderRadius: "14px", fontWeight: 900, fontSize: "11px",
                  }}>
                    <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 8px #4ade80" }} />
                    OFFICIAL ELECTION IS ACTIVE
                  </span>
                  <span style={{ fontWeight: 800, color: "#013220", fontSize: "13px" }}>
                    • Round #{currentRound || 1}
                  </span>
                </div>
                <h3 style={{ fontSize: "20px", fontWeight: 900, color: "#013220", margin: "2px 0 3px" }}>
                  Voting Window is Live & Accepting Official Ballots
                </h3>
                <p style={{ color: "#4a6957", margin: 0, fontSize: "13.5px" }}>
                  Each registered voter can cast exactly 1 EVT token ballot for their preferred candidate below.
                </p>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              {isNADRAAuthorized && Number(evtBalance) < 1 && (
                <GovButton variant="gold" onClick={handleClaimToken} disabled={isProcessing}>
                  <Sparkles style={{ width: "15px", height: "15px" }} />
                  Claim 1 EVT Token
                </GovButton>
              )}

              <div style={{
                background: "white",
                border: "1.5px solid #016630",
                borderRadius: "14px",
                padding: "10px 20px",
                textAlign: "right",
                boxShadow: "0 2px 10px rgba(0,0,0,0.04)"
              }}>
                <div style={{ fontSize: "11px", color: "#4a6957", fontWeight: 800, textTransform: "uppercase" }}>
                  Time Remaining
                </div>
                <div style={{ fontSize: "20px", fontWeight: 900, color: "#016630", fontFamily: "monospace" }}>
                  ⏳ {remainingTimeStr || "Active"}
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}

        {/* ── UNIFIED FULL-SCREEN BALLOT FRAME / PANEL ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            background: "white",
            border: "1.5px solid #c8e6d4",
            borderRadius: "24px",
            boxShadow: "0 8px 36px rgba(1,100,50,0.08)",
            overflow: "hidden",
            marginBottom: "40px",
          }}
        >
          {/* Frame Header Bar */}
          <div style={{
            background: "linear-gradient(135deg, #f9fdfa 0%, #f0faf4 100%)",
            borderBottom: "1.5px solid #c8e6d4",
            padding: "24px 32px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "16px",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <div style={{
                width: "44px", height: "44px", borderRadius: "12px",
                background: "linear-gradient(135deg, #013220, #016630)",
                display: "flex", alignItems: "center", justifyContent: "center",
                color: "#F0D080", boxShadow: "0 4px 12px rgba(1,50,32,0.2)"
              }}>
                <Shield style={{ width: "22px", height: "22px" }} />
              </div>
              <div>
                <h2 style={{ fontSize: "22px", fontWeight: 900, color: "#013220", margin: 0 }}>
                  Official Election Ballot Panel
                </h2>
                <p style={{ color: "#4a6957", margin: "2px 0 0", fontSize: "13.5px" }}>
                  Certified Candidates for Round #{currentRound || 1} · Cast your single vote below
                </p>
              </div>
            </div>

            <div style={{
              display: "flex", alignItems: "center", gap: "8px",
              background: "#e6f7ed", border: "1px solid #c8e6d4",
              padding: "8px 18px", borderRadius: "20px",
            }}>
              <Sparkles style={{ width: "15px", height: "15px", color: "#016630" }} />
              <span style={{ fontSize: "13px", fontWeight: 800, color: "#016630" }}>
                {candidates.length} Registered Candidates
              </span>
            </div>
          </div>

          {/* Frame Body: Unified Candidate Rows (Big Screen Table / Panel Frame) */}
          <div style={{ padding: "8px 0" }}>
            {candidates.map((c: any, idx: number) => {
              const canVote = electionState === 1 && isVotingWindowOpen && Number(evtBalance) >= 1 && !hasVoted;
              const voteCount = candidateVotes[c.id] || 0;
              const totalVoteCount = totalCandidateVotes[c.id] || voteCount;
              const isLast = idx === candidates.length - 1;

              return (
                <div
                  key={c.id.toString()}
                  style={{
                    padding: "26px 32px",
                    borderBottom: isLast ? "none" : "1.5px solid #edf7f0",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "24px",
                    background: idx % 2 === 0 ? "white" : "#fafdfb",
                    transition: "background 0.2s ease",
                  }}
                >
                  {/* Left Column: Avatar / Image & Candidate Bio */}
                  <div style={{ display: "flex", alignItems: "center", gap: "22px", flex: 1, minWidth: "280px" }}>
                    {c.imageURL ? (
                      <div style={{
                        width: "88px", height: "88px", borderRadius: "18px",
                        overflow: "hidden", border: "2px solid #c8e6d4",
                        flexShrink: 0, boxShadow: "0 4px 12px rgba(0,0,0,0.06)"
                      }}>
                        <img src={c.imageURL} alt={c.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      </div>
                    ) : (
                      <div style={{
                        width: "88px", height: "88px", borderRadius: "18px",
                        background: "linear-gradient(135deg, #013220, #016630)",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        color: "#F0D080", fontWeight: 900, fontSize: "28px", flexShrink: 0,
                        boxShadow: "0 4px 12px rgba(1,50,32,0.2)",
                        border: "2px solid #c8e6d4",
                      }}>
                        {c.name ? c.name.charAt(0).toUpperCase() : "?"}
                      </div>
                    )}

                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "6px" }}>
                        <span style={{
                          background: "#e6f7ed", color: "#016630",
                          border: "1px solid #c8e6d4", borderRadius: "8px",
                          padding: "3px 10px", fontSize: "12px", fontWeight: 800,
                        }}>
                          Candidate #{c.id.toString()}
                        </span>
                        <h3 style={{ fontSize: "22px", fontWeight: 900, color: "#013220", margin: 0 }}>
                          {c.name}
                        </h3>
                        {c.partyName && (
                          <span style={{
                            background: "linear-gradient(135deg, #C9A84C, #F0D080)",
                            color: "#013220", padding: "3px 12px", borderRadius: "14px",
                            fontWeight: 900, fontSize: "12px", letterSpacing: "0.3px",
                            boxShadow: "0 2px 8px rgba(201,168,76,0.25)"
                          }}>
                            🚩 {c.partyName}
                          </span>
                        )}
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginTop: "4px" }}>
                        <div style={{ fontSize: "12.5px", color: "#666", fontFamily: "monospace" }}>
                          Wallet: {c.candidateAddress.slice(0, 10)}...{c.candidateAddress.slice(-8)}
                        </div>
                        <span style={{
                          background: "#e6f7ed", color: "#016630",
                          border: "1px solid #c8e6d4",
                          padding: "2px 10px", borderRadius: "10px",
                          fontSize: "12px", fontWeight: 700,
                        }}>
                          Round #{currentRound || 1}: <b>{voteCount}</b> {voteCount === 1 ? "vote" : "votes"}
                        </span>
                        {currentRound > 1 && (
                          <span style={{
                            background: "#f0faf4", color: "#4a6957",
                            border: "1px solid #c8e6d4",
                            padding: "2px 10px", borderRadius: "10px",
                            fontSize: "12px", fontWeight: 700,
                          }}>
                            All Rounds Total: <b>{totalVoteCount}</b> {totalVoteCount === 1 ? "vote" : "votes"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Prominent Voting Action Button */}
                  <div style={{ minWidth: "220px", display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                    <GovButton
                      onClick={() => {
                        if (isVerified && Number(evtBalance) < 1) {
                          handleClaimToken();
                        } else {
                          setCandidateToVote(c);
                        }
                      }}
                      disabled={isProcessing || hasVoted || electionState !== 1 || !isVotingWindowOpen || isOwner}
                      variant={
                        hasVoted || electionState !== 1 || !isVotingWindowOpen || isOwner
                          ? "primary"
                          : Number(evtBalance) < 1
                          ? "gold"
                          : "primary"
                      }
                    >
                      <Vote style={{ width: "18px", height: "18px" }} />
                      {hasVoted
                        ? "Vote Cast ✓"
                        : isOwner
                        ? "Admin Observer"
                        : electionState === 0
                        ? "Election Not Started"
                        : electionState === 2
                        ? "Election Ended"
                        : !isVotingWindowOpen
                        ? "Window Closed"
                        : Number(evtBalance) < 1
                        ? "Claim 1 EVT & Vote"
                        : `Cast Vote for ${c.name}`}
                    </GovButton>

                    {isOwner && (
                      <span style={{ fontSize: "11px", color: "#016630", marginTop: "6px", fontWeight: 700 }}>
                        🏛️ Connected as Admin (Observer)
                      </span>
                    )}

                    {electionState === 1 && !isVotingWindowOpen && !hasVoted && (
                      <span style={{ fontSize: "11px", color: "#b45309", marginTop: "6px", fontWeight: 600 }}>
                        ⏰ Window closed
                      </span>
                    )}

                    {electionState === 1 && isVotingWindowOpen && Number(evtBalance) < 1 && !hasVoted && !isOwner && (
                      <span style={{ fontSize: "11px", color: "#016630", marginTop: "6px", fontWeight: 700 }}>
                        ✨ Click button to claim 1 EVT token
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {candidates.length === 0 && (
              <div style={{ padding: "80px 32px", textAlign: "center", color: "#4a6957" }}>
                <Vote style={{ width: "48px", height: "48px", color: "#c8e6d4", margin: "0 auto 16px" }} />
                <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#013220", margin: "0 0 6px" }}>
                  No Candidates in Ballot Panel
                </h3>
                <p style={{ margin: 0, fontSize: "14px" }}>
                  No candidates have been approved into the election pool for this round yet.
                </p>
              </div>
            )}
          </div>

          {/* Frame Footer Bar */}
          <div style={{
            background: "#f9fdfa",
            borderTop: "1.5px solid #c8e6d4",
            padding: "16px 32px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            fontSize: "13px",
            color: "#4a6957"
          }}>
            <span>🔒 All ballot choices are verified and permanently signed on the Ethereum blockchain.</span>
            <span>Single choice voting: 1 Voter = 1 EVT Token = 1 Vote</span>
          </div>
        </motion.div>

        {/* ── LIVE BLOCKCHAIN VOTING ACTIVITY & AUDIT LEDGER ── */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.15 }}
          style={{
            background: "white",
            border: "2px solid #c8e6d4",
            borderRadius: "24px",
            overflow: "hidden",
            boxShadow: "0 12px 48px rgba(1, 100, 50, 0.08)",
            marginTop: "32px",
          }}
        >
          {/* Audit Ledger Header */}
          <div style={{
            background: "linear-gradient(135deg, #013220, #016630)",
            padding: "24px 32px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "16px",
          }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
                <div style={{
                  display: "flex", alignItems: "center", gap: "6px",
                  background: "rgba(255,255,255,0.15)", borderRadius: "20px",
                  padding: "3px 12px", fontSize: "11px", fontWeight: 800,
                  color: "#F0D080", textTransform: "uppercase", letterSpacing: "0.5px"
                }}>
                  <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 8px #4ade80" }} />
                  Live Blockchain Audit Ledger
                </div>
                <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "12px" }}>• Sepolia Testnet</span>
              </div>
              <h2 style={{ fontSize: "22px", fontWeight: 900, color: "white", margin: "4px 0" }}>
                Decentralized Voting Activity & Public Ledger
              </h2>
              <p style={{ color: "rgba(255,255,255,0.8)", fontSize: "13px", margin: 0 }}>
                Every vote cast is permanently registered on-chain with cryptographic proof of 1 EVT token burn.
              </p>
            </div>

            <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
              <div style={{
                background: "rgba(240, 208, 128, 0.15)",
                border: "1px solid rgba(240, 208, 128, 0.35)",
                borderRadius: "14px",
                padding: "10px 18px",
                textAlign: "right",
              }}>
                <div style={{ fontSize: "11px", color: "#F0D080", fontWeight: 700, textTransform: "uppercase" }}>
                  Total Ballots Cast
                </div>
                <div style={{ fontSize: "22px", fontWeight: 900, color: "#F0D080" }}>
                  {voteHistory.length}
                </div>
              </div>
            </div>
          </div>

          {/* Audit Ledger Search Bar */}
          <div style={{
            background: "#f9fdfa",
            padding: "16px 32px",
            borderBottom: "1.5px solid #c8e6d4",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "14px",
          }}>
            <div style={{ position: "relative", minWidth: "280px", flex: 1, maxWidth: "460px" }}>
              <Search style={{
                position: "absolute", left: "12px", top: "50%",
                transform: "translateY(-50%)", width: "16px", height: "16px",
                color: "#4a6957", pointerEvents: "none"
              }} />
              <input
                type="text"
                placeholder="Search by voter wallet (0x...) or candidate name..."
                value={historySearch}
                onChange={e => setHistorySearch(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 14px 9px 36px",
                  borderRadius: "10px",
                  border: "1.5px solid #c8e6d4",
                  fontSize: "13px",
                  color: "#013220",
                  background: "white",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              />
            </div>

            {/* Round Filter Buttons */}
            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setHistoryRoundFilter("all")}
                style={{
                  background: historyRoundFilter === "all" ? "#016630" : "white",
                  color: historyRoundFilter === "all" ? "white" : "#016630",
                  border: "1px solid #c8e6d4",
                  padding: "5px 12px",
                  borderRadius: "16px",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                All Rounds ({voteHistory.length})
              </button>
              {Array.from(new Set(voteHistory.map((v) => v.round).filter(Boolean))).sort((a: any, b: any) => b - a).map((r: any) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setHistoryRoundFilter(r.toString())}
                  style={{
                    background: historyRoundFilter === r.toString() ? "#016630" : "white",
                    color: historyRoundFilter === r.toString() ? "white" : "#016630",
                    border: "1px solid #c8e6d4",
                    padding: "5px 12px",
                    borderRadius: "16px",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Round #{r} ({voteHistory.filter((v) => v.round === r).length})
                </button>
              ))}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              {isLoadingHistory && (
                <span style={{ fontSize: "12px", color: "#016630", fontWeight: 600 }}>
                  Syncing on-chain ledger...
                </span>
              )}
              <span style={{
                fontSize: "12px",
                color: "#4a6957",
                background: "#e6f7ed",
                padding: "6px 14px",
                borderRadius: "20px",
                fontWeight: 700,
                border: "1px solid #c8e6d4"
              }}>
                Showing {voteHistory.filter((v) => {
                  const matchesSearch = !historySearch ||
                    v.voter.toLowerCase().includes(historySearch.toLowerCase()) ||
                    v.candidateName.toLowerCase().includes(historySearch.toLowerCase()) ||
                    v.partyName.toLowerCase().includes(historySearch.toLowerCase());
                  const matchesRound = historyRoundFilter === "all" || v.round === Number(historyRoundFilter);
                  return matchesSearch && matchesRound;
                }).length} of {voteHistory.length} records
              </span>
            </div>
          </div>

          {/* Audit Records Table */}
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "#f0faf4", borderBottom: "1.5px solid #c8e6d4" }}>
                  <th style={{ padding: "14px 20px", textAlign: "left", color: "#013220", fontWeight: 800 }}>#</th>
                  <th style={{ padding: "14px 20px", textAlign: "left", color: "#013220", fontWeight: 800 }}>Voter Wallet Address</th>
                  <th style={{ padding: "14px 20px", textAlign: "left", color: "#013220", fontWeight: 800 }}>Candidate Voted For</th>
                  <th style={{ padding: "14px 20px", textAlign: "left", color: "#013220", fontWeight: 800 }}>Candidate ID</th>
                  <th style={{ padding: "14px 20px", textAlign: "left", color: "#013220", fontWeight: 800 }}>Round</th>
                  <th style={{ padding: "14px 20px", textAlign: "left", color: "#013220", fontWeight: 800 }}>EVT Verification</th>
                  <th style={{ padding: "14px 20px", textAlign: "left", color: "#013220", fontWeight: 800 }}>Block Height</th>
                  <th style={{ padding: "14px 20px", textAlign: "right", color: "#013220", fontWeight: 800 }}>Transaction Proof</th>
                </tr>
              </thead>
              <tbody>
                {voteHistory
                  .filter((v) => {
                    const matchesSearch = !historySearch ||
                      v.voter.toLowerCase().includes(historySearch.toLowerCase()) ||
                      v.candidateName.toLowerCase().includes(historySearch.toLowerCase()) ||
                      v.partyName.toLowerCase().includes(historySearch.toLowerCase());
                    const matchesRound = historyRoundFilter === "all" || v.round === Number(historyRoundFilter);
                    return matchesSearch && matchesRound;
                  })
                  .map((item, idx) => {
                    const isCurrentUser = address && item.voter.toLowerCase() === address.toLowerCase();
                    return (
                      <tr
                        key={item.txHash || idx}
                        style={{
                          borderBottom: "1px solid #e6f7ed",
                          background: isCurrentUser ? "#f0fbf5" : idx % 2 === 0 ? "white" : "#fafdfb",
                          transition: "background 0.15s ease",
                        }}
                      >
                        {/* Index */}
                        <td style={{ padding: "16px 20px", color: "#4a6957", fontWeight: 700 }}>
                          {idx + 1}
                        </td>

                        {/* Voter Address */}
                        <td style={{ padding: "16px 20px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <div style={{
                              width: "28px", height: "28px", borderRadius: "50%",
                              background: isCurrentUser ? "#016630" : "#e6f7ed",
                              display: "flex", alignItems: "center", justifyContent: "center",
                              color: isCurrentUser ? "#F0D080" : "#016630",
                              fontWeight: 800, fontSize: "11px"
                            }}>
                              {item.voter.substring(2, 4).toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontFamily: "monospace", fontWeight: 700, color: "#013220", fontSize: "13px" }}>
                                {item.voter.substring(0, 6)}...{item.voter.substring(item.voter.length - 4)}
                                {isCurrentUser && (
                                  <span style={{
                                    marginLeft: "6px",
                                    fontSize: "10px",
                                    background: "#016630",
                                    color: "#F0D080",
                                    padding: "2px 6px",
                                    borderRadius: "8px",
                                    fontWeight: 800,
                                  }}>
                                    YOU
                                  </span>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(item.voter);
                                setCopiedTx(item.voter);
                                setTimeout(() => setCopiedTx(null), 2000);
                              }}
                              title="Copy Full Wallet Address"
                              style={{
                                background: "none", border: "none", cursor: "pointer",
                                padding: "4px", color: copiedTx === item.voter ? "#016630" : "#4a6957"
                              }}
                            >
                              {copiedTx === item.voter ? (
                                <Check style={{ width: "13px", height: "13px" }} />
                              ) : (
                                <Copy style={{ width: "13px", height: "13px" }} />
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Candidate Voted For */}
                        <td style={{ padding: "16px 20px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <span style={{ fontWeight: 800, color: "#013220", fontSize: "14px" }}>
                              {item.candidateName}
                            </span>
                            {item.partyName && (
                              <span style={{
                                fontSize: "11px",
                                background: "#e6f7ed",
                                color: "#016630",
                                border: "1px solid #c8e6d4",
                                padding: "2px 8px",
                                borderRadius: "10px",
                                fontWeight: 700
                              }}>
                                {item.partyName}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Candidate ID */}
                        <td style={{ padding: "16px 20px" }}>
                          <span style={{
                            fontSize: "12px",
                            fontFamily: "monospace",
                            fontWeight: 700,
                            color: "#4a6957",
                            background: "#f0faf4",
                            padding: "3px 8px",
                            borderRadius: "6px",
                            border: "1px solid #c8e6d4"
                          }}>
                            #{item.candidateId}
                          </span>
                        </td>

                        {/* Round */}
                        <td style={{ padding: "16px 20px" }}>
                          <span style={{
                            fontSize: "12px",
                            fontWeight: 800,
                            color: item.round === currentRound ? "#016630" : "#92400e",
                            background: item.round === currentRound ? "#e6f7ed" : "#fef3c7",
                            border: `1px solid ${item.round === currentRound ? "#c8e6d4" : "#fde68a"}`,
                            padding: "3px 10px",
                            borderRadius: "8px",
                            whiteSpace: "nowrap",
                          }}>
                            Round #{item.round || 1} {item.round === currentRound ? "⚡" : ""}
                          </span>
                        </td>

                        {/* EVT Burn Status */}
                        <td style={{ padding: "16px 20px" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "4px", background: "#fef3c7", border: "1px solid #fde68a", color: "#92400e", padding: "3px 10px", borderRadius: "12px", fontSize: "11px", fontWeight: 800 }}>
                            <Flame style={{ width: "12px", height: "12px", color: "#ea580c" }} />
                            1 EVT Burned
                          </div>
                        </td>

                        {/* Block Height */}
                        <td style={{ padding: "16px 20px", color: "#4a6957", fontFamily: "monospace", fontWeight: 600 }}>
                          #{item.blockNumber}
                        </td>

                        {/* Tx Proof Link */}
                        <td style={{ padding: "16px 20px", textAlign: "right" }}>
                          <a
                            href={`https://sepolia.etherscan.io/tx/${item.txHash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              color: "#016630",
                              textDecoration: "none",
                              fontWeight: 700,
                              fontSize: "12px",
                              background: "#e6f7ed",
                              border: "1px solid #c8e6d4",
                              padding: "5px 10px",
                              borderRadius: "8px",
                              transition: "all 0.15s ease",
                            }}
                          >
                            <span>View Tx</span>
                            <ExternalLink style={{ width: "12px", height: "12px" }} />
                          </a>
                        </td>
                      </tr>
                    );
                  })}

                {voteHistory.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ padding: "48px 24px", textAlign: "center", color: "#4a6957" }}>
                      <ShieldCheck style={{ width: "40px", height: "40px", color: "#c8e6d4", margin: "0 auto 12px" }} />
                      <div style={{ fontWeight: 800, color: "#013220", fontSize: "16px" }}>
                        No Votes Recorded in this Window Yet
                      </div>
                      <div style={{ fontSize: "13px", marginTop: "4px" }}>
                        As registered citizens cast their official ballots, each transaction will appear live here.
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Audit Ledger Footer */}
          <div style={{
            background: "#f9fdfa",
            borderTop: "1.5px solid #c8e6d4",
            padding: "14px 28px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
            fontSize: "12px",
            color: "#4a6957",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <ShieldCheck style={{ width: "15px", height: "15px", color: "#016630" }} />
              <span>All recorded ballots are verified via Ethereum event logs (<code>VoteCast</code>) and are immutable.</span>
            </div>
            <a
              href={`https://sepolia.etherscan.io/address/0xD9ECc4660549587A8c7655A4D219FcBed85CADbD`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#016630", fontWeight: 700, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}
            >
              Verify Contract on Sepolia Etherscan <ExternalLink style={{ width: "11px", height: "11px" }} />
            </a>
          </div>
        </motion.div>

        {/* ── CUSTOM ELECTION VOTE CONFIRMATION CARD MODAL ── */}
        {candidateToVote && (
          <div style={{
            position: "fixed",
            inset: 0,
            background: "rgba(1, 50, 32, 0.65)",
            backdropFilter: "blur(6px)",
            zIndex: 100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}>
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              style={{
                background: "white",
                border: "2px solid #c8e6d4",
                borderRadius: "24px",
                maxWidth: "500px",
                width: "100%",
                padding: "36px",
                boxShadow: "0 24px 64px rgba(1, 50, 32, 0.35)",
                textAlign: "center",
              }}
            >
              <div style={{
                width: "64px", height: "64px", borderRadius: "20px",
                background: "linear-gradient(135deg, #013220, #016630)",
                display: "flex", alignItems: "center", justifyContent: "center",
                margin: "0 auto 20px", boxShadow: "0 6px 18px rgba(1,50,32,0.25)"
              }}>
                <Vote style={{ width: "32px", height: "32px", color: "#F0D080" }} />
              </div>

              <h3 style={{ fontSize: "24px", fontWeight: 900, color: "#013220", margin: "0 0 10px" }}>
                Confirm Official Ballot Vote
              </h3>

              <div style={{
                background: "#f0faf4", border: "1.5px solid #c8e6d4",
                borderRadius: "16px", padding: "18px", margin: "18px 0 22px",
                textAlign: "left"
              }}>
                <div style={{ fontSize: "12px", color: "#4a6957", textTransform: "uppercase", fontWeight: 800, letterSpacing: "0.5px" }}>
                  Selected Candidate
                </div>
                <div style={{ fontSize: "20px", fontWeight: 900, color: "#013220", marginTop: "4px" }}>
                  {candidateToVote.name} {candidateToVote.partyName && <span style={{ fontSize: "14px", color: "#016630" }}>({candidateToVote.partyName})</span>}
                </div>
                <div style={{ fontSize: "12px", color: "#666", fontFamily: "monospace", marginTop: "4px" }}>
                  Wallet: {candidateToVote.candidateAddress}
                </div>
              </div>

              <div style={{
                background: "#fffbeb", border: "1px solid #fde68a",
                borderRadius: "12px", padding: "14px", marginBottom: "26px",
                fontSize: "13px", color: "#92400e", lineHeight: 1.5, textAlign: "left"
              }}>
                ⚠️ <b>Important Blockchain Rules:</b><br />
                • Exactly <b>1 EVT token</b> will be burned from your wallet.<br />
                • Your vote will be permanently sealed on the blockchain.<br />
                • <b>You cannot change or alter your vote once submitted.</b>
              </div>

              <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
                <GovButton
                  variant="outline"
                  onClick={() => setCandidateToVote(null)}
                  disabled={isProcessing}
                >
                  Cancel
                </GovButton>
                <GovButton
                  variant="primary"
                  onClick={() => {
                    const c = candidateToVote;
                    setCandidateToVote(null);
                    handleTransaction(() => eVotingContract!.castVote(c.id), `✅ Vote Cast for ${c.name}! 1 EVT Token Burned.`);
                  }}
                  disabled={isProcessing}
                >
                  <Vote style={{ width: "16px", height: "16px" }} />
                  Yes, Confirm & Cast Vote
                </GovButton>
              </div>
            </motion.div>
          </div>
        )}

      </div>
    </div>
  );
}
