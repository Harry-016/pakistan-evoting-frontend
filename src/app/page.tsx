"use client";

import { useState, useEffect } from "react";
import { useWallet } from "@/context/WalletContext";
import { ArrowRight, ShieldCheck, Zap, Users, Lock, CheckCircle, Globe, Vote, Clock } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";

const features = [
  {
    icon: ShieldCheck,
    title: "Tamper-Proof",
    desc: "Every vote cryptographically secured and permanently recorded on Ethereum blockchain.",
    color: "#00A651",
    bg: "#e6f7ed",
  },
  {
    icon: Lock,
    title: "CNIC Verified",
    desc: "NADRA-simulated identity verification ensures one citizen, one vote integrity.",
    color: "#016630",
    bg: "#e6f7ed",
  },
  {
    icon: Zap,
    title: "EVT Token System",
    desc: "Each verified voter receives one EVT token per round — burned after casting.",
    color: "#C9A84C",
    bg: "#fefaee",
  },
  {
    icon: Users,
    title: "Multi-Round Election",
    desc: "Full Round 1 → Runoff → Final Winner flow with automatic tie detection.",
    color: "#016630",
    bg: "#e6f7ed",
  },
  {
    icon: Globe,
    title: "Transparent Results",
    desc: "Real-time vote counts visible to all — no central authority can alter the result.",
    color: "#00A651",
    bg: "#e6f7ed",
  },
  {
    icon: CheckCircle,
    title: "Time-Restricted Voting",
    desc: "Voting enforced only 10AM–5PM PKT by the smart contract — no exceptions.",
    color: "#C9A84C",
    bg: "#fefaee",
  },
];

const stats = [
  { label: "Smart Contracts", value: "2 (UUPS Proxy)" },
  { label: "On-Chain Functions", value: "20+" },
  { label: "Network", value: "Sepolia Testnet" },
  { label: "Chain ID", value: "11155111" },
];

export default function Home() {
  const { address, connectWallet, isOwner, eVotingContract } = useWallet();
  const [electionState, setElectionState] = useState<number>(0);
  const [currentRound, setCurrentRound] = useState<number>(1);
  const [isVotingActive, setIsVotingActive] = useState<boolean>(false);
  const [remainingTime, setRemainingTime] = useState<string>("");

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        if (!eVotingContract) return;
        const state = await eVotingContract.getElectionState();
        setElectionState(Number(state));
        const round = await eVotingContract.currentRound();
        setCurrentRound(Number(round));
        const active = await eVotingContract.isVotingActive();
        setIsVotingActive(active);

        try {
          const wEnd = Number(await eVotingContract.votingEndTime());
          const now = Math.floor(Date.now() / 1000);
          const diff = wEnd - now;
          if (diff > 0 && active) {
            const m = Math.floor((diff % 3600) / 60);
            const s = diff % 60;
            const h = Math.floor(diff / 3600);
            setRemainingTime(h > 0 ? `${h}h ${m}m remaining` : `${m}m ${s}s remaining`);
          } else {
            setRemainingTime("");
          }
        } catch {}
      } catch {}
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 10000);
    return () => clearInterval(interval);
  }, [eVotingContract]);

  return (
    <div style={{ minHeight: "calc(100vh - 64px)", background: "#f0faf4" }}>
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section
        style={{
          background: "linear-gradient(160deg, #013220 0%, #016630 50%, #00A651 100%)",
          padding: "80px 24px 100px",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Background pattern */}
        <div style={{
          position: "absolute", inset: 0, opacity: 0.07,
          backgroundImage: "radial-gradient(circle at 25% 25%, white 1px, transparent 1px), radial-gradient(circle at 75% 75%, white 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }} />

        {/* Floating circles */}
        <motion.div
          animate={{ y: [0, -20, 0], opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          style={{
            position: "absolute", top: "20%", right: "10%",
            width: "300px", height: "300px", borderRadius: "50%",
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.1)",
          }}
        />
        <motion.div
          animate={{ y: [0, 15, 0], opacity: [0.08, 0.15, 0.08] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          style={{
            position: "absolute", bottom: "10%", left: "5%",
            width: "200px", height: "200px", borderRadius: "50%",
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        />

        <div style={{ maxWidth: "900px", margin: "0 auto", textAlign: "center", position: "relative" }}>
          {/* Government badge */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              background: "rgba(201,168,76,0.2)",
              border: "1px solid rgba(201,168,76,0.4)",
              borderRadius: "20px",
              padding: "6px 18px",
              marginBottom: "32px",
            }}
          >
            <ShieldCheck style={{ width: "14px", height: "14px", color: "#F0D080" }} />
            <span style={{ color: "#F0D080", fontSize: "12px", fontWeight: 700, letterSpacing: "1px", textTransform: "uppercase" }}>
              Government Blockchain Demo · Academic Project
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            style={{
              fontSize: "clamp(36px, 6vw, 68px)",
              fontWeight: 900,
              color: "white",
              lineHeight: 1.1,
              marginBottom: "24px",
              letterSpacing: "-1px",
            }}
          >
            Pakistan E-Voting
            <br />
            <span style={{ color: "#F0D080" }}>Blockchain System</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            style={{
              fontSize: "18px",
              color: "rgba(255,255,255,0.8)",
              marginBottom: "48px",
              maxWidth: "600px",
              margin: "0 auto 48px",
              lineHeight: 1.7,
            }}
          >
            Secure, transparent, and immutable electronic voting powered by
            Ethereum smart contracts with NADRA-verified CNIC authentication.
          </motion.p>

          {/* Live Election Status Notification Banner on Hero */}
          {electionState === 1 && isVotingActive && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "10px",
                background: "rgba(0, 166, 81, 0.25)",
                border: "1.5px solid #4ade80",
                borderRadius: "30px",
                padding: "8px 24px",
                marginBottom: "28px",
                boxShadow: "0 0 20px rgba(74, 222, 128, 0.3)",
              }}
            >
              <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 10px #4ade80" }} />
              <span style={{ color: "white", fontSize: "14px", fontWeight: 800 }}>
                🟢 ELECTION ROUND #{currentRound} IS LIVE ON BLOCKCHAIN
              </span>
              {remainingTime && (
                <span style={{ background: "#F0D080", color: "#013220", fontSize: "12px", fontWeight: 900, padding: "2px 10px", borderRadius: "12px" }}>
                  ⏳ {remainingTime}
                </span>
              )}
            </motion.div>
          )}

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            style={{ display: "flex", gap: "16px", justifyContent: "center", flexWrap: "wrap" }}
          >
            {/* Always accessible Voting Pool button */}
            <Link
              href="/voting-pool"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "10px",
                background: "linear-gradient(135deg, #F0D080, #C9A84C)",
                color: "#013220",
                padding: "14px 32px",
                borderRadius: "12px",
                fontWeight: 900,
                fontSize: "16px",
                textDecoration: "none",
                boxShadow: "0 8px 32px rgba(201,168,76,0.35)",
              }}
            >
              <Vote style={{ width: "20px", height: "20px" }} />
              Enter Voting Pool
              <ArrowRight style={{ width: "18px", height: "18px" }} />
            </Link>

            {address ? (
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", justifyContent: "center" }}>
                <Link
                  href={isOwner ? "/admin" : "/dashboard"}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "10px",
                    background: "white",
                    color: "#013220",
                    padding: "14px 32px",
                    borderRadius: "12px",
                    fontWeight: 800,
                    fontSize: "16px",
                    textDecoration: "none",
                    boxShadow: "0 8px 32px rgba(0,0,0,0.2)",
                  }}
                >
                  {isOwner ? "Enter Admin Portal" : "Voter Registration"}
                  <ArrowRight style={{ width: "18px", height: "18px" }} />
                </Link>
              </div>
            ) : (
              <motion.button
                onClick={connectWallet}
                whileHover={{ scale: 1.04, y: -2 }}
                whileTap={{ scale: 0.97 }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "10px",
                  background: "white",
                  color: "#013220",
                  padding: "14px 32px",
                  borderRadius: "12px",
                  fontWeight: 800,
                  fontSize: "16px",
                  border: "none",
                  cursor: "pointer",
                  boxShadow: "0 8px 32px rgba(0,0,0,0.2)",
                }}
              >
                Connect MetaMask
                <ArrowRight style={{ width: "18px", height: "18px" }} />
              </motion.button>
            )}

            {!isOwner && (
              <Link
                href="/candidate"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "10px",
                  background: "rgba(240,208,128,0.18)",
                  color: "#F0D080",
                  padding: "14px 28px",
                  borderRadius: "12px",
                  fontWeight: 700,
                  fontSize: "16px",
                  textDecoration: "none",
                  border: "1px solid rgba(240,208,128,0.45)",
                }}
              >
                Candidate Portal
              </Link>
            )}

            <Link
              href="/results"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "10px",
                background: "rgba(255,255,255,0.12)",
                color: "white",
                padding: "14px 28px",
                borderRadius: "12px",
                fontWeight: 700,
                fontSize: "16px",
                textDecoration: "none",
                border: "1px solid rgba(255,255,255,0.25)",
              }}
            >
              <Zap style={{ width: "18px", height: "18px" }} />
              Live Results
            </Link>
          </motion.div>
        </div>
      </section>

      {/* ── Stats Bar ──────────────────────────────────────────────────── */}
      <section style={{
        background: "white",
        borderBottom: "1px solid #c8e6d4",
        padding: "0",
      }}>
        <div style={{
          maxWidth: "1100px",
          margin: "0 auto",
          padding: "0 24px",
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: "0",
        }}>
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 + i * 0.1 }}
              style={{
                padding: "24px",
                textAlign: "center",
                borderRight: i < 3 ? "1px solid #e6f7ed" : "none",
              }}
            >
              <div style={{ fontSize: "28px", fontWeight: 900, color: "#016630" }}>{s.value}</div>
              <div style={{ fontSize: "12px", color: "#4a6957", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>{s.label}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── Features Grid ──────────────────────────────────────────────── */}
      <section style={{ padding: "80px 24px", maxWidth: "1100px", margin: "0 auto" }}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          style={{ textAlign: "center", marginBottom: "56px" }}
        >
          <h2 style={{ fontSize: "36px", fontWeight: 900, color: "#013220", marginBottom: "12px" }}>
            Why Blockchain Voting?
          </h2>
          <p style={{ fontSize: "16px", color: "#4a6957", maxWidth: "500px", margin: "0 auto", lineHeight: 1.7 }}>
            Every vote is recorded permanently on-chain. No tampering, no double-voting, no bias.
          </p>
        </motion.div>

        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: "24px",
        }}>
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                whileHover={{ y: -4 }}
                style={{
                  background: "white",
                  border: "1px solid #c8e6d4",
                  borderRadius: "16px",
                  padding: "28px",
                  boxShadow: "0 2px 12px rgba(1,100,50,0.06)",
                  transition: "all 0.2s",
                }}
              >
                <div style={{
                  width: "48px", height: "48px",
                  borderRadius: "12px",
                  background: f.bg,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  marginBottom: "16px",
                }}>
                  <Icon style={{ width: "24px", height: "24px", color: f.color }} />
                </div>
                <h3 style={{ fontSize: "17px", fontWeight: 700, color: "#013220", marginBottom: "8px" }}>
                  {f.title}
                </h3>
                <p style={{ fontSize: "14px", color: "#4a6957", lineHeight: 1.6, margin: 0 }}>
                  {f.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ── CTA Banner ─────────────────────────────────────────────────── */}
      <section style={{
        background: "linear-gradient(135deg, #013220 0%, #016630 100%)",
        margin: "0 24px 80px",
        borderRadius: "24px",
        padding: "56px 40px",
        textAlign: "center",
        position: "relative",
        overflow: "hidden",
        maxWidth: "1052px",
        marginLeft: "auto",
        marginRight: "auto",
      }}>
        <div style={{
          position: "absolute", top: "-50%", right: "-10%",
          width: "400px", height: "400px", borderRadius: "50%",
          background: "rgba(255,255,255,0.04)",
        }} />
        <h2 style={{ fontSize: "32px", fontWeight: 900, color: "white", marginBottom: "16px" }}>
          Ready to Cast Your Vote?
        </h2>
        <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "16px", marginBottom: "32px", maxWidth: "480px", margin: "0 auto 32px" }}>
          Connect your MetaMask wallet, register with your CNIC, get verified, and cast your blockchain vote.
        </p>
        {address ? (
          <Link
            href={isOwner ? "/admin" : "/dashboard"}
            style={{
              display: "inline-flex", alignItems: "center", gap: "10px",
              background: "white", color: "#013220",
              padding: "14px 32px", borderRadius: "12px",
              fontWeight: 800, fontSize: "16px", textDecoration: "none",
            }}
          >
            {isOwner ? "Open Admin Portal" : "Go to Voter Dashboard"} <ArrowRight style={{ width: "18px", height: "18px" }} />
          </Link>
        ) : (
          <motion.button
            onClick={connectWallet}
            whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
            style={{
              display: "inline-flex", alignItems: "center", gap: "10px",
              background: "#F0D080", color: "#013220",
              padding: "14px 32px", borderRadius: "12px",
              fontWeight: 800, fontSize: "16px", border: "none", cursor: "pointer",
              boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
            }}
          >
            Connect Wallet to Start <ArrowRight style={{ width: "18px", height: "18px" }} />
          </motion.button>
        )}
      </section>
    </div>
  );
}
