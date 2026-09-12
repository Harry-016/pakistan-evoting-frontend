"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@/context/WalletContext";
import { useNotification } from "@/context/NotificationContext";
import {
  Wallet, ShieldAlert, FileSignature, CheckCircle,
  HandCoins, Vote, Clock, AlertTriangle, Award, ArrowRight
} from "lucide-react";
import { ethers } from "ethers";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";

const GovCard = ({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    style={{
      background: "white",
      border: "1px solid #c8e6d4",
      borderRadius: "16px",
      padding: "28px",
      boxShadow: "0 2px 12px rgba(1,100,50,0.06)",
      ...style,
    }}
  >
    {children}
  </motion.div>
);

const GovButton = ({
  onClick, disabled, children, variant = "primary", fullWidth = false
}: {
  onClick?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "gold";
  fullWidth?: boolean;
}) => {
  const styles: Record<string, React.CSSProperties> = {
    primary: { background: "linear-gradient(135deg, #016630, #00A651)", color: "white", boxShadow: "0 4px 14px rgba(1,131,61,0.3)" },
    secondary: { background: "linear-gradient(135deg, #013220, #016630)", color: "white", boxShadow: "0 4px 14px rgba(1,50,32,0.3)" },
    gold: { background: "linear-gradient(135deg, #C9A84C, #F0D080)", color: "#013220", boxShadow: "0 4px 14px rgba(201,168,76,0.3)" },
  };
  return (
    <motion.button
      onClick={onClick}
      disabled={disabled}
      whileHover={!disabled ? { scale: 1.02, y: -1 } : {}}
      whileTap={!disabled ? { scale: 0.98 } : {}}
      style={{
        ...styles[variant],
        width: fullWidth ? "100%" : "auto",
        padding: "11px 24px",
        borderRadius: "10px",
        fontWeight: 700,
        fontSize: "14px",
        border: "none",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
        transition: "opacity 0.2s",
      }}
    >
      {children}
    </motion.button>
  );
};

export default function VoterDashboard() {
  const { address, eVotingContract, evtContract, isRegistered, isVerified, isOwner, isCandidate, refreshState, connectWallet } = useWallet();
  const { showNotification } = useNotification();
  const router = useRouter();

  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [cnic, setCnic] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [electionState, setElectionState] = useState<number>(0);
  const [evtBalance, setEvtBalance] = useState("0");
  const [candidates, setCandidates] = useState<any[]>([]);
  const [hasVoted, setHasVoted] = useState(false);
  const [hasClaimed, setHasClaimed] = useState(false);
  const [currentRound, setCurrentRound] = useState<number>(0);
  const [isVotingWindowOpen, setIsVotingWindowOpen] = useState(false);
  const [votingWindowEnd, setVotingWindowEnd] = useState<number>(0);
  const [electionResult, setElectionResult] = useState<{ winnerName: string; winnerVotes: number; isDraw: boolean; partyName: string } | null>(null);
  const [myVotedCandidateId, setMyVotedCandidateId] = useState<number | null>(null);


  // Auto-refresh every 30s so voting window status stays current
  useEffect(() => {
    const interval = setInterval(() => {
      if (eVotingContract && address) loadVoterData();
    }, 30000);
    return () => clearInterval(interval);
  }, [eVotingContract, address]);


  useEffect(() => {
    if (isOwner) router.replace("/admin");
  }, [isOwner, router]);

  useEffect(() => {
    if (eVotingContract && address) loadVoterData();
  }, [eVotingContract, address]);

  const loadVoterData = async () => {
    try {
      if (!eVotingContract || !evtContract || !address) return;
      const state = await eVotingContract.getElectionState();
      setElectionState(Number(state));
      const round = await eVotingContract.currentRound();
      setCurrentRound(Number(round));

      // Voting window check from contract
      try {
        const active = await eVotingContract.isVotingActive();
        setIsVotingWindowOpen(active);
        const wEnd = await eVotingContract.votingEndTime();
        setVotingWindowEnd(Number(wEnd));
      } catch {
        // Fallback: PKT time check for older deploy
        const now = new Date();
        const pktHour = (now.getUTCHours() + 5) % 24;
        setIsVotingWindowOpen(pktHour >= 10 && pktHour < 17);
      }

      if (Number(round) > 0) {
        const voted = await eVotingContract.hasVotedInRound(round, address);
        setHasVoted(voted);
        const claimed = await eVotingContract.hasClaimedInRound(round, address);
        setHasClaimed(claimed);
      }
      const bal = await evtContract.balanceOf(address);
      setEvtBalance(ethers.formatUnits(bal, 18));

      // Load election result if ended
      if (Number(state) === 2) {
        try {
          const res = await eVotingContract.getElectionResult();
          // res: [winnerId, winnerName, highestVotes, isDraw]
          const isDraw = res[3];
          let partyName = "";
          if (!isDraw) {
            try {
              const cand = await eVotingContract.candidates(Number(res[0]));
              partyName = cand.partyName || "";
            } catch {}
          }
          setElectionResult({
            winnerName: isDraw ? "" : res[1],
            winnerVotes: Number(res[2]),
            isDraw,
            partyName,
          });
        } catch { /* election may not have votes yet */ }
      } else {
        setElectionResult(null);
      }

      const loadedCandidates = [];
      try {
        const count = await eVotingContract.getCandidateCount();
        for (let i = 0; i < Number(count); i++) {
          try {
            const c = await eVotingContract.candidates(i);
            if (c.isActive) {
              loadedCandidates.push(c);
            }
          } catch (eCandidate) {
            console.error("Error loading candidate", i, eCandidate);
          }
        }
      } catch {
        let i = 0;
        while (true) {
          try {
            const c = await eVotingContract.candidates(i);
            if (c.isActive && (Number(round) === 0 || await eVotingContract.candidateInRound(round, i))) {
              loadedCandidates.push(c);
            }
            i++;
          } catch { break; }
        }
      }
      setCandidates(loadedCandidates);
    } catch (err) { console.error(err); }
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
      await loadVoterData();
    } catch (err: any) {
      console.error(err);
      if (err.code === "ACTION_REJECTED" || err?.info?.error?.code === 4001) {
        showNotification("Transaction cancelled in MetaMask. Please click button again and approve in MetaMask.", "error");
      } else {
        showNotification(err.reason || err.message || "Blockchain transaction failed.", "error");
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRegistration = async () => {
    if (!cnic || !name || !age) return;
    const cnicHash = ethers.keccak256(ethers.toUtf8Bytes(cnic.trim()));
    handleTransaction(() => eVotingContract!.registerVoter(name, age, cnicHash), "✅ Registered Successfully!");
  };

  if (!address) {
    return (
      <div style={{
        display: "flex", flexDirection: "column", alignItems: "center",
        justifyContent: "center", minHeight: "70vh", padding: "24px",
      }}>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          style={{
            background: "white", border: "1px solid #c8e6d4",
            borderRadius: "24px", padding: "56px 48px", textAlign: "center",
            maxWidth: "420px", boxShadow: "0 8px 40px rgba(1,100,50,0.1)",
          }}
        >
          <div style={{
            width: "80px", height: "80px", borderRadius: "20px",
            background: "linear-gradient(135deg, #013220, #016630)",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 24px",
          }}>
            <Wallet style={{ width: "40px", height: "40px", color: "white" }} />
          </div>
          <h2 style={{ fontSize: "24px", fontWeight: 800, color: "#013220", marginBottom: "12px" }}>
            Connect Your Wallet
          </h2>
          <p style={{ color: "#4a6957", marginBottom: "32px", lineHeight: 1.6 }}>
            Please connect your MetaMask wallet to access the Voter Dashboard.
          </p>
          <GovButton onClick={connectWallet} variant="primary" fullWidth>
            <Wallet style={{ width: "16px", height: "16px" }} />
            Connect MetaMask
          </GovButton>
        </motion.div>
      </div>
    );
  }

  if (isOwner) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "70vh" }}>
        <p style={{ color: "#4a6957", fontWeight: 600 }}>Opening Admin Portal...</p>
      </div>
    );
  }

  if (isCandidate) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "70vh", padding: "24px" }}>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          style={{
            background: "white", border: "1px solid #fde68a",
            borderRadius: "24px", padding: "48px", textAlign: "center",
            maxWidth: "460px", boxShadow: "0 8px 40px rgba(1,100,50,0.1)",
          }}
        >
          <AlertTriangle style={{ width: "48px", height: "48px", color: "#f59e0b", margin: "0 auto 16px" }} />
          <h2 style={{ fontWeight: 800, color: "#b45309", marginBottom: "8px" }}>Candidates Cannot Vote</h2>
          <p style={{ color: "#4a6957", lineHeight: 1.6 }}>
            This wallet is registered as a candidate. You cannot register as a voter or cast a vote for yourself or any other party.
          </p>
        </motion.div>
      </div>
    );
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px 14px",
    border: "1.5px solid #c8e6d4",
    borderRadius: "10px",
    fontSize: "14px",
    color: "#013220",
    background: "#f9fdf9",
    outline: "none",
    transition: "border-color 0.2s",
    boxSizing: "border-box",
  };

  return (
    <div style={{ background: "#f0faf4", minHeight: "calc(100vh - 64px)", padding: "32px 24px" }}>
      <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
        
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ marginBottom: "32px", display: "flex", flexWrap: "wrap", gap: "16px", justifyContent: "space-between", alignItems: "flex-start" }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
              <div style={{
                width: "40px", height: "40px", borderRadius: "10px",
                background: "linear-gradient(135deg, #013220, #016630)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Vote style={{ width: "22px", height: "22px", color: "white" }} />
              </div>
              <h1 style={{ fontSize: "28px", fontWeight: 900, color: "#013220", margin: 0 }}>Voter Dashboard</h1>
            </div>
            <p style={{ color: "#4a6957", margin: 0, fontSize: "14px" }}>Register, get verified, claim your EVT token, and cast your vote.</p>
          </div>
          
          {/* Status Pills */}
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <div style={{
              background: "white", border: "1px solid #c8e6d4",
              borderRadius: "12px", padding: "12px 20px", textAlign: "center",
            }}>
              <div style={{ fontSize: "11px", color: "#4a6957", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>EVT Balance</div>
              <div style={{ fontSize: "22px", fontWeight: 900, color: "#016630" }}>{evtBalance} <span style={{ fontSize: "14px" }}>EVT</span></div>
            </div>
            <div style={{
              background: "white", border: "1px solid #c8e6d4",
              borderRadius: "12px", padding: "12px 20px", textAlign: "center",
            }}>
              <div style={{ fontSize: "11px", color: "#4a6957", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Election</div>
              <div style={{
                fontSize: "14px", fontWeight: 700,
                color: electionState === 1 ? "#016630" : electionState === 2 ? "#C9A84C" : "#4a6957"
              }}>
                {electionState === 0 ? "Not Started" : electionState === 1 ? `Active — Rd ${currentRound}` : "Ended"}
              </div>
            </div>
            <div style={{
              background: isVotingWindowOpen ? "#e6f7ed" : "#fff8e6",
              border: `1px solid ${isVotingWindowOpen ? "#c8e6d4" : "#fde68a"}`,
              borderRadius: "12px", padding: "12px 20px", textAlign: "center",
            }}>
              <div style={{ fontSize: "11px", color: "#4a6957", marginBottom: "4px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Voting Window</div>
              <div style={{ fontSize: "13px", fontWeight: 700, color: isVotingWindowOpen ? "#016630" : "#92400e", display: "flex", alignItems: "center", gap: "4px" }}>
                <Clock style={{ width: "13px", height: "13px" }} />
                {isVotingWindowOpen
                  ? votingWindowEnd > 0
                    ? `Open · ends ${new Date(votingWindowEnd * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                    : "Window Open"
                  : electionState === 1
                  ? "Window Closed"
                  : "Not Started"
                }
              </div>
            </div>
          </div>
        </motion.div>

        {/* 3-col cards row */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "20px", marginBottom: "28px" }}>
          
          {/* Registration Card */}
          <GovCard>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
              <div style={{
                width: "38px", height: "38px", borderRadius: "10px",
                background: isRegistered ? "#e6f7ed" : "#f0faf4",
                display: "flex", alignItems: "center", justifyContent: "center",
                border: `1px solid ${isRegistered ? "#c8e6d4" : "#ddd"}`,
              }}>
                <FileSignature style={{ width: "20px", height: "20px", color: isRegistered ? "#016630" : "#888" }} />
              </div>
              <h2 style={{ fontWeight: 800, fontSize: "17px", color: "#013220", margin: 0 }}>Registration</h2>
              {isRegistered && (
                <span style={{
                  marginLeft: "auto", background: "#e6f7ed", color: "#016630",
                  border: "1px solid #c8e6d4", borderRadius: "20px",
                  padding: "2px 10px", fontSize: "11px", fontWeight: 700,
                }}>✓ Done</span>
              )}
            </div>

            <AnimatePresence mode="wait">
              {(isRegistered || isVerified || Number(evtBalance) >= 1) ? (
                <motion.div key="registered" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <div style={{
                    display: "flex", alignItems: "center", gap: "8px",
                    padding: "12px 16px", borderRadius: "10px",
                    background: "#e6f7ed", border: "1px solid #c8e6d4",
                    marginBottom: "10px",
                  }}>
                    <CheckCircle style={{ width: "16px", height: "16px", color: "#016630" }} />
                    <span style={{ fontWeight: 600, color: "#016630", fontSize: "14px" }}>
                      {isVerified || Number(evtBalance) >= 1 ? "NADRA Verified Voter" : "Registered Successfully"}
                    </span>
                  </div>
                  {(isVerified || Number(evtBalance) >= 1) ? (
                    <div>
                      <div style={{
                        display: "flex", alignItems: "center", gap: "8px",
                        padding: "12px 16px", borderRadius: "10px",
                        background: "#e6f7ed", border: "1px solid #c8e6d4",
                        marginBottom: "12px",
                      }}>
                        <CheckCircle style={{ width: "16px", height: "16px", color: "#016630" }} />
                        <span style={{ fontWeight: 600, color: "#016630", fontSize: "14px" }}>Approved & 1 EVT Received ✓</span>
                      </div>
                      <Link href="/voting-pool" style={{ textDecoration: "none" }}>
                        <GovButton variant="gold" fullWidth>
                          <Vote style={{ width: "16px", height: "16px" }} />
                          Go to Voting Pool Page
                          <ArrowRight style={{ width: "14px", height: "14px" }} />
                        </GovButton>
                      </Link>
                    </div>
                  ) : (
                    <div style={{
                      display: "flex", alignItems: "center", gap: "8px",
                      padding: "12px 16px", borderRadius: "10px",
                      background: "#fff8e6", border: "1px solid #fde68a",
                    }}>
                      <AlertTriangle style={{ width: "16px", height: "16px", color: "#b45309" }} />
                      <span style={{ fontWeight: 600, color: "#92400e", fontSize: "14px" }}>Awaiting Admin Verification</span>
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div key="register-form" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  style={{ display: "flex", flexDirection: "column", gap: "12px" }}
                >
                  <input style={inputStyle} type="text" placeholder="Full Name" value={name} onChange={e => setName(e.target.value)} />
                  <input style={inputStyle} type="text" placeholder="CNIC (e.g. 12345-1234567-1)" value={cnic} onChange={e => setCnic(e.target.value)} />
                  <input style={inputStyle} type="number" placeholder="Age (18+)" value={age} onChange={e => setAge(e.target.value)} />
                  <GovButton onClick={handleRegistration} disabled={isProcessing || !name || !age || !cnic || Number(age) < 18} fullWidth>
                    <FileSignature style={{ width: "15px", height: "15px" }} />
                    Register as Voter
                  </GovButton>
                  <p style={{ fontSize: "11px", color: "#4a6957", margin: 0, lineHeight: 1.5 }}>
                    🔒 Your CNIC is hashed (keccak256) in your browser before submission.
                  </p>
                  <div style={{ background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "8px", padding: "8px 12px", marginTop: "4px" }}>
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#013220" }}>📋 Registration & Voting Process:</div>
                    <div style={{ fontSize: "11px", color: "#4a6957", marginTop: "2px" }}>
                      1️⃣ Submit registration form & approve in MetaMask.<br />
                      2️⃣ Admin verifies your CNIC & wallet — <b>1 EVT token is automatically sent to your wallet</b>.<br />
                      3️⃣ Select your candidate and cast vote — <b>1 EVT token is burned</b> on your behalf.
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </GovCard>

          {/* EVT Token Card */}
          <GovCard>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
              <div style={{
                width: "38px", height: "38px", borderRadius: "10px",
                background: (Number(evtBalance) >= 1 || hasVoted) ? "#e6f7ed" : "#fefaee",
                display: "flex", alignItems: "center", justifyContent: "center",
                border: `1px solid ${(Number(evtBalance) >= 1 || hasVoted) ? "#c8e6d4" : "#fde68a"}`,
              }}>
                <HandCoins style={{ width: "20px", height: "20px", color: (Number(evtBalance) >= 1 || hasVoted) ? "#016630" : "#C9A84C" }} />
              </div>
              <h2 style={{ fontWeight: 800, fontSize: "17px", color: "#013220", margin: 0 }}>EVT Voting Token</h2>
            </div>

            <p style={{ color: "#4a6957", fontSize: "14px", lineHeight: 1.6, marginBottom: "20px" }}>
              Voting is conducted on behalf of <b>1 EVT token</b>. The token is automatically transferred to your wallet when Admin approves you, and is burned when you cast your vote.
            </p>

            {hasVoted ? (
              <div style={{
                display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
                padding: "14px", borderRadius: "10px",
                background: "#e6f7ed", border: "1px solid #c8e6d4",
                fontWeight: 700, color: "#016630",
              }}>
                <CheckCircle style={{ width: "18px", height: "18px" }} />
                1 EVT Token Burned — Vote Cast
              </div>
            ) : Number(evtBalance) >= 1 ? (
              <div>
                <div style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
                  padding: "14px", borderRadius: "10px",
                  background: "#e6f7ed", border: "1px solid #c8e6d4",
                  fontWeight: 700, color: "#016630",
                }}>
                  <CheckCircle style={{ width: "18px", height: "18px" }} />
                  1 EVT Voting Token in Wallet
                </div>
                <p style={{ fontSize: "12px", color: "#016630", marginTop: "8px", textAlign: "center", fontWeight: 600 }}>
                  ✓ Ready to vote! Token will be burned upon casting vote.
                </p>
              </div>
            ) : isVerified ? (
              <GovButton
                onClick={() => handleTransaction(() => eVotingContract!.claimVoteToken(), "✅ EVT Token Claimed!")}
                disabled={isProcessing || electionState !== 1}
                variant="gold"
                fullWidth
              >
                <HandCoins style={{ width: "15px", height: "15px" }} />
                Claim Runoff EVT Token
              </GovButton>
            ) : (
              <div style={{
                padding: "14px", borderRadius: "10px",
                background: "#fff8e6", border: "1px solid #fde68a",
                textAlign: "center", color: "#b45309", fontSize: "13px", fontWeight: 600,
              }}>
                ⏳ 1 EVT token will be automatically sent to your wallet as soon as Admin approves your registration.
              </div>
            )}
          </GovCard>

          {/* Voting Status Card */}
          <GovCard>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
              <div style={{
                width: "38px", height: "38px", borderRadius: "10px",
                background: hasVoted ? "#e6f7ed" : "#f0faf4",
                display: "flex", alignItems: "center", justifyContent: "center",
                border: `1px solid ${hasVoted ? "#c8e6d4" : "#ddd"}`,
              }}>
                <Vote style={{ width: "20px", height: "20px", color: hasVoted ? "#016630" : "#888" }} />
              </div>
              <h2 style={{ fontWeight: 800, fontSize: "17px", color: "#013220", margin: 0 }}>Voting Status</h2>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {[
                { label: "Voter Registration Submitted", done: isRegistered },
                { label: "Approved by Admin & 1 EVT Token Received", done: isVerified && (Number(evtBalance) >= 1 || hasVoted) },
                { label: "Vote Cast (Round " + (currentRound || 1) + ")", done: hasVoted },
              ].map(step => (
                <div key={step.label} style={{
                  display: "flex", alignItems: "center", gap: "10px",
                  padding: "10px 14px", borderRadius: "8px",
                  background: step.done ? "#e6f7ed" : "#f9f9f9",
                  border: `1px solid ${step.done ? "#c8e6d4" : "#e8e8e8"}`,
                }}>
                  <div style={{
                    width: "18px", height: "18px", borderRadius: "50%",
                    background: step.done ? "#016630" : "#ddd",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    flexShrink: 0,
                  }}>
                    {step.done && <CheckCircle style={{ width: "12px", height: "12px", color: "white" }} />}
                  </div>
                  <span style={{ fontSize: "13px", fontWeight: 600, color: step.done ? "#016630" : "#888" }}>
                    {step.label}
                  </span>
                </div>
              ))}
            </div>
          </GovCard>
        </div>

        {/* Candidates Grid */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
            <h2 style={{ fontSize: "22px", fontWeight: 900, color: "#013220", margin: 0 }}>
              Candidates — Round {currentRound}
            </h2>
            <div style={{ display: "flex", alignItems: "center", gap: "6px",
              background: isVotingWindowOpen ? "#e6f7ed" : "#fff8e6",
              border: `1px solid ${isVotingWindowOpen ? "#c8e6d4" : "#fde68a"}`,
              borderRadius: "20px", padding: "6px 14px",
            }}>
              <Clock style={{ width: "13px", height: "13px", color: isVotingWindowOpen ? "#016630" : "#b45309" }} />
              <span style={{ fontSize: "12px", fontWeight: 700, color: isVotingWindowOpen ? "#016630" : "#b45309" }}>
                {isVotingWindowOpen ? "Voting window is OPEN" : electionState === 1 ? "Voting window is CLOSED" : "Election Not Started"}
              </span>
            </div>
          </div>

          {/* Election Status / Result Banner */}
          {hasVoted ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              style={{
                textAlign: "center", padding: "24px",
                background: "linear-gradient(135deg, #e6f7ed, #f0faf4)",
                border: "1px solid #c8e6d4", borderRadius: "16px",
                marginBottom: "24px",
              }}
            >
              <CheckCircle style={{ width: "40px", height: "40px", color: "#016630", margin: "0 auto 10px" }} />
              <h3 style={{ fontSize: "20px", fontWeight: 900, color: "#013220", margin: "0 0 6px" }}>
                Vote Successfully Cast!
              </h3>
              <p style={{ color: "#4a6957", margin: 0, fontSize: "14px" }}>
                Your vote for Round {currentRound} has been permanently recorded on the blockchain. Candidate pool is shown below.
              </p>
            </motion.div>
          ) : electionState === 0 ? (
            <div style={{
              display: "flex", alignItems: "center", gap: "12px",
              padding: "16px 20px", background: "#fff8e6", border: "1px solid #fde68a",
              borderRadius: "14px", marginBottom: "24px",
            }}>
              <ShieldAlert style={{ width: "24px", height: "24px", color: "#b45309", flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 800, color: "#92400e", fontSize: "14px" }}>
                  Election Has Not Started Yet
                </div>
                <div style={{ fontSize: "13px", color: "#b45309", marginTop: "2px" }}>
                  Admin will start the election shortly. Review candidates in the voting pool below.
                </div>
              </div>
            </div>
          ) : electionState === 1 && !isVotingWindowOpen ? (
            <div style={{
              display: "flex", alignItems: "center", gap: "12px",
              padding: "16px 20px", background: "#fff8e6", border: "1px solid #fde68a",
              borderRadius: "14px", marginBottom: "24px",
            }}>
              <Clock style={{ width: "24px", height: "24px", color: "#b45309", flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 800, color: "#92400e", fontSize: "14px" }}>
                  Voting Window is Currently Closed
                </div>
                <div style={{ fontSize: "13px", color: "#b45309", marginTop: "2px" }}>
                  The election is active but the admin has not opened the voting window yet. Please check back soon.
                </div>
              </div>
            </div>
          ) : electionState === 2 ? (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              style={{
                padding: "24px 28px", borderRadius: "16px", marginBottom: "24px",
                background: electionResult?.isDraw
                  ? "linear-gradient(135deg, #fff8e6, #fef3c7)"
                  : "linear-gradient(135deg, #e6f7ed, #d1f7e4)",
                border: `1px solid ${electionResult?.isDraw ? "#fde68a" : "#a7f3d0"}`,
                textAlign: "center",
              }}
            >
              {electionResult?.isDraw ? (
                <>
                  <AlertTriangle style={{ width: "40px", height: "40px", color: "#b45309", margin: "0 auto 10px" }} />
                  <h3 style={{ fontSize: "22px", fontWeight: 900, color: "#92400e", margin: "0 0 8px" }}>
                    🤝 It's a Tie! Next Round Required
                  </h3>
                  <p style={{ color: "#b45309", margin: 0, fontSize: "14px" }}>
                    Multiple candidates tied with <b>{electionResult.winnerVotes}</b> votes each. Admin will start a runoff round soon.
                  </p>
                </>
              ) : electionResult ? (
                <>
                  <Award style={{ width: "40px", height: "40px", color: "#016630", margin: "0 auto 10px" }} />
                  <h3 style={{ fontSize: "22px", fontWeight: 900, color: "#013220", margin: "0 0 8px" }}>
                    🏆 {electionResult.winnerName} Won!
                  </h3>
                  {electionResult.partyName && (
                    <div style={{ display: "inline-block", background: "linear-gradient(135deg, #C9A84C, #F0D080)", color: "#013220", padding: "3px 14px", borderRadius: "14px", fontWeight: 800, fontSize: "13px", marginBottom: "8px" }}>
                      🚩 {electionResult.partyName}
                    </div>
                  )}
                  <p style={{ color: "#4a6957", margin: "8px 0 0", fontSize: "14px" }}>
                    Won with <b>{electionResult.winnerVotes}</b> vote{electionResult.winnerVotes !== 1 ? "s" : ""}. Election finalized.
                  </p>
                </>
              ) : (
                <>
                  <CheckCircle style={{ width: "40px", height: "40px", color: "#016630", margin: "0 auto 10px" }} />
                  <h3 style={{ fontSize: "20px", fontWeight: 900, color: "#013220", margin: "0 0 6px" }}>Election Ended</h3>
                  <p style={{ color: "#4a6957", margin: 0, fontSize: "14px" }}>Results will be announced once admin finalizes the election.</p>
                </>
              )}
            </motion.div>
          ) : null}

          {/* Candidate Voting Pool — Always Visible to All Authorized Voters */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "20px" }}>
            {candidates.map((c: any, idx) => {
              const canVote = electionState === 1 && isVotingWindowOpen && Number(evtBalance) >= 1 && !hasVoted;
              return (
                <motion.div
                  key={c.id.toString()}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.08 }}
                  whileHover={{ y: -4 }}
                  style={{
                    background: "white", border: "1px solid #c8e6d4",
                    borderRadius: "16px", overflow: "hidden",
                    boxShadow: "0 2px 12px rgba(1,100,50,0.06)",
                    transition: "all 0.2s",
                  }}
                >
                  {c.imageURL ? (
                    <div style={{ height: "160px", background: "#e6f7ed", overflow: "hidden" }}>
                      <img src={c.imageURL} alt={c.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    </div>
                  ) : (
                    <div style={{
                      height: "100px", background: "linear-gradient(135deg, #013220, #016630)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      <Vote style={{ width: "40px", height: "40px", color: "rgba(255,255,255,0.4)" }} />
                    </div>
                  )}
                  <div style={{ padding: "20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <h3 style={{ fontSize: "18px", fontWeight: 800, color: "#013220", margin: 0 }}>{c.name}</h3>
                      {c.partyName && (
                        <span style={{
                          background: "linear-gradient(135deg, #C9A84C, #F0D080)",
                          color: "#013220", padding: "2px 10px", borderRadius: "12px",
                          fontWeight: 800, fontSize: "11px",
                        }}>
                          🚩 {c.partyName}
                        </span>
                      )}
                    </div>
                    <p style={{ fontSize: "11px", color: "#888", fontFamily: "monospace", marginBottom: "16px", wordBreak: "break-all" }}>
                      {c.candidateAddress}
                    </p>
                    <GovButton
                      onClick={() => {
                        if (confirm(`Confirm your vote for "${c.name}"? (1 EVT token will be burned from your wallet)`)) {
                          handleTransaction(() => eVotingContract!.castVote(c.id), "✅ Vote Cast Successfully! 1 EVT Token Burned.");
                        }
                      }}
                      disabled={isProcessing || !canVote}
                      fullWidth
                    >
                      <Vote style={{ width: "15px", height: "15px" }} />
                      {hasVoted
                        ? "Vote Cast ✓"
                        : electionState === 0
                        ? "Election Not Started"
                        : electionState === 2
                        ? "Election Ended"
                        : !isVotingWindowOpen
                        ? "Voting Window Closed"
                        : Number(evtBalance) < 1
                        ? "Need 1 EVT to Vote"
                        : "Cast Vote (1 EVT)"}
                    </GovButton>
                    {electionState === 1 && !isVotingWindowOpen && !hasVoted && (
                      <p style={{ fontSize: "11px", color: "#b45309", textAlign: "center", marginTop: "8px" }}>
                        ⏰ Voting window is currently closed. Admin will open it soon.
                      </p>
                    )}
                  </div>
                </motion.div>
              );
            })}
            {candidates.length === 0 && (
              <div style={{
                gridColumn: "1 / -1", textAlign: "center", padding: "48px",
                background: "white", border: "1px solid #c8e6d4", borderRadius: "16px",
              }}>
                <p style={{ color: "#4a6957", margin: 0 }}>No candidates approved in voting pool yet.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
