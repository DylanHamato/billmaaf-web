"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

interface PortalGateProps {
  portalName: string;
  children: React.ReactNode;
}

export default function PortalGate({ portalName, children }: PortalGateProps) {
  const [status, setStatus] = useState<"checking" | "locked" | "unlocked">("checking");
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const res = await fetch("/api/portal-auth", { cache: "no-store" });
        const data = await res.json();
        if (active) {
          setStatus(data?.unlocked ? "unlocked" : "locked");
        }
      } catch {
        if (active) {
          setStatus("locked");
        }
      }
    }

    checkSession();
    return () => {
      active = false;
    };
  }, []);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/portal-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pin.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Incorrect PIN.");
        return;
      }

      setPin("");
      setStatus("unlocked");
    } catch {
      setError("Could not verify PIN. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLock = async () => {
    try {
      await fetch("/api/portal-auth", { method: "DELETE" });
    } finally {
      setPin("");
      setError(null);
      setStatus("locked");
    }
  };

  if (status === "checking") {
    return (
      <div className="min-h-screen bg-[#09090E] text-white flex items-center justify-center p-6">
        <div className="text-sm text-gray-400">Verifying portal access...</div>
      </div>
    );
  }

  if (status === "locked") {
    return (
      <div className="min-h-screen bg-[#09090E] text-white flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-[#13131C] border border-white/10 p-6 shadow-2xl">
          <Link
            href="/"
            className="text-xs text-gray-400 hover:text-white transition-colors"
          >
            ← Back to BillMaaf
          </Link>

          <div className="mt-4">
            <span className="inline-flex items-center rounded-full bg-[#D9468F]/15 border border-[#D9468F]/30 px-2.5 py-1 text-[11px] font-medium text-[#F472B6]">
              Restricted Access
            </span>
            <h1 className="mt-3 text-xl font-bold text-white">{portalName}</h1>
            <p className="mt-1 text-xs text-gray-400">
              Enter your operator access PIN to manage payouts and sponsorships.
            </p>
          </div>

          <form onSubmit={handleUnlock} className="mt-5 space-y-3">
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter Access PIN"
              className="w-full rounded-xl bg-[#0B0B10] border border-white/15 px-4 py-3 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-[#D9468F]"
            />

            {error && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3 py-2 text-xs text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !pin.trim()}
              className="w-full rounded-xl bg-gradient-to-r from-[#D9468F] to-[#F59E0B] py-2.5 px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
            >
              {submitting ? "Verifying..." : "Unlock Portal"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <>
      {children}
      <button
        type="button"
        onClick={handleLock}
        className="fixed bottom-4 right-4 z-50 rounded-full bg-[#13131C]/90 border border-white/15 px-3.5 py-2 text-xs font-medium text-gray-300 hover:text-white hover:border-[#D9468F]/60 shadow-lg backdrop-blur cursor-pointer"
      >
        Lock Portal
      </button>
    </>
  );
}