"use client";

import { useState, useEffect } from "react";
import { useWallet } from "@/context/WalletContext";
import { useNotification } from "@/context/NotificationContext";
import {
  UserCheck, Award, Wallet, Clock, CheckCircle,
  AlertTriangle, FileText, Phone, User, Calendar, Flag, ImagePlus
} from "lucide-react";
import { ethers } from "ethers";
import { motion, AnimatePresence } from "framer-motion";

// ─── Reusable styled input ────────────────────────────────────────────────────
const GovInput = ({
  icon: Icon, label, placeholder, value, onChange, type = "text", required = false, disabled = false
}: any) => (
  <div>
    <label style={{ fontSize: "12px", fontWeight: 700, color: "#4a6957", textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: "6px" }}>
      {label}{required && <span style={{ color: "#dc2626" }}> *</span>}
    </label>
    <div style={{ position: "relative" }}>
      <div style={{
        position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)",
        color: "#4a6957", pointerEvents: "none",
      }}>
        <Icon style={{ width: "16px", height: "16px" }} />
      </div>
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        disabled={disabled}
        required={required}
        style={{
          width: "100%",
          padding: "11px 14px 11px 38px",
          border: "1.5px solid #c8e6d4",
          borderRadius: "10px",
          fontSize: "14px",
          color: "#013220",
          background: disabled ? "#f0faf4" : "white",
          outline: "none",
          boxSizing: "border-box",
          transition: "border-color 0.2s",
        }}
      />
    </div>
  </div>
);

export default function CandidatePortal() {
  const { address, eVotingContract, connectWallet, isOwner } = useWallet();
  const { showNotification } = useNotification();

  const [name, setName]         = useState("");
  const [cnic, setCnic]         = useState("");
  const [phone, setPhone]       = useState("");
  const [age, setAge]           = useState("");
  const [partyName, setPartyName] = useState("");
  const [imageURL, setImageURL] = useState("");

  const [isProcessing, setIsProcessing]   = useState(false);
  const [appStatus, setAppStatus]         = useState<null | "pending" | "approved" | "rejected">(null);
  const [existingApp, setExistingApp]     = useState<any>(null);
  const [electionState, setElectionState] = useState<number>(0);
  const [isAlreadyCandidate, setIsAlreadyCandidate] = useState(false);
  const [isVoter, setIsVoter] = useState(false);

  useEffect(() => {
    if (eVotingContract && address) loadStatus();
  }, [eVotingContract, address]);

  const loadStatus = async () => {
    try {
      if (!eVotingContract || !address) return;
      const state = await eVotingContract.getElectionState();
      setElectionState(Number(state));

      const candidate = await eVotingContract.isCandidate(address);
      setIsAlreadyCandidate(candidate);

      const voter = await eVotingContract.voters(address);
      setIsVoter(voter.isRegistered);

      const app = await eVotingContract.candidateApplications(address);
      if (app.exists) {
        setExistingApp(app);
        setAppStatus(["pending", "approved", "rejected"][Number(app.status)] as any);
      }
    } catch (err) { console.error(err); }
  };

  const handleSubmit = async () => {
    if (!eVotingContract || !address) return;
    if (!name || !cnic || !phone || !age || !partyName) {
      showNotification("Please fill all required fields.", "error");
      return;
    }
    if (Number(age) < 18) {
      showNotification("You must be 18 or older to run as a candidate.", "error");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      showNotification("Enter a valid phone number.", "error");
      return;
    }

    setIsProcessing(true);
    try {
      const cnicHash = ethers.keccak256(ethers.toUtf8Bytes(cnic.trim()));
      showNotification("Submitting application to blockchain...", "pending");
      const tx = await eVotingContract.requestCandidacy(name, cnicHash, phone, Number(age), partyName, imageURL || "");
      showNotification("Transaction submitted, waiting for confirmation...", "info");
      await tx.wait();
      showNotification("✅ Candidacy application submitted! Awaiting admin approval.", "success");
      await loadStatus();
    } catch (err: any) {
      if (err.code === "ACTION_REJECTED") {
        showNotification("Transaction rejected.", "error");
      } else {
        showNotification(err.reason || err.message || "Transaction failed.", "error");
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // ─── Not connected ──────────────────────────────────────────────────────────
  if (!address) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "70vh", padding: "24px" }}>
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
          style={{
            background: "white", border: "1px solid #c8e6d4", borderRadius: "24px",
            padding: "56px 48px", textAlign: "center", maxWidth: "420px",
            boxShadow: "0 8px 40px rgba(1,100,50,0.1)",
          }}
        >
          <div style={{
            width: "80px", height: "80px", borderRadius: "20px",
            background: "linear-gradient(135deg, #C9A84C, #F0D080)",
            display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px",
          }}>
            <Award style={{ width: "40px", height: "40px", color: "white" }} />
          </div>
          <h2 style={{ fontSize: "24px", fontWeight: 800, color: "#013220", marginBottom: "12px" }}>Candidate Portal</h2>
          <p style={{ color: "#4a6957", marginBottom: "32px", lineHeight: 1.6 }}>
            Connect your MetaMask wallet to register as a candidate.
          </p>
          <motion.button onClick={connectWallet} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }}
            style={{
              display: "flex", alignItems: "center", gap: "8px",
              background: "linear-gradient(135deg, #C9A84C, #F0D080)",
              color: "#013220", border: "none", padding: "12px 28px",
              borderRadius: "10px", fontWeight: 800, cursor: "pointer",
              width: "100%", justifyContent: "center",
            }}
          >
            <Wallet style={{ width: "16px", height: "16px" }} /> Connect MetaMask
          </motion.button>
        </motion.div>
      </div>
    );
  }

  // ─── Blocked: admin ─────────────────────────────────────────────────────────
  if (isOwner) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "70vh" }}>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          style={{
            background: "white", border: "1px solid #fca5a5", borderRadius: "20px",
            padding: "48px", textAlign: "center", maxWidth: "400px",
          }}
        >
          <AlertTriangle style={{ width: "48px", height: "48px", color: "#ef4444", margin: "0 auto 16px" }} />
          <h2 style={{ fontWeight: 800, color: "#dc2626", marginBottom: "8px" }}>Not Allowed</h2>
          <p style={{ color: "#4a6957" }}>The admin cannot register as a candidate.</p>
        </motion.div>
      </div>
    );
  }

  // ─── Blocked: already a voter ───────────────────────────────────────────────
  if (isVoter) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "70vh" }}>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          style={{
            background: "white", border: "1px solid #fde68a", borderRadius: "20px",
            padding: "48px", textAlign: "center", maxWidth: "420px",
          }}
        >
          <AlertTriangle style={{ width: "48px", height: "48px", color: "#f59e0b", margin: "0 auto 16px" }} />
          <h2 style={{ fontWeight: 800, color: "#b45309", marginBottom: "8px" }}>Already a Voter</h2>
          <p style={{ color: "#4a6957" }}>This wallet is already registered as a voter. Voters cannot apply as candidates. Please use a different wallet.</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div style={{ background: "#f0faf4", minHeight: "calc(100vh - 64px)", padding: "32px 24px" }}>
      <div style={{ maxWidth: "800px", margin: "0 auto" }}>

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          style={{ marginBottom: "32px" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "8px" }}>
            <div style={{
              width: "48px", height: "48px", borderRadius: "12px",
              background: "linear-gradient(135deg, #C9A84C, #F0D080)",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <Award style={{ width: "26px", height: "26px", color: "white" }} />
            </div>
            <div>
              <h1 style={{ fontSize: "28px", fontWeight: 900, color: "#013220", margin: 0 }}>Candidate Registration</h1>
              <p style={{ color: "#4a6957", margin: 0, fontSize: "14px" }}>Apply to stand in the Pakistan Blockchain Election</p>
            </div>
          </div>
        </motion.div>

        {/* Application Status Banner */}
        <AnimatePresence>
          {appStatus === "pending" && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              style={{
                background: "#fff8e6", border: "1px solid #fde68a", borderRadius: "14px",
                padding: "20px 24px", marginBottom: "24px",
                display: "flex", alignItems: "flex-start", gap: "14px",
              }}
            >
              <Clock style={{ width: "24px", height: "24px", color: "#b45309", flexShrink: 0, marginTop: "2px" }} />
              <div>
                <h3 style={{ fontWeight: 800, color: "#92400e", margin: "0 0 4px" }}>Application Under Review</h3>
                <p style={{ color: "#b45309", margin: 0, fontSize: "14px" }}>
                  Your candidacy application has been submitted and is awaiting admin approval.
                  You will be listed as a candidate once approved.
                </p>
              </div>
            </motion.div>
          )}

          {appStatus === "approved" && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              style={{
                background: "linear-gradient(135deg, #e6f7ed, #f0faf4)",
                border: "1px solid #c8e6d4", borderRadius: "14px",
                padding: "20px 24px", marginBottom: "24px",
                display: "flex", alignItems: "flex-start", gap: "14px",
              }}
            >
              <CheckCircle style={{ width: "24px", height: "24px", color: "#016630", flexShrink: 0, marginTop: "2px" }} />
              <div>
                <h3 style={{ fontWeight: 800, color: "#013220", margin: "0 0 4px" }}>✅ Application Approved!</h3>
                <p style={{ color: "#016630", margin: 0, fontSize: "14px" }}>
                  Congratulations! Your candidacy has been approved. You are now listed as a candidate.
                  You cannot vote in the election as a candidate.
                </p>
              </div>
            </motion.div>
          )}

          {appStatus === "rejected" && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              style={{
                background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: "14px",
                padding: "20px 24px", marginBottom: "24px",
                display: "flex", alignItems: "flex-start", gap: "14px",
              }}
            >
              <AlertTriangle style={{ width: "24px", height: "24px", color: "#dc2626", flexShrink: 0, marginTop: "2px" }} />
              <div>
                <h3 style={{ fontWeight: 800, color: "#dc2626", margin: "0 0 4px" }}>Application Rejected</h3>
                <p style={{ color: "#b91c1c", margin: 0, fontSize: "14px" }}>
                  Your candidacy application was rejected by the election commission. Contact admin for details.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Registration Form — only show if no existing application */}
        {!appStatus ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            style={{
              background: "white", border: "1px solid #c8e6d4", borderRadius: "16px",
              padding: "32px", boxShadow: "0 2px 12px rgba(1,100,50,0.06)",
            }}
          >
            <h2 style={{ fontSize: "18px", fontWeight: 800, color: "#013220", marginBottom: "24px", display: "flex", alignItems: "center", gap: "8px" }}>
              <FileText style={{ width: "20px", height: "20px", color: "#016630" }} />
              Candidacy Application Form
            </h2>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "18px", marginBottom: "18px" }}>
              <GovInput icon={User} label="Full Name" placeholder="Your legal full name" value={name} onChange={setName} required />
              <GovInput icon={Calendar} label="Age" placeholder="Must be 18+" value={age} onChange={setAge} type="number" required />
              <GovInput icon={FileText} label="CNIC Number" placeholder="e.g. 12345-1234567-1" value={cnic} onChange={setCnic} required />
              <GovInput icon={Phone} label="Phone Number" placeholder="e.g. 0300-1234567" value={phone} onChange={setPhone} required />
              <GovInput icon={Flag} label="Party Name / Symbol" placeholder="e.g. Pakistan Tehreek-e-Insaf or PTI" value={partyName} onChange={setPartyName} required />
              <GovInput icon={Wallet} label="Wallet Address" placeholder="Auto-filled from MetaMask" value={address || ""} onChange={() => {}} disabled />
            </div>

            {/* Image URL / optional upload */}
            <div style={{ marginBottom: "24px" }}>
              <label style={{ fontSize: "12px", fontWeight: 700, color: "#4a6957", textTransform: "uppercase", letterSpacing: "0.5px", display: "block", marginBottom: "6px" }}>
                Candidate Image <span style={{ color: "#888", fontWeight: 400, textTransform: "none" }}>(Optional)</span>
              </label>
              <div style={{ display: "flex", gap: "12px", alignItems: "flex-start", flexWrap: "wrap" }}>
                <div style={{ position: "relative", flex: 1, minWidth: "220px" }}>
                  <input
                    type="text"
                    placeholder="Paste image URL (optional)"
                    value={imageURL.startsWith("data:") ? "" : imageURL}
                    onChange={e => setImageURL(e.target.value)}
                    style={{
                      width: "100%", padding: "11px 14px",
                      border: "1.5px solid #c8e6d4", borderRadius: "10px",
                      fontSize: "14px", color: "#013220", background: "white",
                      outline: "none", boxSizing: "border-box",
                    }}
                  />
                </div>
                <label style={{
                  display: "inline-flex", alignItems: "center", gap: "8px",
                  background: "#f0faf4", border: "1.5px solid #c8e6d4",
                  borderRadius: "10px", padding: "10px 14px", cursor: "pointer",
                  fontWeight: 700, fontSize: "13px", color: "#016630",
                }}>
                  <ImagePlus style={{ width: "16px", height: "16px" }} />
                  Upload image
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 200 * 1024) {
                        showNotification("Image must be under 200KB for on-chain storage. Compress it or use a URL instead.", "error");
                        e.target.value = "";
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () => setImageURL(String(reader.result || ""));
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                {imageURL && (
                  <img src={imageURL} alt="Preview" onError={e => (e.currentTarget.style.display = "none")}
                    style={{
                      width: "60px", height: "60px", borderRadius: "10px",
                      objectFit: "cover", border: "2px solid #c8e6d4",
                    }}
                  />
                )}
              </div>
              <p style={{ fontSize: "12px", color: "#4a6957", marginTop: "6px" }}>
                Optional. You can skip this, paste a public URL, or upload a small image (under 200KB).
              </p>
            </div>

            {/* Restrictions notice */}
            <div style={{
              background: "#f0faf4", border: "1px solid #c8e6d4",
              borderRadius: "10px", padding: "16px 20px", marginBottom: "24px",
            }}>
              <h4 style={{ fontSize: "13px", fontWeight: 700, color: "#013220", marginBottom: "8px" }}>📋 Important Restrictions:</h4>
              <ul style={{ margin: 0, paddingLeft: "20px", color: "#4a6957", fontSize: "13px", lineHeight: 1.8 }}>
                <li>Candidates <strong>cannot vote</strong> in the election</li>
                <li>Registered voters cannot apply as candidates</li>
                <li>Admin cannot be a candidate</li>
                <li>Each wallet & CNIC can only be used once</li>
                <li>Your CNIC is hashed (keccak256) before submission</li>
                <li>Application subject to admin approval before appearing on ballot</li>
              </ul>
            </div>

            <motion.button
              onClick={handleSubmit}
              disabled={isProcessing || !name || !cnic || !phone || !age || !partyName || Number(age) < 18}
              whileHover={!isProcessing ? { scale: 1.02, y: -1 } : {}}
              whileTap={!isProcessing ? { scale: 0.98 } : {}}
              style={{
                width: "100%",
                background: "linear-gradient(135deg, #C9A84C, #F0D080)",
                color: "#013220", border: "none",
                padding: "14px 28px", borderRadius: "12px",
                fontWeight: 800, fontSize: "15px", cursor: isProcessing ? "not-allowed" : "pointer",
                opacity: isProcessing ? 0.6 : 1,
                display: "flex", alignItems: "center", justifyContent: "center", gap: "10px",
                boxShadow: "0 4px 20px rgba(201,168,76,0.4)",
              }}
            >
              <Award style={{ width: "18px", height: "18px" }} />
              {isProcessing ? "Submitting to Blockchain..." : "Submit Candidacy Application"}
            </motion.button>
          </motion.div>
        ) : (
          /* Show existing application details */
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            style={{
              background: "white", border: "1px solid #c8e6d4", borderRadius: "16px",
              padding: "32px", boxShadow: "0 2px 12px rgba(1,100,50,0.06)",
            }}
          >
            <h2 style={{ fontSize: "18px", fontWeight: 800, color: "#013220", marginBottom: "20px" }}>Your Application Details</h2>
            {existingApp && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
                {[
                  { label: "Name", value: existingApp.name },
                  { label: "Age", value: existingApp.age?.toString() },
                  { label: "Phone", value: existingApp.phone },
                  { label: "Party", value: existingApp.partyName },
                  { label: "Wallet", value: `${address?.slice(0,8)}...${address?.slice(-6)}` },
                  { label: "Status", value: ["⏳ Pending", "✅ Approved", "❌ Rejected"][appStatus === "pending" ? 0 : appStatus === "approved" ? 1 : 2] },
                ].map(f => (
                  <div key={f.label} style={{ background: "#f0faf4", border: "1px solid #c8e6d4", borderRadius: "10px", padding: "14px 16px" }}>
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#4a6957", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "4px" }}>{f.label}</div>
                    <div style={{ fontWeight: 700, color: "#013220", fontSize: "15px" }}>{f.value}</div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* How it works section */}
        {!appStatus && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
            style={{ marginTop: "24px" }}
          >
            <h3 style={{ fontSize: "16px", fontWeight: 800, color: "#013220", marginBottom: "16px" }}>How Candidate Registration Works</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
              {[
                { step: "1", title: "Submit Application", desc: "Fill the form and submit on-chain. Your CNIC is hashed for privacy.", icon: FileText },
                { step: "2", title: "Admin Review", desc: "Election commission reviews your application and approves or rejects.", icon: UserCheck },
                { step: "3", title: "On Ballot", desc: "Once approved, you appear on the ballot. Voters can then vote for you.", icon: Award },
              ].map(s => (
                <div key={s.step} style={{
                  background: "white", border: "1px solid #c8e6d4",
                  borderRadius: "12px", padding: "20px",
                  display: "flex", flexDirection: "column", gap: "8px",
                }}>
                  <div style={{
                    width: "32px", height: "32px", borderRadius: "50%",
                    background: "linear-gradient(135deg, #C9A84C, #F0D080)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontWeight: 900, fontSize: "14px", color: "#013220",
                  }}>{s.step}</div>
                  <s.icon style={{ width: "20px", height: "20px", color: "#016630" }} />
                  <h4 style={{ fontWeight: 800, color: "#013220", margin: 0, fontSize: "14px" }}>{s.title}</h4>
                  <p style={{ color: "#4a6957", margin: 0, fontSize: "13px", lineHeight: 1.5 }}>{s.desc}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
