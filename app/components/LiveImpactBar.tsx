"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface ImpactStats {
  totalDisbursed: number;
  billsCleared: number;
  activeEscrow: number;
  billsWaiting: number;
}

export default function LiveImpactBar() {
  const [stats, setStats] = useState<ImpactStats>({
    totalDisbursed: 0,
    billsCleared: 0,
    activeEscrow: 0,
    billsWaiting: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function fetchStats() {
      const supabase = createClient();

      try {
        const [billsRes, campaignsRes] = await Promise.all([
          supabase.from("bills").select("amount, status"),
          supabase
            .from("brand_campaigns")
            .select("budget, status")
            .eq("status", "active"),
        ]);

        if (!active) return;

        const bills = billsRes.data || [];
        const campaigns = campaignsRes.data || [];

        const clearedBills = bills.filter((b) => b.status === "Cleared");
        const waitingBills = bills.filter((b) => b.status === "Live in Deck");

        const totalDisbursed = clearedBills.reduce(
          (sum, b) => sum + Number(b.amount || 0),
          0
        );
        const activeEscrow = campaigns.reduce(
          (sum, c) => sum + Number(c.budget || 0),
          0
        );

        setStats({
          totalDisbursed,
          billsCleared: clearedBills.length,
          activeEscrow,
          billsWaiting: waitingBills.length,
        });
      } catch {
        // Keep zero fallback on transient network issues
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchStats();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="max-w-6xl mx-auto px-6 pb-10">
      <div className="flex items-center justify-center gap-2 mb-4">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-[11px] font-semibold tracking-wide uppercase">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Live Platform Impact
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#14141C] border border-white/10 rounded-2xl p-4 text-center">
          <div className="text-xs text-gray-400">Total Relief Disbursed</div>
          <div className="text-2xl font-extrabold text-emerald-400 mt-1">
            {loading ? "—" : `₹${stats.totalDisbursed.toLocaleString("en-IN")}`}
          </div>
        </div>

        <div className="bg-[#14141C] border border-white/10 rounded-2xl p-4 text-center">
          <div className="text-xs text-gray-400">Bills Cleared</div>
          <div className="text-2xl font-extrabold text-amber-300 mt-1">
            {loading ? "—" : stats.billsCleared.toLocaleString("en-IN")}
          </div>
        </div>

        <div className="bg-[#14141C] border border-white/10 rounded-2xl p-4 text-center">
          <div className="text-xs text-gray-400">Active Escrow Pool</div>
          <div className="text-2xl font-extrabold text-white mt-1">
            {loading ? "—" : `₹${stats.activeEscrow.toLocaleString("en-IN")}`}
          </div>
        </div>

        <div className="bg-[#14141C] border border-white/10 rounded-2xl p-4 text-center">
          <div className="text-xs text-gray-400">Live Bills Waiting</div>
          <div className="text-2xl font-extrabold text-pink-300 mt-1">
            {loading ? "—" : stats.billsWaiting.toLocaleString("en-IN")}
          </div>
        </div>
      </div>
    </section>
  );
}