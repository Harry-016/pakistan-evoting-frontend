"use client";

import { useState, useEffect } from "react";
import { useWallet } from "@/context/WalletContext";
import { useNotification } from "@/context/NotificationContext";
import {
  ShieldAlert, Users, PlusCircle, CheckCircle2,
  AlertCircle, Play, FileLock2, Settings2, Gavel, Award, XCircle, Clock, Vote
} from "lucide-react";
import { ethers } from "ethers";
import { motion } from "framer-motion";
import Link from "next/link";


const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 14px",
  border: "1.5px solid #c8e6d4",
  borderRadius: "10px",
  fontSize: "14px",
  color: "#013220",
  background: "#f9fdf9",
  outline: "none",
  boxSizing: "border-box",
};

const GovCard = ({ children, title, icon: Icon, iconColor = "#016630", iconBg = "#e6f7ed" }: any) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    style={{
      background: "white",
      border: "1px solid #c8e6d4",
      borderRadius: "16px",
      padding: "28px",
      boxShadow: "0 2px 12px rgba(1,100,50,0.06)",
    }}
  >
    {title && (
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
        <div style={{
          width: "38px", height: "38px", borderRadius: "10px",
          background: iconBg, display: "flex", alignItems: "center", justifyContent: "center",
          border: "1px solid #c8e6d4",
        }}>
          <Icon style={{ width: "20px", height: "20px", color: iconColor }} />
        </div>
        <h2 style={{ fontWeight: 800, fontSize: "17px", color: "#013220", margin: 0 }}>{title}</h2>
      </div>
    )}
    {children}
  </motion.div>
);

const GovButton = ({ onClick, disabled, children, variant = "primary", fullWidth = false }: any) => {
  const styles: any = {
    primary: { background: "linear-gradient(135deg, #016630, #00A651)", color: "white", boxShadow: "0 4px 14px rgba(1,131,61,0.3)" },
    gold:    { background: "linear-gradient(135deg, #C9A84C, #F0D080)", color: "#013220", boxShadow: "0 4px 14px rgba(201,168,76,0.3)" },
    danger:  { background: "linear-gradient(135deg, #dc2626, #ef4444)", color: "white", boxShadow: "0 4px 14px rgba(220,38,38,0.3)" },
    dark:    { background: "linear-gradient(135deg, #013220, #016630)", color: "white", boxShadow: "0 4px 14px rgba(1,50,32,0.3)" },
  };
  return (
    <motion.button
      onClick={onClick}
      disabled={disabled}
      whileHover={!disabled ? { scale: 1.02, y: -1 } : {}}
      whileTap={!disabled ? { scale: 0.97 } : {}}
      style={{
        ...styles[variant],
        width: fullWidth ? "100%" : "auto",
        padding: "11px 24px",
        borderRadius: "10px",
        fontWeight: 700, fontSize: "14px",
        border: "none",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
      }}
    >
      {children}
    </motion.button>
  );
};

export default function AdminPage() {
  const { address, isOwner, eVotingContract, refreshState } = useWallet();
  const { showNotification } = useNotification();

  const [voterToVerify, setVoterToVerify] = useState("");
  const [nadraWallet, setNadraWallet] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [candidateAddress, setCandidateAddress] = useState("");
  const [candidateImageUrl, setCandidateImageUrl] = useState("");
  const [candidateParty, setCandidateParty] = useState("");
  const [electionDuration, setElectionDuration] = useState("60");
  const [electionDurationUnit, setElectionDurationUnit] = useState<"minutes" | "hours" | "days">("minutes");
  const [runoffDuration, setRunoffDuration] = useState("60");
  const [runoffDurationUnit, setRunoffDurationUnit] = useState<"minutes" | "hours" | "days">("minutes");
  const [electionState, setElectionState] = useState<number>(0);
  const [currentRound, setCurrentRound] = useState<number>(0);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [pendingApplications, setPendingApplications] = useState<any[]>([]);
  const [pendingVoters, setPendingVoters] = useState<any[]>([]);
  const [verifiedVoters, setVerifiedVoters] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [votingWindowDuration, setVotingWindowDuration] = useState("60");
  const [votingWindowDurationUnit, setVotingWindowDurationUnit] = useState<"minutes" | "hours" | "days">("minutes");
  const [votingWindowStart, setVotingWindowStart] = useState("");
  const [votingWindowInfo, setVotingWindowInfo] = useState<{ start: number; end: number; active: boolean } | null>(null);
  const [roundResult, setRoundResult] = useState<{
    winnerId: number;
    winnerName: string;
    highestVotes: number;
    isDraw: boolean;
    isZeroVotes: boolean;
  } | null>(null);
  const [isFinalized, setIsFinalized] = useState(false);
  const [remainingTimeStr, setRemainingTimeStr] = useState<string>("");

  useEffect(() => {
    const updateCountdown = () => {
      if (!votingWindowInfo?.active || !votingWindowInfo.end) {
        setRemainingTimeStr("");
        return;
      }
      const nowSec = Math.floor(Date.now() / 1000);
      const diff = votingWindowInfo.end - nowSec;
      if (diff <= 0) {
        setRemainingTimeStr("00:00 (Ended)");
      } else {
        const d = Math.floor(diff / 86400);
        const h = Math.floor((diff % 86400) / 3600);
        const m = Math.floor((diff % 3600) / 60);
        const s = diff % 60;
        if (d > 0) setRemainingTimeStr(`${d}d ${h}h ${m}m ${s}s`);
        else if (h > 0) setRemainingTimeStr(`${h}h ${m}m ${s}s`);
        else setRemainingTimeStr(`${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`);
      }
    };
    updateCountdown();
    const t = setInterval(updateCountdown, 1000);
    return () => clearInterval(t);
  }, [votingWindowInfo]);

  // Helper to convert any unit to minutes for smart contract
  const toMinutes = (val: string | number, unit: "minutes" | "hours" | "days") => {
    const num = Number(val);
    if (isNaN(num) || num <= 0) return 0;
    if (unit === "hours") return Math.round(num * 60);
    if (unit === "days") return Math.round(num * 1440);
    return Math.round(num);
  };

  const UnitSelector = ({
    unit,
    setUnit,
  }: {
    unit: "minutes" | "hours" | "days";
    setUnit: (u: "minutes" | "hours" | "days") => void;
  }) => (
    <div style={{ display: "inline-flex", gap: "2px", background: "#e6f7ed", padding: "3px", borderRadius: "8px", border: "1px solid #c8e6d4" }}>
      {(["minutes", "hours", "days"] as const).map((u) => (
        <button
          key={u}
          type="button"
          onClick={() => setUnit(u)}
          style={{
            padding: "4px 10px",
            fontSize: "11px",
            fontWeight: 700,
            borderRadius: "6px",
            border: "none",
            cursor: "pointer",
            background: unit === u ? "#016630" : "transparent",
            color: unit === u ? "white" : "#4a6957",
            transition: "all 0.15s ease",
            textTransform: "capitalize",
          }}
        >
          {u}
        </button>
      ))}
    </div>
  );

  useEffect(() => {
    if (eVotingContract && isOwner) loadAdminData();
  }, [eVotingContract, isOwner]);

  const loadAdminData = async () => {
    try {
      if (!eVotingContract) return;
      const state = await eVotingContract.getElectionState();
      setElectionState(Number(state));
      const round = await eVotingContract.currentRound();
      setCurrentRound(Number(round));

      // Load voting window info
      try {
        const wStart = await eVotingContract.votingStartTime();
        const wEnd = await eVotingContract.votingEndTime();
        const customSet = await eVotingContract.customWindowSet();
        const now = Math.floor(Date.now() / 1000);
        setVotingWindowInfo({
          start: Number(wStart),
          end: Number(wEnd),
          active: customSet && now >= Number(wStart) && now <= Number(wEnd),
        });
      } catch { /* ignore on old deploys */ }

      // Load candidates using getCandidateCount helper
      try {
        const count = await eVotingContract.getCandidateCount();
        const list = [];
        for (let i = 0; i < Number(count); i++) {
          const c = await eVotingContract.candidates(i);
          let age = "";
          let phone = "";
          try {
            const app = await eVotingContract.candidateApplications(c.candidateAddress);
            if (app.exists) {
              age = app.age?.toString() || "";
              phone = app.phone || "";
            }
          } catch {}
          list.push({
            id: c.id,
            name: c.name,
            partyName: c.partyName,
            candidateAddress: c.candidateAddress,
            imageURL: c.imageURL,
            isActive: c.isActive,
            age,
            phone,
          });
        }
        setCandidates(list);
      } catch {
        // Fallback if getCandidateCount not present on old deploy
        let i = 0;
        const list = [];
        while (true) {
          try {
            const c = await eVotingContract.candidates(i);
            list.push(c);
            i++;
          } catch { break; }
        }
        setCandidates(list);
      }

      // Load pending candidate applications
      const appCount = await eVotingContract.getApplicantCount();
      const apps = [];
      for (let j = 0; j < Number(appCount); j++) {
        const applicantAddr = await eVotingContract.applicantList(j);
        const app = await eVotingContract.candidateApplications(applicantAddr);
        if (Number(app.status) === 0) { // Pending = 0
          apps.push({
            address: applicantAddr,
            name: app.name || "",
            cnicHash: app.cnicHash || "",
            phone: app.phone || "",
            age: app.age ? app.age.toString() : "",
            partyName: app.partyName || "",
            imageURL: app.imageURL || "",
            status: Number(app.status),
          });
        }
      }
      setPendingApplications(apps);

      // Load all voter registrations (both pending and verified)
      try {
        const vCount = await eVotingContract.getVoterCount();
        const pVoters = [];
        const vVoters = [];
        for (let k = 0; k < Number(vCount); k++) {
          const voterAddr = await eVotingContract.voterList(k);
          const vInfo = await eVotingContract.voters(voterAddr);
          let isAuth = false;
          try {
            const isAuthWallet = await eVotingContract.authorizedVoterWallets(voterAddr);
            const isAuthCnic = await eVotingContract.authorizedCnicHashes(vInfo.cnicHash);
            isAuth = isAuthWallet || isAuthCnic;
          } catch {}

          let hasVoted = false;
          if (Number(round) > 0) {
            try {
              hasVoted = await eVotingContract.hasVotedInRound(round, voterAddr);
            } catch {}
          }

          const voterObj = {
            address: voterAddr,
            name: vInfo.name || "NADRA Verified Voter",
            cnicHash: vInfo.cnicHash,
            isAuthorized: isAuth,
            isVerified: vInfo.isVerified,
            hasVoted,
          };

          if (vInfo.isRegistered && !vInfo.isVerified) {
            pVoters.push(voterObj);
          } else if (vInfo.isRegistered && vInfo.isVerified) {
            vVoters.push(voterObj);
          }
        }
        setPendingVoters(pVoters);
        setVerifiedVoters(vVoters);
      } catch (e) {
        console.warn("Could not load voterList:", e);
      }

      // Load Round Result and Finalization Status if Ended
      if (Number(state) === 2) {
        try {
          const res = await eVotingContract.getElectionResult();
          const highestVotes = Number(res[2]);
          const isDraw = Boolean(res[3]);
          const winnerName = res[1];
          const winnerId = Number(res[0]);
          const isZero = highestVotes === 0 || winnerName === "No Votes Cast";
          setRoundResult({
            winnerId,
            winnerName: isZero ? "" : winnerName,
            highestVotes,
            isDraw,
            isZeroVotes: isZero,
          });
        } catch (e) {
          console.warn("Error getting round result in admin:", e);
        }
        try {
          const fin = await eVotingContract.electionFinalized();
          setIsFinalized(Boolean(fin));
        } catch {}
      } else {
        setRoundResult(null);
      }
    } catch (err) { console.error(err); }
  };


  const handleTransaction = async (txCall: () => Promise<ethers.ContractTransactionResponse>, successMsg: string) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      showNotification("Waiting for MetaMask confirmation...", "pending");
      const tx = await txCall();
      showNotification("Submitted to blockchain...", "info");
      await tx.wait();
      showNotification(successMsg, "success");
      await refreshState();
      await loadAdminData();
    } catch (err: any) {
      showNotification(err.code === "ACTION_REJECTED" ? "Rejected in MetaMask." : err.reason || "Transaction failed.", "error");
    } finally { setIsProcessing(false); }
  };

  const handleStartElection = async (durationMins: number, successMsg: string) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      showNotification("Waiting for MetaMask confirmation...", "pending");
      let tx;
      try {
        tx = await eVotingContract!.startElection(durationMins);
      } catch (err: any) {
        console.warn("startElection call failed, trying setVotingWindow fallback:", err);
        tx = await eVotingContract!.setVotingWindow(0, durationMins);
      }
      showNotification("Submitted to blockchain...", "info");
      await tx.wait();
      showNotification(successMsg, "success");
      await refreshState();
      await loadAdminData();
    } catch (err: any) {
      console.error(err);
      showNotification(err.code === "ACTION_REJECTED" ? "Rejected in MetaMask." : err.reason || err.message || "Transaction failed.", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddNadraWallet = () => {
    if (!nadraWallet || !ethers.isAddress(nadraWallet.trim())) {
      showNotification("Please enter a valid Ethereum wallet address (0x...)", "error");
      return;
    }
    handleTransaction(
      () => eVotingContract!.addAuthorizedVoterWallet(nadraWallet.trim()),
      "✅ Voter Wallet Authorized in NADRA! (Auto EVT Minted if registered)"
    );
  };

  if (!address) return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "70vh" }}>
      <div style={{
        background: "white", border: "1px solid #c8e6d4", borderRadius: "24px",
        padding: "56px 48px", textAlign: "center", maxWidth: "400px",
        boxShadow: "0 8px 40px rgba(1,100,50,0.1)",
      }}>
        <ShieldAlert style={{ width: "48px", height: "48px", color: "#c8e6d4", margin: "0 auto 16px" }} />
        <h2 style={{ fontWeight: 800, color: "#013220" }}>Wallet Not Connected</h2>
        <p style={{ color: "#4a6957" }}>Connect your wallet to access the Admin Portal.</p>
      </div>
    </div>
  );

  if (!isOwner) return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "70vh" }}>
      <div style={{
        background: "white", border: "1px solid #fca5a5", borderRadius: "24px",
        padding: "56px 48px", textAlign: "center", maxWidth: "400px",
        boxShadow: "0 8px 40px rgba(220,38,38,0.08)",
      }}>
        <AlertCircle style={{ width: "48px", height: "48px", color: "#ef4444", margin: "0 auto 16px" }} />
        <h2 style={{ fontWeight: 800, color: "#dc2626" }}>Access Denied</h2>
        <p style={{ color: "#4a6957" }}>Your connected wallet is not authorized as administrator.</p>
      </div>
    </div>
  );

  const stateColors: any = {
    0: { bg: "#f1f5f9", color: "#475569", label: "Not Started" },
    1: { bg: "#e6f7ed", color: "#016630", label: `Active — Round ${currentRound}` },
    2: { bg: "#fef3c7", color: "#92400e", label: "Ended" },
  };
  const sc = stateColors[electionState] || stateColors[0];

  return (
    <div style={{ background: "#f0faf4", minHeight: "calc(100vh - 64px)", padding: "32px 24px" }}>
      <div style={{ maxWidth: "1100px", margin: "0 auto" }}>

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          style={{ marginBottom: "32px", display: "flex", alignItems: "center", gap: "14px" }}
        >
          <div style={{
            width: "48px", height: "48px", borderRadius: "12px",
            background: "linear-gradient(135deg, #013220, #016630)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <Settings2 style={{ width: "26px", height: "26px", color: "#F0D080" }} />
          </div>
          <div>
            <h1 style={{ fontSize: "28px", fontWeight: 900, color: "#013220", margin: 0 }}>Admin Portal</h1>
            <p style={{ color: "#4a6957", margin: 0, fontSize: "14px" }}>Election Management & Voter Verification</p>
          </div>
          <div style={{ marginLeft: "auto" }}>
            <span style={{
              background: sc.bg, color: sc.color,
              border: `1px solid ${sc.color}33`,
              padding: "6px 16px", borderRadius: "20px",
              fontWeight: 700, fontSize: "13px",
            }}>
              ● {sc.label}
            </span>
          </div>
        </motion.div>

        {/* ── PROMINENT LIVE ELECTION & VOTING WINDOW HEADER BANNER ── */}
        {(electionState === 1 || votingWindowInfo?.active) && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            style={{
              background: "linear-gradient(135deg, #013220 0%, #016630 100%)",
              borderRadius: "20px",
              padding: "24px 32px",
              marginBottom: "28px",
              boxShadow: "0 12px 40px rgba(1, 50, 32, 0.28)",
              border: "2px solid #C9A84C",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "20px",
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
                <span style={{
                  display: "inline-flex", alignItems: "center", gap: "6px",
                  background: "#e6f7ed", color: "#016630", padding: "4px 14px",
                  borderRadius: "20px", fontWeight: 900, fontSize: "12px",
                  border: "1px solid #c8e6d4"
                }}>
                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#16a34a", boxShadow: "0 0 10px #16a34a" }} />
                  🟢 ELECTION & VOTING WINDOW IS LIVE
                </span>
                <span style={{ color: "#F0D080", fontSize: "13px", fontWeight: 800 }}>
                  • Round #{currentRound || 1}
                </span>
              </div>
              <h2 style={{ fontSize: "24px", fontWeight: 900, color: "white", margin: "2px 0 6px" }}>
                Ballot Window Open for All Registered Citizens
              </h2>
              <p style={{ color: "rgba(255,255,255,0.85)", fontSize: "14px", margin: 0 }}>
                Voting is currently open on the Ethereum blockchain. Voters can cast their single EVT ballot in the voting pool.
              </p>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
              <div style={{
                background: "rgba(255, 255, 255, 0.12)",
                backdropFilter: "blur(8px)",
                border: "1.5px solid rgba(240, 208, 128, 0.45)",
                borderRadius: "16px",
                padding: "12px 22px",
                textAlign: "right",
              }}>
                <div style={{ fontSize: "11px", color: "#F0D080", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                  ⏳ Time Remaining
                </div>
                <div style={{ fontSize: "20px", fontWeight: 900, color: "white", marginTop: "2px", fontFamily: "monospace" }}>
                  {remainingTimeStr || "Active"}
                </div>
                {votingWindowInfo?.end && (
                  <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.7)", marginTop: "2px" }}>
                    Closes: {new Date(votingWindowInfo.end * 1000).toLocaleTimeString()}
                  </div>
                )}
              </div>

              <Link href="/voting-pool" target="_blank" style={{ textDecoration: "none" }}>
                <GovButton variant="gold">
                  <Vote style={{ width: "17px", height: "17px" }} />
                  Go to Voting Pool ↗
                </GovButton>
              </Link>
            </div>
          </motion.div>
        )}

        {/* Row 1: Election Controls + Voter Verification */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px", marginBottom: "20px" }}>

          {/* Election Controls */}
          <GovCard title="Election & Round Management" icon={Play} iconColor="#016630">
            {electionState === 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <p style={{ fontSize: "14px", color: "#4a6957", margin: 0 }}>
                  Configure duration and launch the initial election <b>(Round 1)</b>.
                </p>

                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                    <label style={{ fontSize: "12px", fontWeight: 700, color: "#013220" }}>Election Duration</label>
                    <UnitSelector unit={electionDurationUnit} setUnit={setElectionDurationUnit} />
                  </div>
                  <input
                    style={inputStyle}
                    type="number"
                    min="1"
                    placeholder={`e.g. 60 ${electionDurationUnit}`}
                    value={electionDuration}
                    onChange={e => setElectionDuration(e.target.value)}
                  />
                  <div style={{ fontSize: "11px", color: "#016630", fontWeight: 600, marginTop: "4px" }}>
                    ⏱️ Total on-chain: {toMinutes(electionDuration, electionDurationUnit)} minutes ({electionDuration || 0} {electionDurationUnit})
                  </div>
                </div>

                {/* Quick Presets */}
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => { setElectionDuration("5"); setElectionDurationUnit("minutes"); }}
                    style={{ padding: "4px 8px", fontSize: "11px", background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "6px", cursor: "pointer", color: "#016630", fontWeight: 600 }}
                  >
                    ⚡ 5 Mins
                  </button>
                  <button
                    type="button"
                    onClick={() => { setElectionDuration("1"); setElectionDurationUnit("hours"); }}
                    style={{ padding: "4px 8px", fontSize: "11px", background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "6px", cursor: "pointer", color: "#016630", fontWeight: 600 }}
                  >
                    ⏱️ 1 Hour
                  </button>
                  <button
                    type="button"
                    onClick={() => { setElectionDuration("1"); setElectionDurationUnit("days"); }}
                    style={{ padding: "4px 8px", fontSize: "11px", background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "6px", cursor: "pointer", color: "#016630", fontWeight: 600 }}
                  >
                    📅 1 Day
                  </button>
                  <button
                    type="button"
                    onClick={() => { setElectionDuration("3"); setElectionDurationUnit("days"); }}
                    style={{ padding: "4px 8px", fontSize: "11px", background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "6px", cursor: "pointer", color: "#016630", fontWeight: 600 }}
                  >
                    📅 3 Days
                  </button>
                </div>

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "4px" }}>
                  <GovButton
                    onClick={() => handleStartElection(
                      toMinutes(electionDuration, electionDurationUnit),
                      "✅ Election Started (Round 1)!"
                    )}
                    disabled={isProcessing || !electionDuration || toMinutes(electionDuration, electionDurationUnit) <= 0}
                  >
                    <Play style={{ width: "15px", height: "15px" }} /> Start Election (Round 1)
                  </GovButton>
                  <GovButton
                    variant="gold"
                    onClick={() =>
                      handleStartElection(
                        5,
                        "⚡ Instant 5-Minute Election & Voting Pool Started!"
                      )
                    }
                    disabled={isProcessing}
                  >
                    ⚡ Instant Start (5 min)
                  </GovButton>
                </div>
              </div>
            )}

            {electionState === 1 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{
                  padding: "16px", background: "#e6f7ed", borderRadius: "10px",
                  border: "1.5px solid #016630", textAlign: "center",
                }}>
                  <p style={{ fontWeight: 800, color: "#016630", margin: 0, fontSize: "16px" }}>
                    🗳️ Election ACTIVE — Round {currentRound}
                  </p>
                  <p style={{ color: "#4a6957", fontSize: "13px", marginTop: "4px", margin: "4px 0 0" }}>
                    Voters can cast votes during the open voting window.
                  </p>
                </div>
                <GovButton
                  variant="gold"
                  onClick={() =>
                    handleTransaction(
                      () => eVotingContract!.setVotingWindow(0, 5),
                      "⚡ Instant 5-Minute Voting Window Extended & Active!"
                    )
                  }
                  disabled={isProcessing}
                  fullWidth
                >
                  ⚡ Instant Restart / Extend (5 min)
                </GovButton>
              </div>
            )}

            {electionState === 2 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {/* Round Outcome Header */}
                {roundResult?.isZeroVotes ? (
                  <div style={{ padding: "14px", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "10px", textAlign: "center" }}>
                    <div style={{ fontWeight: 800, color: "#92400e", fontSize: "15px" }}>⚠️ Round {currentRound} Ended — 0 Votes Cast</div>
                    <div style={{ fontSize: "12px", color: "#b45309", marginTop: "4px" }}>
                      No votes were cast. Admin can restart the election or re-open the voting window.
                    </div>
                  </div>
                ) : roundResult?.isDraw ? (
                  <div style={{ padding: "14px", background: "#fff7ed", border: "1.5px solid #ea580c", borderRadius: "10px", textAlign: "center" }}>
                    <div style={{ fontWeight: 900, color: "#c2410c", fontSize: "15px" }}>⚖️ TIE DETECTED — Runoff Round Required!</div>
                    <div style={{ fontSize: "12px", color: "#9a3412", marginTop: "4px" }}>
                      Leading candidates tied with <b>{roundResult.highestVotes} votes each</b> in Round {currentRound}. Starting runoff advances to <b>Round {currentRound + 1}</b>!
                    </div>
                  </div>
                ) : (
                  <div style={{ padding: "14px", background: "#e6f7ed", border: "1.5px solid #016630", borderRadius: "10px", textAlign: "center" }}>
                    <div style={{ fontWeight: 900, color: "#016630", fontSize: "15px" }}>
                      🏆 WINNER: {roundResult?.winnerName || "Leading Candidate"} ({roundResult?.highestVotes || 0} Votes)!
                    </div>
                    <div style={{ fontSize: "12px", color: "#4a6957", marginTop: "4px" }}>
                      Round {currentRound} won! Finalize results, or start the next clean election cycle starting at <b>Round 1</b>.
                    </div>
                  </div>
                )}

                {/* Finalize Button (If won) */}
                {!roundResult?.isDraw && !roundResult?.isZeroVotes && !isFinalized && (
                  <GovButton
                    onClick={() => handleTransaction(() => eVotingContract!.finalizeElection(), "✅ Election Finalized on Blockchain!")}
                    disabled={isProcessing}
                    variant="dark"
                    fullWidth
                  >
                    <Gavel style={{ width: "15px", height: "15px" }} /> Finalize Election on Blockchain
                  </GovButton>
                )}

                {isFinalized && (
                  <div style={{ padding: "8px 12px", background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "8px", textAlign: "center", fontSize: "12px", color: "#016630", fontWeight: 700 }}>
                    🔒 Official Results Finalized on Blockchain
                  </div>
                )}

                {/* If Tie: Runoff controls */}
                {roundResult?.isDraw && !roundResult?.isZeroVotes && (
                  <div style={{ borderTop: "1px solid #fed7aa", paddingTop: "12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#013220" }}>Runoff Duration (Round {currentRound + 1})</label>
                      <UnitSelector unit={runoffDurationUnit} setUnit={setRunoffDurationUnit} />
                    </div>
                    <input
                      style={inputStyle}
                      type="number"
                      min="1"
                      placeholder={`e.g. 60 ${runoffDurationUnit}`}
                      value={runoffDuration}
                      onChange={e => setRunoffDuration(e.target.value)}
                    />
                    <div style={{ fontSize: "11px", color: "#016630", fontWeight: 600, marginTop: "4px" }}>
                      ⏱️ Total: {toMinutes(runoffDuration, runoffDurationUnit)} minutes ({runoffDuration || 0} {runoffDurationUnit})
                    </div>

                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "8px", marginBottom: "10px" }}>
                      <button
                        type="button"
                        onClick={() => { setRunoffDuration("5"); setRunoffDurationUnit("minutes"); }}
                        style={{ padding: "4px 8px", fontSize: "11px", background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: "6px", cursor: "pointer", color: "#c2410c", fontWeight: 600 }}
                      >
                        ⚡ 5 Mins
                      </button>
                      <button
                        type="button"
                        onClick={() => { setRunoffDuration("1"); setRunoffDurationUnit("hours"); }}
                        style={{ padding: "4px 8px", fontSize: "11px", background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: "6px", cursor: "pointer", color: "#c2410c", fontWeight: 600 }}
                      >
                        ⏱️ 1 Hour
                      </button>
                      <button
                        type="button"
                        onClick={() => { setRunoffDuration("1"); setRunoffDurationUnit("days"); }}
                        style={{ padding: "4px 8px", fontSize: "11px", background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: "6px", cursor: "pointer", color: "#c2410c", fontWeight: 600 }}
                      >
                        📅 1 Day
                      </button>
                    </div>

                    <GovButton
                      onClick={() => handleTransaction(
                        () => eVotingContract!.startRunoffRound(toMinutes(runoffDuration, runoffDurationUnit)),
                        `✅ Runoff Round ${currentRound + 1} Started!`
                      )}
                      disabled={isProcessing || !runoffDuration || toMinutes(runoffDuration, runoffDurationUnit) <= 0}
                      variant="gold"
                      fullWidth
                    >
                      <Award style={{ width: "15px", height: "15px" }} /> Start Runoff Round {currentRound + 1}
                    </GovButton>
                  </div>
                )}

                {/* If Won or 0 Votes: Start Next General Election (Round 1) */}
                {(!roundResult?.isDraw || roundResult?.isZeroVotes) && (
                  <div style={{ borderTop: "1px solid #c8e6d4", paddingTop: "12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <label style={{ fontSize: "12px", fontWeight: 700, color: "#013220" }}>New Election Duration (Round 1)</label>
                      <UnitSelector unit={electionDurationUnit} setUnit={setElectionDurationUnit} />
                    </div>
                    <input
                      style={inputStyle}
                      type="number"
                      min="1"
                      placeholder={`e.g. 60 ${electionDurationUnit}`}
                      value={electionDuration}
                      onChange={e => setElectionDuration(e.target.value)}
                    />
                    <div style={{ fontSize: "11px", color: "#016630", fontWeight: 600, marginTop: "4px" }}>
                      ⏱️ Total on-chain: {toMinutes(electionDuration, electionDurationUnit)} minutes ({electionDuration || 0} {electionDurationUnit})
                    </div>

                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "8px", marginBottom: "10px" }}>
                      <button
                        type="button"
                        onClick={() => { setElectionDuration("5"); setElectionDurationUnit("minutes"); }}
                        style={{ padding: "4px 8px", fontSize: "11px", background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "6px", cursor: "pointer", color: "#016630", fontWeight: 600 }}
                      >
                        ⚡ 5 Mins
                      </button>
                      <button
                        type="button"
                        onClick={() => { setElectionDuration("1"); setElectionDurationUnit("hours"); }}
                        style={{ padding: "4px 8px", fontSize: "11px", background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "6px", cursor: "pointer", color: "#016630", fontWeight: 600 }}
                      >
                        ⏱️ 1 Hour
                      </button>
                      <button
                        type="button"
                        onClick={() => { setElectionDuration("1"); setElectionDurationUnit("days"); }}
                        style={{ padding: "4px 8px", fontSize: "11px", background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "6px", cursor: "pointer", color: "#016630", fontWeight: 600 }}
                      >
                        📅 1 Day
                      </button>
                    </div>

                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      <GovButton
                        onClick={() => handleStartElection(
                          toMinutes(electionDuration, electionDurationUnit),
                          "✅ Next Election Started (Round 1)!"
                        )}
                        disabled={isProcessing || !electionDuration || toMinutes(electionDuration, electionDurationUnit) <= 0}
                      >
                        <Play style={{ width: "15px", height: "15px" }} /> Start New Election (Round 1)
                      </GovButton>
                      <GovButton
                        variant="gold"
                        onClick={() =>
                          handleStartElection(
                            5,
                            "⚡ Instant 5-Minute Election Started!"
                          )
                        }
                        disabled={isProcessing}
                      >
                        ⚡ 5-Min Test
                      </GovButton>
                    </div>
                  </div>
                )}
              </div>
            )}
          </GovCard>

          {/* Voter Verification */}
          <GovCard title="Verify Voter" icon={CheckCircle2} iconColor="#016630">
            <p style={{ fontSize: "14px", color: "#4a6957", marginBottom: "16px", lineHeight: 1.6 }}>
              Enter the voter's wallet address to verify them after checking their CNIC is in the NADRA database.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <input style={inputStyle} type="text" placeholder="Voter Wallet Address (0x...)"
                value={voterToVerify} onChange={e => setVoterToVerify(e.target.value)} />
              <GovButton onClick={() => handleTransaction(() => eVotingContract!.verifyVoter(voterToVerify), "✅ Voter Verified!")}
                disabled={isProcessing || !voterToVerify} fullWidth>
                <CheckCircle2 style={{ width: "15px", height: "15px" }} /> Verify Voter
              </GovButton>
            </div>
          </GovCard>
        </div>

        {/* ── Voting Window Control ── */}
        {electionState === 1 && (
          <GovCard title="Voting Window Control (Minutes / Hours / Days)" icon={Clock} iconColor="#016630" iconBg="#e6f7ed" style={{ marginBottom: "20px" }}>
            {votingWindowInfo?.active ? (
              <div style={{ background: "#e6f7ed", border: "1px solid #c8e6d4", borderRadius: "10px", padding: "14px 18px", marginBottom: "16px", display: "flex", gap: "10px", alignItems: "center" }}>
                <Clock style={{ width: "16px", height: "16px", color: "#016630" }} />
                <div>
                  <div style={{ fontWeight: 700, color: "#016630", fontSize: "14px" }}>🟢 Voting Window is OPEN</div>
                  <div style={{ fontSize: "12px", color: "#4a6957", marginTop: "2px" }}>
                    Opens: {new Date(votingWindowInfo.start * 1000).toLocaleString()} — Closes: {new Date(votingWindowInfo.end * 1000).toLocaleString()}
                  </div>
                </div>
              </div>
            ) : votingWindowInfo && votingWindowInfo.start > 0 ? (
              <div style={{ background: "#fff8e6", border: "1px solid #fde68a", borderRadius: "10px", padding: "14px 18px", marginBottom: "16px", display: "flex", gap: "10px", alignItems: "center" }}>
                <Clock style={{ width: "16px", height: "16px", color: "#b45309" }} />
                <div>
                  <div style={{ fontWeight: 700, color: "#92400e", fontSize: "14px" }}>🔴 Voting Window is CLOSED</div>
                  <div style={{ fontSize: "12px", color: "#b45309", marginTop: "2px" }}>
                    Was: {new Date(votingWindowInfo.start * 1000).toLocaleString()} — {new Date(votingWindowInfo.end * 1000).toLocaleString()}
                  </div>
                </div>
              </div>
            ) : (
              <p style={{ fontSize: "14px", color: "#4a6957", marginBottom: "14px" }}>
                No custom window set yet. Voters can only vote between <b>10AM–5PM PKT</b> by default. Set a custom window below.
              </p>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ fontSize: "12px", fontWeight: 700, color: "#013220", display: "block", marginBottom: "6px" }}>
                  Start Time (optional — leave blank for "now")
                </label>
                <input style={inputStyle} type="datetime-local"
                  value={votingWindowStart}
                  onChange={e => setVotingWindowStart(e.target.value)} />
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                  <label style={{ fontSize: "12px", fontWeight: 700, color: "#013220" }}>Window Duration</label>
                  <UnitSelector unit={votingWindowDurationUnit} setUnit={setVotingWindowDurationUnit} />
                </div>
                <input
                  style={inputStyle}
                  type="number"
                  min="1"
                  placeholder={`e.g. 60 ${votingWindowDurationUnit}`}
                  value={votingWindowDuration}
                  onChange={e => setVotingWindowDuration(e.target.value)}
                />
                <div style={{ fontSize: "11px", color: "#016630", fontWeight: 600, marginTop: "4px" }}>
                  ⏱️ Total Window Duration: {toMinutes(votingWindowDuration, votingWindowDurationUnit)} minutes ({votingWindowDuration || 0} {votingWindowDurationUnit})
                </div>

                {/* Quick Presets for window */}
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "8px" }}>
                  <button
                    type="button"
                    onClick={() => { setVotingWindowDuration("5"); setVotingWindowDurationUnit("minutes"); }}
                    style={{ padding: "4px 8px", fontSize: "11px", background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "6px", cursor: "pointer", color: "#016630", fontWeight: 600 }}
                  >
                    ⚡ 5 Mins (Test)
                  </button>
                  <button
                    type="button"
                    onClick={() => { setVotingWindowDuration("1"); setVotingWindowDurationUnit("hours"); }}
                    style={{ padding: "4px 8px", fontSize: "11px", background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "6px", cursor: "pointer", color: "#016630", fontWeight: 600 }}
                  >
                    ⏱️ 1 Hour
                  </button>
                  <button
                    type="button"
                    onClick={() => { setVotingWindowDuration("8"); setVotingWindowDurationUnit("hours"); }}
                    style={{ padding: "4px 8px", fontSize: "11px", background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "6px", cursor: "pointer", color: "#016630", fontWeight: 600 }}
                  >
                    🏛️ 8 Hours (Poll Day)
                  </button>
                  <button
                    type="button"
                    onClick={() => { setVotingWindowDuration("1"); setVotingWindowDurationUnit("days"); }}
                    style={{ padding: "4px 8px", fontSize: "11px", background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "6px", cursor: "pointer", color: "#016630", fontWeight: 600 }}
                  >
                    📅 24 Hours (Full Day)
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <GovButton
                  onClick={() => {
                    const startUnix = votingWindowStart
                      ? Math.floor(new Date(votingWindowStart).getTime() / 1000)
                      : 0;
                    handleTransaction(
                      () => eVotingContract!.setVotingWindow(startUnix, toMinutes(votingWindowDuration, votingWindowDurationUnit)),
                      "✅ Voting Window Set!"
                    );
                  }}
                  disabled={isProcessing || !votingWindowDuration || toMinutes(votingWindowDuration, votingWindowDurationUnit) <= 0}
                >
                  <Clock style={{ width: "15px", height: "15px" }} /> Set Voting Window
                </GovButton>
                <GovButton
                  variant="gold"
                  onClick={() =>
                    handleTransaction(
                      () => eVotingContract!.setVotingWindow(0, 5),
                      "⚡ Instant 5-Minute Voting Window Started!"
                    )
                  }
                  disabled={isProcessing}
                >
                  ⚡ Instant Start (5 min — Testing)
                </GovButton>
              </div>
            </div>
          </GovCard>
        )}

        {/* NADRA DB Simulator — Wallet Based */}
        <GovCard title="NADRA Database — Pre-Authorize Voter Wallet" icon={FileLock2} iconColor="#C9A84C" iconBg="#fefaee" style={{ marginBottom: "20px" }}>
          <p style={{ fontSize: "14px", color: "#4a6957", marginBottom: "16px", lineHeight: 1.6 }}>
            Authorize citizen voter wallet addresses in the NADRA database. When an authorized voter registers (or if they are already registered), they will <b>automatically receive 1 EVT voting token</b> directly into their wallet without requiring manual claim!
          </p>
          <div style={{ display: "flex", gap: "12px" }}>
            <input style={{ ...inputStyle, flex: 1 }} type="text"
              placeholder="Enter Voter Wallet Address (0x...)"
              value={nadraWallet} onChange={e => setNadraWallet(e.target.value)} />
            <GovButton onClick={handleAddNadraWallet} disabled={isProcessing || !nadraWallet} variant="gold">
              <FileLock2 style={{ width: "15px", height: "15px" }} /> Pre-Authorize & Auto-Send EVT
            </GovButton>
          </div>
        </GovCard>

        {/* Pending Candidate Applications */}
        <div style={{ margin: "20px 0" }}>
          <GovCard title="Pending Candidate Applications" icon={Clock} iconColor="#C9A84C" iconBg="#fefaee">
            {pendingApplications.length === 0 ? (
              <p style={{ color: "#4a6957", margin: 0 }}>No pending candidate applications. Candidates apply from the Candidate Portal (/candidate).</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {pendingApplications.map((app: any) => (
                  <div key={app.address} style={{
                    border: "1px solid #c8e6d4", borderRadius: "12px",
                    padding: "18px", background: "#f9fdf9",
                    boxShadow: "0 2px 8px rgba(1,100,50,0.04)",
                  }}>
                    <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", alignItems: "center" }}>
                      {app.imageURL ? (
                        <img src={app.imageURL} alt={app.name || "Candidate"}
                          style={{ width: "70px", height: "70px", borderRadius: "12px", objectFit: "cover", border: "2px solid #c8e6d4", flexShrink: 0 }} />
                      ) : (
                        <div style={{
                          width: "70px", height: "70px", borderRadius: "12px",
                          background: "linear-gradient(135deg, #013220, #016630)",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          color: "#F0D080", fontWeight: 800, fontSize: "24px", flexShrink: 0,
                        }}>
                          {app.name ? app.name.charAt(0).toUpperCase() : "?"}
                        </div>
                      )}
                      <div style={{ flex: 1, minWidth: "240px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                          <span style={{ fontWeight: 800, color: "#013220", fontSize: "17px" }}>{app.name || "Candidate"}</span>
                          <span style={{
                            background: "linear-gradient(135deg, #C9A84C, #F0D080)",
                            color: "#013220", padding: "3px 12px", borderRadius: "14px",
                            fontWeight: 800, fontSize: "12px", letterSpacing: "0.3px",
                          }}>
                            🚩 {app.partyName || "Independent"}
                          </span>
                        </div>
                        <div style={{ color: "#4a6957", fontSize: "13px", marginTop: "6px" }}>
                          👤 Age: <strong>{app.age?.toString() || "—"}</strong> · 📞 Phone: <strong>{app.phone || "—"}</strong>
                        </div>
                        <div style={{ fontFamily: "monospace", fontSize: "12px", color: "#888", marginTop: "4px" }}>
                          💳 Wallet: {app.address}
                        </div>
                        {app.cnicHash && (
                          <div style={{ fontFamily: "monospace", fontSize: "11px", color: "#666", marginTop: "4px" }}>
                            🆔 CNIC Hash: {app.cnicHash.slice(0, 16)}...{app.cnicHash.slice(-10)}
                          </div>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <GovButton
                          onClick={() => handleTransaction(
                            () => eVotingContract!.approveCandidateApplication(app.address),
                            "✅ Candidate approved!"
                          )}
                          disabled={isProcessing}
                        >
                          <CheckCircle2 style={{ width: "15px", height: "15px" }} /> Approve
                        </GovButton>
                        <GovButton
                          variant="danger"
                          onClick={() => handleTransaction(
                            () => eVotingContract!.rejectCandidateApplication(app.address),
                            "Application rejected"
                          )}
                          disabled={isProcessing}
                        >
                          <XCircle style={{ width: "15px", height: "15px" }} /> Reject
                        </GovButton>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GovCard>
        </div>

        {/* Pending Voter Registrations */}
        <div style={{ margin: "20px 0" }}>
          <GovCard title="Pending Voter Registration Requests" icon={Users} iconColor="#016630" iconBg="#e6f7ed">
            <p style={{ fontSize: "13px", color: "#4a6957", margin: "0 0 16px" }}>
              🪙 Approving a voter automatically registers them and transfers <b>1 EVT token</b> directly to their wallet so they can vote.
            </p>
            {pendingVoters.length === 0 ? (
              <p style={{ color: "#4a6957", margin: 0 }}>No pending voter registrations. Voters register from the Voter Dashboard (/dashboard).</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {pendingVoters.map((v: any) => (
                  <div key={v.address} style={{
                    border: "1px solid #c8e6d4", borderRadius: "12px",
                    padding: "16px 20px", background: "#f9fdf9",
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    flexWrap: "wrap", gap: "14px",
                  }}>
                    <div>
                      <div style={{ fontWeight: 800, color: "#013220", fontSize: "16px" }}>{v.name}</div>
                      <div style={{ fontFamily: "monospace", fontSize: "12px", color: "#666", marginTop: "2px" }}>
                        Wallet: {v.address}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "6px" }}>
                        <span style={{
                          background: v.isAuthorized ? "#e6f7ed" : "#fff8e6",
                          color: v.isAuthorized ? "#016630" : "#b45309",
                          border: `1px solid ${v.isAuthorized ? "#c8e6d4" : "#fde68a"}`,
                          padding: "2px 10px", borderRadius: "12px",
                          fontSize: "11px", fontWeight: 700,
                        }}>
                          {v.isAuthorized ? "✓ Pre-Authorized in NADRA" : "⚠️ Wallet Pending NADRA Authorization"}
                        </span>
                        <span style={{
                          background: "#e6f7ed", color: "#016630",
                          border: "1px solid #c8e6d4",
                          padding: "2px 10px", borderRadius: "12px",
                          fontSize: "11px", fontWeight: 700,
                        }}>
                          🪙 1 EVT auto-transfer on approve
                        </span>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "10px" }}>
                      <GovButton
                        variant={v.isAuthorized ? "primary" : "gold"}
                        onClick={() => handleTransaction(
                          () => v.isAuthorized 
                            ? eVotingContract!.verifyVoter(v.address)
                            : eVotingContract!.addAuthorizedVoterWallet(v.address),
                          "✅ Voter Approved & 1 EVT Token Transferred!"
                        )}
                        disabled={isProcessing}
                      >
                        <CheckCircle2 style={{ width: "15px", height: "15px" }} /> Approve & Send 1 EVT
                      </GovButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GovCard>
        </div>

        {/* Registered & Verified Voters Directory */}
        <div style={{ margin: "20px 0" }}>
          <GovCard title={`Registered & Verified Voters (${verifiedVoters.length})`} icon={CheckCircle2} iconColor="#016630" iconBg="#e6f7ed">
            <p style={{ fontSize: "13px", color: "#4a6957", margin: "0 0 16px" }}>
              All citizens verified via NADRA pre-authorization or approved registrations with <b>1 EVT token</b> issued.
            </p>
            {verifiedVoters.length === 0 ? (
              <p style={{ color: "#4a6957", margin: 0 }}>No verified voters yet. Pre-authorize a voter wallet in NADRA above or approve pending registrations.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
                  <thead>
                    <tr style={{ borderBottom: "2px solid #c8e6d4", color: "#013220" }}>
                      <th style={{ padding: "12px 14px", fontWeight: 800 }}>Voter Name</th>
                      <th style={{ padding: "12px 14px", fontWeight: 800 }}>Wallet Address</th>
                      <th style={{ padding: "12px 14px", fontWeight: 800 }}>NADRA Status</th>
                      <th style={{ padding: "12px 14px", fontWeight: 800 }}>Voting Activity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {verifiedVoters.map((v: any) => (
                      <tr key={v.address} style={{ borderBottom: "1px solid #eef6f0" }}>
                        <td style={{ padding: "14px", fontWeight: 700, color: "#013220" }}>
                          {v.name}
                        </td>
                        <td style={{ padding: "14px", fontFamily: "monospace", color: "#555" }}>
                          <a
                            href={`https://sepolia.etherscan.io/address/${v.address}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: "#016630", textDecoration: "underline" }}
                          >
                            {v.address.slice(0, 8)}...{v.address.slice(-6)}
                          </a>
                        </td>
                        <td style={{ padding: "14px" }}>
                          <span style={{
                            background: "#e6f7ed", color: "#016630",
                            border: "1px solid #c8e6d4",
                            padding: "3px 12px", borderRadius: "12px",
                            fontSize: "11px", fontWeight: 700,
                          }}>
                            ✓ Verified & 1 EVT Sent
                          </span>
                        </td>
                        <td style={{ padding: "14px" }}>
                          <span style={{
                            background: v.hasVoted ? "#e6f7ed" : "#fff8e6",
                            color: v.hasVoted ? "#016630" : "#b45309",
                            border: `1px solid ${v.hasVoted ? "#c8e6d4" : "#fde68a"}`,
                            padding: "3px 12px", borderRadius: "12px",
                            fontSize: "11px", fontWeight: 700,
                          }}>
                            {v.hasVoted ? "🗳️ Vote Cast" : "⏳ Has Not Voted"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </GovCard>
        </div>

        {/* Add Candidate */}
        <GovCard title="Add Candidate (Admin shortcut)" icon={PlusCircle} iconColor="#016630" style={{ marginBottom: "20px" }}>
          <p style={{ fontSize: "13px", color: "#4a6957", marginBottom: "14px" }}>
            Prefer candidates to register themselves via Candidate Portal. Use this only if you need to add one directly.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px", marginBottom: "16px" }}>
            <input style={inputStyle} type="text" placeholder="Candidate Wallet Address (0x...)"
              value={candidateAddress} onChange={e => setCandidateAddress(e.target.value)} />
            <input style={inputStyle} type="text" placeholder="Candidate Full Name"
              value={candidateName} onChange={e => setCandidateName(e.target.value)} />
            <input style={inputStyle} type="text" placeholder="Party Name / Symbol"
              value={candidateParty} onChange={e => setCandidateParty(e.target.value)} />
            <input style={inputStyle} type="text" placeholder="Profile Image URL (optional)"
              value={candidateImageUrl} onChange={e => setCandidateImageUrl(e.target.value)} />
          </div>
          <GovButton
            onClick={() => handleTransaction(
              () => eVotingContract!.addCandidate(candidateAddress, candidateName, candidateImageUrl || "", candidateParty),
              "✅ Candidate Added!"
            )}
            disabled={isProcessing || !candidateAddress || !candidateName || !candidateParty}
          >
            <PlusCircle style={{ width: "15px", height: "15px" }} /> Add Candidate
          </GovButton>
        </GovCard>

        {/* Candidates Table */}
        <GovCard title="Manage Candidates" icon={Users} iconColor="#016630">
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#f0faf4" }}>
                  {["Candidate", "Party", "Age", "Wallet Address", "Status", "Action"].map(h => (
                    <th key={h} style={{
                      padding: "12px 16px", textAlign: "left",
                      fontSize: "12px", fontWeight: 700, color: "#4a6957",
                      textTransform: "uppercase", letterSpacing: "0.5px",
                      borderBottom: "2px solid #c8e6d4",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {candidates.map((c: any, i) => (
                  <tr key={c.id.toString()} style={{
                    borderBottom: "1px solid #e6f7ed",
                    background: i % 2 === 0 ? "white" : "#f9fdf9",
                  }}>
                    <td style={{ padding: "13px 16px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        {c.imageURL ? (
                          <img src={c.imageURL} alt={c.name}
                            style={{ width: "38px", height: "38px", borderRadius: "8px", objectFit: "cover", border: "1.5px solid #c8e6d4", flexShrink: 0 }} />
                        ) : (
                          <div style={{
                            width: "38px", height: "38px", borderRadius: "8px",
                            background: "linear-gradient(135deg, #013220, #016630)",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            color: "#F0D080", fontWeight: 800, fontSize: "15px", flexShrink: 0,
                          }}>
                            {c.name ? c.name.charAt(0).toUpperCase() : "?"}
                          </div>
                        )}
                        <div>
                          <div style={{ fontWeight: 800, color: "#013220", fontSize: "14px" }}>{c.name}</div>
                          <div style={{ fontSize: "11px", color: "#016630", fontWeight: 600 }}>ID: #{c.id.toString()}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "13px 16px" }}>
                      <span style={{
                        background: "linear-gradient(135deg, #C9A84C, #F0D080)",
                        color: "#013220", padding: "3px 10px", borderRadius: "12px",
                        fontWeight: 800, fontSize: "11px", letterSpacing: "0.3px", display: "inline-block"
                      }}>
                        🚩 {c.partyName || "Independent"}
                      </span>
                    </td>
                    <td style={{ padding: "13px 16px", fontWeight: 600, color: "#4a6957", fontSize: "13px" }}>
                      {c.age ? `${c.age} yrs` : "—"}
                    </td>
                    <td style={{ padding: "13px 16px", fontSize: "12px", color: "#666", fontFamily: "monospace" }} title={c.candidateAddress}>
                      {c.candidateAddress.slice(0, 10)}...{c.candidateAddress.slice(-8)}
                    </td>
                    <td style={{ padding: "13px 16px" }}>
                      <span style={{
                        background: c.isActive ? "#e6f7ed" : "#fee2e2",
                        color: c.isActive ? "#016630" : "#dc2626",
                        border: `1px solid ${c.isActive ? "#c8e6d4" : "#fca5a5"}`,
                        padding: "3px 10px", borderRadius: "20px",
                        fontSize: "12px", fontWeight: 700,
                      }}>
                        {c.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td style={{ padding: "13px 16px" }}>
                      {c.isActive && (
                        <motion.button
                          whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                          onClick={() => confirm(`Deactivate "${c.name}"?`) &&
                            handleTransaction(() => eVotingContract!.deactivateCandidate(c.id), "Candidate Deactivated")}
                          disabled={isProcessing}
                          style={{
                            background: "#fee2e2", color: "#dc2626",
                            border: "1px solid #fca5a5",
                            padding: "5px 12px", borderRadius: "6px",
                            fontWeight: 600, fontSize: "12px", cursor: "pointer",
                          }}
                        >
                          Deactivate
                        </motion.button>
                      )}
                    </td>
                  </tr>
                ))}
                {candidates.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ padding: "40px", textAlign: "center", color: "#4a6957" }}>
                      No candidates added yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </GovCard>
      </div>
    </div>
  );
}
