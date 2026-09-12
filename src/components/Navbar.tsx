"use client";

import Link from "next/link";
import { useWallet } from "@/context/WalletContext";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  Wallet, LogOut, LayoutDashboard, Settings,
  BarChart2, Shield, Award, Vote
} from "lucide-react";
import { motion } from "framer-motion";

export default function Navbar() {
  const { address, isOwner, connectWallet, disconnectWallet } = useWallet();
  const pathname = usePathname();
  const router = useRouter();

  const shortenAddress = (addr: string) =>
    `${addr.slice(0, 6)}...${addr.slice(-4)}`;

  // Navigation links available for all users
  const navLinks = [
    { href: "/voting-pool", icon: Vote,            label: "Voting Pool" },
    ...(!isOwner ? [
      { href: "/dashboard",   icon: LayoutDashboard, label: "Voter Portal" },
      { href: "/candidate",   icon: Award,           label: "Candidate Portal" },
    ] : []),
    { href: "/results",     icon: BarChart2,        label: "Live Results" },
  ];

  return (
    <nav
      style={{
        position: "fixed",
        top: 0, left: 0, right: 0,
        height: "64px",
        background: "linear-gradient(135deg, #013220 0%, #016630 60%, #00A651 100%)",
        boxShadow: "0 2px 20px rgba(1,50,32,0.35)",
        zIndex: 50,
        display: "flex",
        alignItems: "center",
      }}
    >
      <div style={{
        maxWidth: "1280px",
        margin: "0 auto",
        padding: "0 24px",
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}>
        {/* Logo */}
        <Link href="/" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{
            width: "36px", height: "36px",
            background: "rgba(255,255,255,0.15)",
            borderRadius: "10px",
            display: "flex", alignItems: "center", justifyContent: "center",
            border: "1px solid rgba(255,255,255,0.25)",
          }}>
            <Shield style={{ width: "20px", height: "20px", color: "#F0D080" }} />
          </div>
          <div>
            <div style={{ color: "white", fontWeight: 800, fontSize: "15px", lineHeight: 1.1, letterSpacing: "-0.3px" }}>
              Pakistan E-Voting
            </div>
            <div style={{ color: "rgba(255,255,255,0.6)", fontSize: "10px", letterSpacing: "1px", textTransform: "uppercase" }}>
              Blockchain System
            </div>
          </div>
        </Link>

        {/* Nav Links */}
        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          {navLinks.map(({ href, icon: Icon, label }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "7px 14px",
                  borderRadius: "8px",
                  textDecoration: "none",
                  fontSize: "13px",
                  fontWeight: 600,
                  color: active ? "#013220" : "rgba(255,255,255,0.85)",
                  background: active ? "rgba(255,255,255,0.95)" : "transparent",
                  transition: "all 0.2s",
                }}
              >
                <Icon style={{ width: "15px", height: "15px" }} />
                {label}
              </Link>
            );
          })}
          {isOwner && (
            <Link
              href="/admin"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 14px",
                borderRadius: "8px",
                textDecoration: "none",
                fontSize: "13px",
                fontWeight: 600,
                color: pathname === "/admin" ? "#013220" : "#F0D080",
                background: pathname === "/admin" ? "rgba(255,255,255,0.95)" : "rgba(201,168,76,0.15)",
                border: "1px solid rgba(201,168,76,0.3)",
                transition: "all 0.2s",
              }}
            >
              <Settings style={{ width: "15px", height: "15px" }} />
              Admin Portal
            </Link>
          )}
        </div>

        {/* Wallet */}
        <div>
          {address ? (
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                background: "rgba(255,255,255,0.12)",
                border: "1px solid rgba(255,255,255,0.25)",
                padding: "6px 14px",
                borderRadius: "20px",
              }}>
                <span style={{
                  width: "8px", height: "8px",
                  borderRadius: "50%",
                  background: "#00ff88",
                  boxShadow: "0 0 6px #00ff88",
                  display: "inline-block",
                }} />
                <span style={{ color: "white", fontSize: "13px", fontWeight: 600, fontFamily: "monospace" }}>
                  {shortenAddress(address)}
                </span>
              </div>
              <button
                onClick={disconnectWallet}
                title="Disconnect"
                style={{
                  background: "rgba(255,255,255,0.1)",
                  border: "1px solid rgba(255,255,255,0.2)",
                  borderRadius: "8px",
                  padding: "7px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  color: "rgba(255,255,255,0.75)",
                  transition: "all 0.2s",
                }}
              >
                <LogOut style={{ width: "16px", height: "16px" }} />
              </button>
            </div>
          ) : (
            <motion.button
              onClick={connectWallet}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                background: "white",
                color: "#016630",
                border: "none",
                borderRadius: "10px",
                padding: "9px 20px",
                fontWeight: 700,
                fontSize: "14px",
                cursor: "pointer",
                boxShadow: "0 4px 14px rgba(0,0,0,0.15)",
              }}
            >
              <Wallet style={{ width: "16px", height: "16px" }} />
              Connect Wallet
            </motion.button>
          )}
        </div>
      </div>
    </nav>
  );
}
