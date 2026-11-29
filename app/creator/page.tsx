"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

interface DeckBill {
  id: string;
  phone?: string;
  category: string;
  provider: string;
  consumerId: string;
  amount: number;
  customerName?: string;
  story?: string;
  hasVoiceNote?: boolean;
  voiceDuration?: number;
  voiceNoteUrl?: string | null;
  status: "Cleared" | "Live in Deck" | "Pending Verification";
  sponsorName?: string;
  sponsorType?: "Brand" | "Creator";
  utr?: string;
  clearedAt?: string;
  submittedAt: string;
  isLiveUserBill?: boolean;
}

interface PayoutRecord {
  id: string;
  campaign_id: string;
  beneficiary: string;
  utility: string;
  provider: string;
  city: string;
  amount: number;
  time_label: string;
  utr: string;
}

interface BrandCampaign {
  id: string;
  brandName: string;
  budget: number;
  city: string;
  selectedUtilities: string[];
  createdAt: string;
  status: "pending" | "active";
  escrowRef?: string;
  paymentMethod?: string;
  payouts: PayoutRecord[];
}

const FALLBACK_DEMO_BILLS: DeckBill[] = [
  {
    id: "DEMO-901",
    category: "Electricity",
    provider: "MSEDCL (Mahavitaran)",
    consumerId: "******4821",
    amount: 1380,
    customerName: "Suresh K.",
    story: "Had medical expenses this month and fell behind on our home electricity bill.",
    status: "Live in Deck",
    submittedAt: "Today",
  },
  {
    id: "DEMO-902",
    category: "Gas",
    provider: "MNGL (Maharashtra Natural Gas)",
    consumerId: "******7104",
    amount: 920,
    customerName: "Meena P.",
    story: "Running a small tiffin service from home; clearing this gas bill would be a huge relief.",
    status: "Live in Deck",
    submittedAt: "Today",
  },
  {
    id: "DEMO-903",
    category: "Internet",
    provider: "JioFiber / JioAirFiber",
    consumerId: "******3390",
    amount: 706,
    customerName: "Rohan D.",
    story: "Preparing for competitive exams online and need to keep our broadband active.",
    status: "Live in Deck",
    submittedAt: "Yesterday",
  },
];

export default function CreatorPortalPage() {
  const [creatorHandle, setCreatorHandle] = useState("@AaravLive");
  const [deck, setDeck] = useState<DeckBill[]>([]);
  const [activeBrands, setActiveBrands] = useState<BrandCampaign[]>([]);
  const [fundingSource, setFundingSource] = useState<string>("CREATOR_SELF");
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Session Stats
  const [clearedCount, setClearedCount] = useState(0);
  const [clearedTotal, setClearedTotal] = useState(0);
  const [lastClearedToast, setLastClearedToast] = useState<{
    name: string;
    amount: number;
    utr: string;
    sponsor: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const supabase = createClient();

    try {
      // 1. Fetch live submitted bills from Supabase
      const { data: billRows, error: billsError } = await supabase
        .from("bills")
        .select("*")
        .eq("status", "Live in Deck")
        .order("created_at", { ascending: false });

      if (billsError) {
        throw new Error(billsError.message);
      }

      const liveUserBills: DeckBill[] = (billRows || []).map((row) => ({
        id: row.id,
        phone: row.phone,
        category: row.category,
        provider: row.provider,
        consumerId: row.consumer_id,
        amount: row.amount,
        customerName: row.customer_name || "Verified User",
        story: row.story || "",
        hasVoiceNote: Boolean(row.has_voice_note),
        voiceDuration: row.voice_duration || 0,
        voiceNoteUrl: row.voice_note_url || null,
        status: row.status,
        sponsorName: row.sponsor_name || undefined,
        sponsorType: row.sponsor_type || undefined,
        utr: row.utr || undefined,
        clearedAt: row.cleared_at || undefined,
        submittedAt: row.submitted_at,
        isLiveUserBill: true,
      }));

      setDeck([...liveUserBills, ...FALLBACK_DEMO_BILLS]);

      // 2. Fetch active brand campaigns & their payouts from Supabase
      const { data: campaignRows } = await supabase
        .from("brand_campaigns")
        .select("*")
        .eq("status", "active")
        .order("created_at", { ascending: false });

      const { data: payoutRows } = await supabase
        .from("brand_payouts")
        .select("*");

      const mappedBrands: BrandCampaign[] = (campaignRows || []).map((c) => ({
        id: c.id,
        brandName: c.brand_name,
        budget: c.budget,
        city: c.city,
        selectedUtilities: Array.isArray(c.selected_utilities)
          ? c.selected_utilities
          : [],
        createdAt: c.created_at_label,
        status: c.status,
        escrowRef: c.escrow_ref || undefined,
        paymentMethod: c.payment_method || undefined,
        payouts: (payoutRows || []).filter((p) => p.campaign_id === c.id),
      }));

      setActiveBrands(mappedBrands);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load queue from Supabase."
      );
      setDeck(FALLBACK_DEMO_BILLS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentBill = deck[0] || null;

  const handleSkip = () => {
    if (!currentBill || clearing) return;
    setDeck((prev) => prev.slice(1));
  };

  const handleSponsorAndClear = async () => {
    if (!currentBill || clearing) return;
    setClearing(true);
    setErrorMsg(null);

    const supabase = createClient();
    const utr = `BBPS${Math.floor(10000000 + Math.random() * 90000000)}`;
    const nowText = new Date().toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    });

    let sponsorName = `${creatorHandle} (Creator Live)`;
    let sponsorType: "Brand" | "Creator" = "Creator";

    try {
      // 1. If funded via an active Brand Escrow pool, log payout in Supabase
      if (fundingSource !== "CREATOR_SELF") {
        const chosenBrand = activeBrands.find((b) => b.id === fundingSource);
        if (chosenBrand) {
          const spent = chosenBrand.payouts.reduce((sum, p) => sum + p.amount, 0);
          const remaining = chosenBrand.budget - spent;

          if (remaining >= currentBill.amount) {
            sponsorName = `${chosenBrand.brandName} × ${creatorHandle}`;
            sponsorType = "Brand";

            const newPayout: PayoutRecord = {
              id: `BM-${Date.now()}`,
              campaign_id: chosenBrand.id,
              beneficiary: currentBill.customerName || "Verified User",
              utility: currentBill.category,
              provider: currentBill.provider,
              city: chosenBrand.city,
              amount: currentBill.amount,
              time_label: "Just now (Creator Swipe)",
              utr,
            };

            const { error: payoutError } = await supabase
              .from("brand_payouts")
              .insert(newPayout);

            if (payoutError) {
              throw new Error(`Brand payout failed: ${payoutError.message}`);
            }

            setActiveBrands((prev) =>
              prev.map((b) =>
                b.id === chosenBrand.id
                  ? { ...b, payouts: [newPayout, ...b.payouts] }
                  : b
              )
            );
          }
        }
      }

      // 2. If this is a real submitted bill, mark it Cleared in Supabase
      if (currentBill.isLiveUserBill) {
        const { error: updateError } = await supabase
          .from("bills")
          .update({
            status: "Cleared",
            sponsor_name: sponsorName,
            sponsor_type: sponsorType,
            utr,
            cleared_at: `Today, ${nowText}`,
          })
          .eq("id", currentBill.id);

        if (updateError) {
          throw new Error(`Failed to clear bill: ${updateError.message}`);
        }
      }

      setClearedCount((c) => c + 1);
      setClearedTotal((t) => t + currentBill.amount);
      setLastClearedToast({
        name: currentBill.customerName || currentBill.provider,
        amount: currentBill.amount,
        utr,
        sponsor: sponsorName,
      });

      setDeck((prev) => prev.slice(1));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Something went wrong clearing the bill."
      );
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0D12] text-white font-sans px-6 py-10">
      <div className="max-w-2xl mx-auto">
        {/* Top Navigation */}
        <div className="flex items-center justify-between mb-6">
          <Link href="/" className="text-sm text-gray-400 hover:text-white transition">
            ← Back to BillMaaf
          </Link>
          <span className="px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300 text-xs font-semibold">
            ● LIVE CLOUD DECK
          </span>
        </div>

        <h1 className="text-3xl font-extrabold mb-1">
          <span className="bg-gradient-to-r from-amber-200 via-orange-300 to-pink-300 bg-clip-text text-transparent">
            Creator Relief Deck
          </span>
        </h1>
        <p className="text-gray-400 text-sm mb-6">
          Swipe right to clear verified utility bills live via Bharat Connect.
        </p>

        {/* Creator Handle & Funding Source Bar */}
        <div className="bg-[#14141C] border border-white/10 rounded-2xl p-4 mb-6 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-gray-400 uppercase font-semibold mb-1">
              Creator Handle
            </label>
            <input
              type="text"
              value={creatorHandle}
              onChange={(e) => setCreatorHandle(e.target.value)}
              className="w-full bg-[#0D0D12] border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-500"
            />
          </div>
          <div>
            <label className="block text-[11px] text-gray-400 uppercase font-semibold mb-1">
              Funding Source
            </label>
            <select
              value={fundingSource}
              onChange={(e) => setFundingSource(e.target.value)}
              className="w-full bg-[#0D0D12] border border-gray-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-500"
            >
              <option value="CREATOR_SELF">Creator Self-Funded Wallet</option>
              {activeBrands.map((brand) => {
                const spent = brand.payouts.reduce((s, p) => s + p.amount, 0);
                const rem = Math.max(0, brand.budget - spent);
                return (
                  <option key={brand.id} value={brand.id}>
                    Brand Escrow: {brand.brandName} (₹{rem.toLocaleString("en-IN")} left)
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Live Session Stats */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="bg-[#14141C] border border-white/10 rounded-2xl p-3.5 text-center">
            <div className="text-[11px] text-gray-400">Queue Remaining</div>
            <div className="text-xl font-extrabold text-white mt-0.5">
              {loading ? "..." : deck.length}
            </div>
          </div>
          <div className="bg-[#14141C] border border-white/10 rounded-2xl p-3.5 text-center">
            <div className="text-[11px] text-gray-400">Bills Cleared</div>
            <div className="text-xl font-extrabold text-amber-300 mt-0.5">{clearedCount}</div>
          </div>
          <div className="bg-[#14141C] border border-white/10 rounded-2xl p-3.5 text-center">
            <div className="text-[11px] text-gray-400">Session Relief</div>
            <div className="text-xl font-extrabold text-emerald-400 mt-0.5">
              ₹{clearedTotal.toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        {/* Error Banner */}
        {errorMsg && (
          <div className="mb-6 bg-red-500/10 border border-red-500/30 rounded-2xl p-4 text-xs text-red-300">
            ⚠️ {errorMsg}
          </div>
        )}

        {/* Instant Cleared Confirmation Banner */}
        {lastClearedToast && (
          <div className="mb-6 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs">
            <div>
              <div className="font-bold text-emerald-300">
                ✓ Cleared ₹{lastClearedToast.amount.toLocaleString("en-IN")} for {lastClearedToast.name}!
              </div>
              <div className="text-gray-300 mt-0.5">
                Sponsor: <strong>{lastClearedToast.sponsor}</strong> • UTR:{" "}
                <span className="font-mono text-amber-300">{lastClearedToast.utr}</span>
              </div>
            </div>
            <Link
              href="/my-bills"
              className="shrink-0 px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-200 font-semibold hover:bg-emerald-500/30 transition"
            >
              View in My Bills →
            </Link>
          </div>
        )}

        {/* Active Swipe Card */}
        {loading ? (
          <div className="bg-[#14141C] border border-white/10 rounded-3xl p-12 text-center text-sm text-gray-400">
            Loading live bills from Supabase...
          </div>
        ) : currentBill ? (
          <div className="bg-[#14141C] border border-purple-500/30 rounded-3xl p-7 shadow-2xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 text-xs font-bold">
                  {currentBill.category}
                </span>
                {currentBill.isLiveUserBill ? (
                  <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold">
                    ★ LIVE CLOUD BILL
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-white/5 text-gray-400 text-[11px] font-semibold">
                    Verified Queue
                  </span>
                )}
              </div>
              <span className="text-xs text-gray-500">{currentBill.submittedAt}</span>
            </div>

            <div>
              <div className="text-xs text-gray-400">Verified Utility Bill Amount</div>
              <div className="text-4xl font-extrabold text-white mt-1">
                ₹{currentBill.amount.toLocaleString("en-IN")}
              </div>
              <div className="text-sm font-semibold text-amber-200 mt-2">
                {currentBill.provider}
              </div>
              <div className="text-xs text-gray-400 mt-0.5">
                Beneficiary:{" "}
                <strong className="text-gray-200">
                  {currentBill.customerName || "Verified User"}
                </strong>{" "}
                • Consumer ID: {currentBill.consumerId}
              </div>
            </div>

            {/* Personal Story + Playable Cloud Voice Note Box */}
            <div className="bg-[#0D0D12] border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">
                  User Story
                </span>
                {currentBill.hasVoiceNote && (
                  <span className="px-2.5 py-0.5 rounded-full bg-pink-500/15 text-pink-300 text-[11px] font-semibold">
                    🎙️ Voice Note ({currentBill.voiceDuration || 0}s)
                  </span>
                )}
              </div>

              <p className="text-sm text-gray-200 leading-relaxed italic">
                &ldquo;{currentBill.story || "Verified utility relief request."}&rdquo;
              </p>

              {/* Playable Audio Bar from Supabase Storage */}
              {currentBill.voiceNoteUrl && (
                <div className="pt-1">
                  <audio
                    key={currentBill.id}
                    controls
                    src={currentBill.voiceNoteUrl}
                    className="w-full h-9"
                  />
                </div>
              )}
            </div>

            {/* Direct Payout Assurance */}
            <div className="text-[11px] text-emerald-400 flex items-center gap-2">
              <span>🛡️</span>
              <span>
                100% paid directly to {currentBill.provider} via Bharat Connect (BBPS).
              </span>
            </div>

            {/* Swipe Actions */}
            <div className="grid grid-cols-2 gap-4 pt-2">
              <button
                onClick={handleSkip}
                disabled={clearing}
                className="py-3.5 rounded-full bg-[#0D0D12] border border-gray-700 hover:border-gray-500 disabled:opacity-50 text-gray-300 font-bold text-sm transition"
              >
                ✕ Skip (Next)
              </button>
              <button
                onClick={handleSponsorAndClear}
                disabled={clearing}
                className="py-3.5 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] hover:opacity-90 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-pink-500/20 transition"
              >
                {clearing
                  ? "Clearing in Cloud..."
                  : `✓ Clear ₹${currentBill.amount.toLocaleString("en-IN")} Bill`}
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-[#14141C] border border-white/10 rounded-3xl p-10 text-center space-y-4">
            <div className="text-4xl">🎉</div>
            <h2 className="text-xl font-bold text-white">Deck Cleared!</h2>
            <p className="text-xs text-gray-400 max-w-sm mx-auto">
              You&apos;ve reviewed every bill in the queue. Submit a new bill or reload the queue to keep testing.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={loadData}
                className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] text-white text-xs font-bold hover:opacity-90 transition"
              >
                Reload Queue
              </button>
              <Link
                href="/submit"
                className="px-6 py-2.5 rounded-full bg-white/5 border border-white/10 text-gray-300 text-xs font-semibold hover:text-white transition"
              >
                + Submit Test Bill
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}