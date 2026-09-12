import type { Metadata } from "next";
import "./globals.css";
import { WalletProvider } from "@/context/WalletContext";
import { NotificationProvider } from "@/context/NotificationContext";
import Navbar from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Pakistan E-Voting System | Secure Blockchain Elections",
  description: "Official Blockchain-based Electronic Voting System — Secure, Transparent & Tamper-Proof",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body style={{ fontFamily: "'Inter', sans-serif", background: "#f0faf4" }}>
        <NotificationProvider>
          <WalletProvider>
            <Navbar />
            <main className="min-h-screen pt-16">
              {children}
            </main>
          </WalletProvider>
        </NotificationProvider>
      </body>
    </html>
  );
}
