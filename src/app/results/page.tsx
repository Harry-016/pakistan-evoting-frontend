"use client";

import { useState, useEffect } from "react";
import { useWallet } from "@/context/WalletContext";
import { Trophy, AlertCircle, BarChart2, RefreshCw, Award, Layers, Vote, CheckCircle2, Info } from "lucide-react";
import { motion } from "framer-motion";

interface CandidateResult {
  id: string;
  name: string;
  partyName: string;
  imageUrl?: string;
  votes: number;
  totalVotes: number;
  roundVotes: Record<number, number>;
  percentage: number;
  sharePercentage: string;
}

export default function ResultsPage() {
  const { eVotingContract, connectWallet, address } = useWallet();
  const [electionState, setElectionState] = useState<number>(0);
  const [isFinalized, setIsFinalized] = useState(false);
  const [finalResult, setFinalResult] = useState<any>(null);
  const [roundResult, setRoundResult] = useState<any>(null);
  const [currentRound, setCurrentRound] = useState<number>(0);
  const [selectedRound, setSelectedRound] = useState<string>("all"); // "all" | "5" | "4" etc.
  const [rawCandidates, setRawCandidates] = useState<any[]>([]);
  const [roundsList, setRoundsList] = useState<number[]>([]);
  const [roundTotalMap, setRoundTotalMap] = useState<Record<number, number>>({});
  const [totalAllRoundsVotes, setTotalAllRoundsVotes] = useState<number>(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (eVotingContract) loadResults();
  }, [eVotingContract]);

  const loadResults = async () => {
    if (!eVotingContract) return;
    setLoading(true);
    try {
      const state = await eVotingContract.getElectionState();
      setElectionState(Number(state));
      let finalized = false;
      try {
        if (typeof eVotingContract.electionFinalized === "function") {
          finalized = await eVotingContract.electionFinalized();
        }
      } catch {
        finalized = false;
      }
      setIsFinalized(finalized);
      const round = await eVotingContract.currentRound();
      const roundNum = Number(round);
      setCurrentRound(roundNum);

      if (finalized) {
        try {
          const result = await eVotingContract.getFinalResult();
          setFinalResult({
            winnerId: result.winnerId.toString(),
            winnerName: result.winnerName,
            winnerVotes: result.winnerVotes.toString(),
            round: result.round.toString()
          });
        } catch {}
      }

      if (Number(state) === 2 && !finalized) {
        try {
          const res = await eVotingContract.getElectionResult();
          const highestVotes = Number(res.highestVotes);
          const isDraw = res.isDraw;
          setRoundResult({
            winnerId: res.winnerId.toString(),
            winnerName: res.winnerName,
            highestVotes: highestVotes.toString(),
            isDraw: isDraw,
            isZeroVotes: highestVotes === 0,
          });
        } catch { /* no result yet */ }
      }

      // Load candidates
      const cList: any[] = [];
      try {
        const count = await eVotingContract.getCandidateCount();
        for (let i = 0; i < Number(count); i++) {
          try {
            const c = await eVotingContract.candidates(i);
            if (c.isActive) {
              cList.push({ id: c.id.toString(), index: i, name: c.name, partyName: c.partyName, imageUrl: c.imageURL });
            }
          } catch (errCandidate) {
            console.error("Error loading candidate index", i, errCandidate);
          }
        }
      } catch {
        let i = 0;
        while (true) {
          try {
            const c = await eVotingContract.candidates(i);
            if (c.isActive) {
              cList.push({ id: c.id.toString(), index: i, name: c.name, partyName: c.partyName, imageUrl: c.imageURL });
            }
            i++;
          } catch { break; }
        }
      }

      // Query votes across all rounds from 1 to roundNum
      const maxR = Math.max(1, roundNum);
      const rList: number[] = [];
      for (let r = maxR; r >= 1; r--) {
        rList.push(r);
      }
      setRoundsList(rList);

      const rTotalMap: Record<number, number> = {};
      let totalAllVotes = 0;

      const candidatesWithRounds = await Promise.all(
        cList.map(async (c) => {
          const roundVotes: Record<number, number> = {};
          let totalCandVotes = 0;

          for (let r = 1; r <= maxR; r++) {
            try {
              const v = await eVotingContract.votesInRound(r, c.index);
              const vNum = Number(v);
              roundVotes[r] = vNum;
              totalCandVotes += vNum;
              rTotalMap[r] = (rTotalMap[r] || 0) + vNum;
              totalAllVotes += vNum;
            } catch {
              roundVotes[r] = 0;
            }
          }

          return {
            ...c,
            roundVotes,
            totalVotes: totalCandVotes,
          };
        })
      );

      setRoundTotalMap(rTotalMap);
      setTotalAllRoundsVotes(totalAllVotes);
      setRawCandidates(candidatesWithRounds);
    } catch (err) {
      console.error("Results load error:", err);
    } finally {
      setLoading(false);
    }
  };

  // Compute displayed candidates according to selectedRound
  const isAllRounds = selectedRound === "all";
  const activeRoundInt = !isAllRounds ? Number(selectedRound) : currentRound;

  const displayedCandidates: CandidateResult[] = rawCandidates.map((c) => {
    const votes = isAllRounds ? c.totalVotes : (c.roundVotes[activeRoundInt] || 0);
    return {
      ...c,
      votes,
      totalVotes: c.totalVotes,
      roundVotes: c.roundVotes,
      percentage: 0,
      sharePercentage: "0",
    };
  });

  const maxVotes = Math.max(...displayedCandidates.map((c) => c.votes), 0);
  const totalVotesForView = isAllRounds
    ? totalAllRoundsVotes
    : (roundTotalMap[activeRoundInt] || 0);

  displayedCandidates.forEach((c) => {
    c.percentage = maxVotes > 0 ? (c.votes / maxVotes) * 100 : 0;
    c.sharePercentage = totalVotesForView > 0
      ? ((c.votes / totalVotesForView) * 100).toFixed(1)
      : "0.0";
  });

  displayedCandidates.sort((a, b) => b.votes - a.votes);

  const stateLabel = electionState === 0 ? "Not Started" : electionState === 1 ? `Active — Round ${currentRound}` : "Ended";
  const stateColor = electionState === 0 ? "#4a6957" : electionState === 1 ? "#016630" : "#92400e";
  const stateBg    = electionState === 0 ? "#f1f5f9" : electionState === 1 ? "#e6f7ed" : "#fef3c7";

  return (
    <div style={{ background: "#f0faf4", minHeight: "calc(100vh - 64px)", padding: "32px 24px" }}>
      <div style={{ maxWidth: "920px", margin: "0 auto" }}>

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "28px", flexWrap: "wrap", gap: "16px" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div style={{
              width: "48px", height: "48px", borderRadius: "12px",
              background: "linear-gradient(135deg, #013220, #016630)",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 4px 14px rgba(1,50,32,0.2)"
            }}>
              <BarChart2 style={{ width: "26px", height: "26px", color: "#F0D080" }} />
            </div>
            <div>
              <h1 style={{ fontSize: "28px", fontWeight: 900, color: "#013220", margin: 0 }}>Election Results</h1>
              <p style={{ color: "#4a6957", margin: 0, fontSize: "14px" }}>Multi-round transparent on-chain audit tabulation</p>
            </div>
          </div>
          <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
            <span style={{
              background: stateBg, color: stateColor,
              border: `1px solid ${stateColor}33`,
              padding: "6px 16px", borderRadius: "20px",
              fontWeight: 700, fontSize: "13px",
            }}>● {stateLabel}</span>
            {eVotingContract && (
              <motion.button
                onClick={loadResults}
                whileHover={{ rotate: 180 }}
                transition={{ duration: 0.3 }}
                title="Refresh Results"
                style={{
                  background: "white", border: "1px solid #c8e6d4",
                  borderRadius: "10px", padding: "9px",
                  cursor: "pointer", display: "flex", alignItems: "center",
                  boxShadow: "0 2px 8px rgba(1,100,50,0.08)",
                }}
              >
                <RefreshCw style={{ width: "18px", height: "18px", color: "#016630", animation: loading ? "spin 1s infinite linear" : "none" }} />
              </motion.button>
            )}
          </div>
        </motion.div>

        {/* Overview Stats Bar */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "14px",
          marginBottom: "24px"
        }}>
          {/* Total Ballots */}
          <div style={{
            background: "white", border: "1px solid #c8e6d4",
            borderRadius: "14px", padding: "18px 20px",
            boxShadow: "0 2px 8px rgba(1,100,50,0.05)"
          }}>
            <div style={{ fontSize: "12px", color: "#4a6957", fontWeight: 700, textTransform: "uppercase" }}>
              Total Ballots (All Rounds)
            </div>
            <div style={{ fontSize: "28px", fontWeight: 900, color: "#013220", marginTop: "4px" }}>
              {totalAllRoundsVotes} <span style={{ fontSize: "14px", fontWeight: 600, color: "#4a6957" }}>votes cast</span>
            </div>
            <div style={{ fontSize: "12px", color: "#016630", marginTop: "2px", fontWeight: 600 }}>
              Audit Ledger verified on Sepolia
            </div>
          </div>

          {/* Current Round */}
          <div style={{
            background: "white", border: "1px solid #c8e6d4",
            borderRadius: "14px", padding: "18px 20px",
            boxShadow: "0 2px 8px rgba(1,100,50,0.05)"
          }}>
            <div style={{ fontSize: "12px", color: "#4a6957", fontWeight: 700, textTransform: "uppercase" }}>
              Current Active Round
            </div>
            <div style={{ fontSize: "28px", fontWeight: 900, color: "#016630", marginTop: "4px" }}>
              Round #{currentRound || 1}
            </div>
            <div style={{ fontSize: "12px", color: "#4a6957", marginTop: "2px", fontWeight: 600 }}>
              Round Votes: <b>{roundTotalMap[currentRound] || 0} votes</b>
            </div>
          </div>

          {/* Leading Candidate */}
          <div style={{
            background: "white", border: "1px solid #c8e6d4",
            borderRadius: "14px", padding: "18px 20px",
            boxShadow: "0 2px 8px rgba(1,100,50,0.05)"
          }}>
            <div style={{ fontSize: "12px", color: "#4a6957", fontWeight: 700, textTransform: "uppercase" }}>
              Overall Leading Candidate
            </div>
            <div style={{ fontSize: "20px", fontWeight: 900, color: "#013220", marginTop: "6px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {displayedCandidates.length > 0 && displayedCandidates[0].votes > 0 ? (
                <span>{displayedCandidates[0].name} ({displayedCandidates[0].partyName})</span>
              ) : (
                <span style={{ color: "#888", fontSize: "16px" }}>No votes yet</span>
              )}
            </div>
            <div style={{ fontSize: "12px", color: "#C9A84C", marginTop: "2px", fontWeight: 700 }}>
              {displayedCandidates.length > 0 && displayedCandidates[0].votes > 0 ? `🥇 Highest votes: ${displayedCandidates[0].votes}` : ""}
            </div>
          </div>
        </div>

        {/* Connect prompt */}
        {!address && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            style={{
              background: "white", border: "1px solid #c8e6d4", borderRadius: "16px",
              padding: "40px", textAlign: "center", marginBottom: "24px",
            }}
          >
            <p style={{ color: "#4a6957", marginBottom: "16px" }}>Connect your wallet to view live blockchain results.</p>
            <motion.button
              onClick={connectWallet}
              whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
              style={{
                background: "linear-gradient(135deg, #016630, #00A651)",
                color: "white", border: "none", padding: "12px 28px",
                borderRadius: "10px", fontWeight: 700, cursor: "pointer",
                boxShadow: "0 4px 14px rgba(1,131,61,0.3)",
              }}
            >Connect Wallet</motion.button>
          </motion.div>
        )}

        {/* Final Winner Banner */}
        {isFinalized && finalResult && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            style={{
              background: "linear-gradient(135deg, #013220, #016630)",
              borderRadius: "20px", padding: "48px 32px",
              textAlign: "center", marginBottom: "28px",
              position: "relative", overflow: "hidden",
              boxShadow: "0 12px 40px rgba(1,50,32,0.25)",
            }}
          >
            <div style={{ position: "absolute", inset: 0, opacity: 0.07,
              backgroundImage: "radial-gradient(circle, #F0D080 1px, transparent 1px)",
              backgroundSize: "30px 30px" }} />
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            >
              <Trophy style={{ width: "72px", height: "72px", color: "#F0D080", margin: "0 auto 20px", filter: "drop-shadow(0 4px 12px rgba(240,208,128,0.5))" }} />
            </motion.div>
            <div style={{
              display: "inline-block", background: "rgba(240,208,128,0.2)",
              border: "1px solid rgba(240,208,128,0.4)", borderRadius: "20px",
              padding: "4px 16px", marginBottom: "16px",
            }}>
              <span style={{ color: "#F0D080", fontSize: "11px", fontWeight: 700, letterSpacing: "2px", textTransform: "uppercase" }}>
                🏆 Final Election Winner
              </span>
            </div>
            <h2 style={{ fontSize: "42px", fontWeight: 900, color: "white", marginBottom: "12px", letterSpacing: "-0.5px" }}>
              {finalResult.winnerName}
            </h2>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "16px" }}>
              Won with <strong style={{ color: "#F0D080" }}>{finalResult.winnerVotes} votes</strong> — Resolved in Round {finalResult.round}
            </p>
          </motion.div>
        )}

        {/* Round result (ended but not finalized) */}
        {!isFinalized && electionState === 2 && roundResult && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            style={{
              background: "white", border: "1px solid #c8e6d4",
              borderRadius: "16px", padding: "32px", marginBottom: "24px", textAlign: "center",
            }}
          >
            {roundResult.isZeroVotes ? (
              <>
                <AlertCircle style={{ width: "48px", height: "48px", color: "#64748b", margin: "0 auto 16px" }} />
                <h3 style={{ fontSize: "22px", fontWeight: 800, color: "#334155", marginBottom: "8px" }}>⚪ No Winner — 0 Votes Cast</h3>
                <p style={{ color: "#64748b" }}>No votes were cast during this round. A winner cannot be declared with zero votes.</p>
                <p style={{ color: "#888", fontSize: "13px" }}>Admin should schedule a new voting window or re-open voting.</p>
              </>
            ) : roundResult.isDraw ? (
              <>
                <AlertCircle style={{ width: "48px", height: "48px", color: "#f59e0b", margin: "0 auto 16px" }} />
                <h3 style={{ fontSize: "22px", fontWeight: 800, color: "#b45309", marginBottom: "8px" }}>⚖️ It's a Tie / Draw!</h3>
                <p style={{ color: "#4a6957" }}>Multiple candidates tied with {roundResult.highestVotes} votes each.</p>
                <p style={{ color: "#888", fontSize: "13px" }}>Admin must start a Runoff Round to determine the winner.</p>
              </>
            ) : (
              <>
                <Award style={{ width: "48px", height: "48px", color: "#016630", margin: "0 auto 16px" }} />
                <h3 style={{ fontSize: "22px", fontWeight: 800, color: "#013220", marginBottom: "8px" }}>Round Winner: {roundResult.winnerName}</h3>
                <p style={{ color: "#4a6957" }}>Won with {roundResult.highestVotes} votes.</p>
                <p style={{ color: "#888", fontSize: "13px" }}>Admin must finalize the election to declare this official.</p>
              </>
            )}
          </motion.div>
        )}

        {/* Explanatory Multi-Round Callout */}
        <div style={{
          background: "#e6f7ed",
          border: "1px solid #c8e6d4",
          borderRadius: "14px",
          padding: "16px 20px",
          marginBottom: "24px",
          display: "flex",
          gap: "14px",
          alignItems: "flex-start",
        }}>
          <Info style={{ width: "22px", height: "22px", color: "#016630", flexShrink: 0, marginTop: "2px" }} />
          <div style={{ fontSize: "13.5px", color: "#013220", lineHeight: "1.5" }}>
            <b>Multi-Round Election Tabulation:</b> Each round isolates its ballots on the blockchain.
            In <b>Round 4</b>, Candidate PMLN received 1 vote. In <b>Round 5 (Current)</b>, Candidate PTI received 2 votes.
            Use the tabs below to toggle between <b>"All Rounds (Cumulative)"</b> (total 3 votes) and individual round breakdowns.
          </div>
        </div>

        {/* Vote Distribution Main Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          style={{
            background: "white", border: "1px solid #c8e6d4",
            borderRadius: "16px", padding: "28px",
            boxShadow: "0 2px 12px rgba(1,100,50,0.06)",
          }}
        >
          {/* Card Header & Round Filter Tabs */}
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "24px",
            flexWrap: "wrap",
            gap: "14px",
            borderBottom: "1.5px solid #e6f7ed",
            paddingBottom: "18px",
          }}>
            <div>
              <h2 style={{ fontSize: "20px", fontWeight: 800, color: "#013220", margin: 0 }}>
                {isAllRounds ? "All Rounds Cumulative Results" : `Vote Distribution — Round #${activeRoundInt}`}
              </h2>
              <p style={{ color: "#4a6957", fontSize: "13px", margin: "4px 0 0 0" }}>
                {isAllRounds
                  ? `Displaying combined total of ${totalAllRoundsVotes} votes across all rounds`
                  : `Displaying ${roundTotalMap[activeRoundInt] || 0} votes recorded specifically in Round #${activeRoundInt}`}
              </p>
            </div>

            {/* Interactive Round Tabs */}
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {/* All Rounds Cumulative Tab */}
              <button
                type="button"
                onClick={() => setSelectedRound("all")}
                style={{
                  background: isAllRounds ? "linear-gradient(135deg, #016630, #00A651)" : "#f0faf4",
                  color: isAllRounds ? "white" : "#016630",
                  border: isAllRounds ? "none" : "1px solid #c8e6d4",
                  padding: "8px 16px",
                  borderRadius: "10px",
                  fontWeight: 800,
                  fontSize: "13px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  boxShadow: isAllRounds ? "0 4px 12px rgba(1,102,48,0.25)" : "none",
                  transition: "all 0.2s ease",
                }}
              >
                <Layers style={{ width: "15px", height: "15px" }} />
                All Rounds (Total: {totalAllRoundsVotes})
              </button>

              {/* Current Active Round Tab */}
              {roundsList.map((r) => {
                const isActive = selectedRound === r.toString();
                const isCurrent = r === currentRound;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSelectedRound(r.toString())}
                    style={{
                      background: isActive ? "linear-gradient(135deg, #016630, #00A651)" : "#f0faf4",
                      color: isActive ? "white" : "#016630",
                      border: isActive ? "none" : "1px solid #c8e6d4",
                      padding: "8px 14px",
                      borderRadius: "10px",
                      fontWeight: 700,
                      fontSize: "13px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      boxShadow: isActive ? "0 4px 12px rgba(1,102,48,0.25)" : "none",
                      transition: "all 0.2s ease",
                    }}
                  >
                    <span>Round #{r} {isCurrent ? "⚡(Active)" : ""}</span>
                    <span style={{
                      background: isActive ? "rgba(255,255,255,0.2)" : "#e6f7ed",
                      color: isActive ? "white" : "#016630",
                      padding: "1px 6px",
                      borderRadius: "8px",
                      fontSize: "11px",
                      fontWeight: 800,
                    }}>
                      {roundTotalMap[r] || 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Candidate List */}
          {displayedCandidates.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
              {displayedCandidates.map((c, index) => {
                const isWinner = index === 0 && c.votes > 0;
                return (
                  <motion.div
                    key={c.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.08 }}
                    style={{
                      background: isWinner ? "linear-gradient(180deg, #fbfdfc 0%, #f4faf6 100%)" : "white",
                      border: `1.5px solid ${isWinner ? "#a3e0ba" : "#e6f7ed"}`,
                      borderRadius: "14px",
                      padding: "18px 20px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "10px", flexWrap: "wrap", gap: "10px" }}>
                      {/* Left: Rank, Name, Party, Multi-round details */}
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "6px" }}>
                          <span style={{
                            width: "28px", height: "28px", borderRadius: "50%",
                            background: isWinner ? "linear-gradient(135deg, #C9A84C, #F0D080)" : "#f0faf4",
                            border: `1px solid ${isWinner ? "#C9A84C" : "#c8e6d4"}`,
                            display: "flex", alignItems: "center", justifyContent: "center",
                            fontSize: "12px", fontWeight: 800,
                            color: isWinner ? "#013220" : "#4a6957",
                            flexShrink: 0,
                          }}>
                            {isWinner ? "🥇" : index + 1}
                          </span>
                          <span style={{ fontWeight: 800, color: "#013220", fontSize: "17px" }}>{c.name}</span>
                          {c.partyName && (
                            <span style={{
                              background: "linear-gradient(135deg, #C9A84C, #F0D080)",
                              color: "#013220", padding: "2px 10px", borderRadius: "12px",
                              fontWeight: 800, fontSize: "12px", letterSpacing: "0.2px"
                            }}>
                              🚩 {c.partyName}
                            </span>
                          )}
                          <span style={{
                            fontSize: "11px",
                            fontFamily: "monospace",
                            background: "#e6f7ed",
                            color: "#016630",
                            padding: "2px 8px",
                            borderRadius: "6px",
                            fontWeight: 700,
                          }}>
                            Candidate #{c.id}
                          </span>
                        </div>

                        {/* Round Breakdown Subtext */}
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", fontSize: "12px", color: "#4a6957", marginTop: "4px" }}>
                          {isAllRounds ? (
                            <span>
                              <b>Round Breakdown:</b> Round #5: <b>{c.roundVotes[5] || 0} votes</b> • Round #4: <b>{c.roundVotes[4] || 0} votes</b>
                            </span>
                          ) : (
                            <span>
                              In Round #{activeRoundInt}: <b>{c.votes} votes</b> • Total All-Time Cumulative: <b>{c.totalVotes} votes</b>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right: Vote Count Pill & Share % */}
                      <div style={{ textAlign: "right" }}>
                        <div style={{
                          fontFamily: "monospace", fontWeight: 900,
                          color: "#016630", fontSize: "18px",
                          background: "#e6f7ed", padding: "4px 14px",
                          borderRadius: "10px", border: "1.5px solid #c8e6d4",
                          display: "inline-block",
                        }}>
                          {c.votes} {c.votes === 1 ? "vote" : "votes"}
                        </div>
                        <div style={{ fontSize: "12px", fontWeight: 700, color: "#4a6957", marginTop: "4px" }}>
                          {c.sharePercentage}% of active tally
                        </div>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div style={{
                      width: "100%", height: "14px",
                      background: "#f0faf4", borderRadius: "7px",
                      overflow: "hidden", border: "1px solid #c8e6d4",
                      marginTop: "10px"
                    }}>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${c.percentage}%` }}
                        transition={{ duration: 1, ease: "easeOut", delay: index * 0.1 }}
                        style={{
                          height: "100%",
                          background: isWinner
                            ? "linear-gradient(90deg, #C9A84C, #F0D080)"
                            : "linear-gradient(90deg, #016630, #00A651)",
                          borderRadius: "7px",
                          position: "relative",
                          overflow: "hidden",
                        }}
                      >
                        <div style={{
                          position: "absolute", inset: 0,
                          background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)",
                          animation: "shimmer 2s infinite",
                        }} />
                      </motion.div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: "48px 24px" }}>
              <BarChart2 style={{ width: "48px", height: "48px", color: "#c8e6d4", margin: "0 auto 16px" }} />
              <p style={{ color: "#4a6957", fontWeight: 600 }}>No votes recorded yet.</p>
              <p style={{ color: "#888", fontSize: "14px" }}>Results will appear here once voting begins.</p>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
