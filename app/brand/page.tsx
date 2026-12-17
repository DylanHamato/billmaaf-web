"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const UTILITY_OPTIONS = ["Electricity", "Water", "Gas", "Internet"];
const CITY_OPTIONS = [
  "Pan-India",
  "Pune",
  "Mumbai",
  "Kolkata",
  "Bengaluru",
  "Delhi NCR",
  "Hyderabad",
];
const PAYMENT_METHODS = [
  "Direct UPI / BBPS Payout",
  "Campaign Invoice (NEFT / IMPS)",
  "Pilot Pledge (Pay-As-You-Clear)",
] as const;

type PaymentMethod = (typeof PAYMENT_METHODS)[number];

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

interface LiveBill {
  id: string;
  category: string;
  provider: string;
  amount: number;
  customer_name: string | null;
  status: string;
}

export default function BrandPortalPage() {
  const [campaigns, setCampaigns] = useState<BrandCampaign[]>([]);
  const [liveBills, setLiveBills] = useState<LiveBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [selectedCampaignByBill, setSelectedCampaignByBill] = useState<
    Record<string, string>
  >({});

  // Create Campaign Form State
  const [brandName, setBrandName] = useState("");
  const [budget, setBudget] = useState("25000");
  const [city, setCity] = useState("Pune");
  const [selectedUtilities, setSelectedUtilities] = useState<string[]>([
    "Electricity",
    "Water",
    "Gas",
    "Internet",
  ]);
  const [creating, setCreating] = useState(false);

  // Pool Activation Modal State
  const [fundingCampaign, setFundingCampaign] = useState<BrandCampaign | null>(
    null
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    PAYMENT_METHODS[0]
  );
  const [payerAccount, setPayerAccount] = useState("");
  const [senderIfsc, setSenderIfsc] = useState("");
  const [depositRef, setDepositRef] = useState("");
  const [accountVerified, setAccountVerified] = useState(false);
  const [verifyingAccount, setVerifyingAccount] = useState(false);
  const [verifiedHolderName, setVerifiedHolderName] = useState<string | null>(
    null
  );
  const [modalError, setModalError] = useState<string | null>(null);
  const [confirmedTransfer, setConfirmedTransfer] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const supabase = createClient();

    try {
      const [campaignsRes, payoutsRes, billsRes] = await Promise.all([
        supabase
          .from("brand_campaigns")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("brand_payouts")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("bills")
          .select("id, category, provider, amount, customer_name, status")
          .eq("status", "Live in Deck")
          .order("created_at", { ascending: false }),
      ]);

      if (campaignsRes.error) throw new Error(campaignsRes.error.message);
      if (payoutsRes.error) throw new Error(payoutsRes.error.message);
      if (billsRes.error) throw new Error(billsRes.error.message);

      const payouts = (payoutsRes.data || []) as PayoutRecord[];

      const mapped: BrandCampaign[] = (campaignsRes.data || []).map((c) => ({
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
        payouts: payouts.filter((p) => p.campaign_id === c.id),
      }));

      setCampaigns(mapped);
      setLiveBills((billsRes.data || []) as LiveBill[]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load brand campaigns."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetModalFields = (nextMethod?: PaymentMethod) => {
    if (nextMethod) setPaymentMethod(nextMethod);
    setPayerAccount("");
    setSenderIfsc("");
    setDepositRef("");
    setAccountVerified(false);
    setVerifyingAccount(false);
    setVerifiedHolderName(null);
    setModalError(null);
    setConfirmedTransfer(false);
    setCopiedField(null);
  };

  const openFundingModal = (campaign: BrandCampaign) => {
    resetModalFields(PAYMENT_METHODS[0]);
    setFundingCampaign(campaign);
  };

  const closeFundingModal = () => {
    setFundingCampaign(null);
    resetModalFields();
  };

  const copyValue = (label: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleVerifyAccount = () => {
    setModalError(null);
    const cleaned = payerAccount.trim();

    if (paymentMethod === "Direct UPI / BBPS Payout") {
      if (!cleaned.includes("@") || cleaned.length < 5) {
        setModalError("Enter a valid Sponsor UPI ID (e.g., finance@brand).");
        return;
      }
    } else if (paymentMethod === "Campaign Invoice (NEFT / IMPS)") {
      if (!/^\d{9,18}$/.test(cleaned)) {
        setModalError("Enter a valid 9–18 digit bank account number.");
        return;
      }
      if (!/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(senderIfsc.trim())) {
        setModalError("Enter a valid 11-character IFSC code (e.g., SBIN0000300).");
        return;
      }
    } else if (paymentMethod === "Pilot Pledge (Pay-As-You-Clear)") {
      if (!cleaned.includes("@") || !cleaned.includes(".")) {
        setModalError(
          "Enter a valid sponsor contact email (e.g., partnerships@brand.com)."
        );
        return;
      }
    }

    setVerifyingAccount(true);
    setTimeout(() => {
      setVerifyingAccount(false);
      setAccountVerified(true);
      setVerifiedHolderName(
        `${fundingCampaign?.brandName || "Sponsor"} Pilot Profile`
      );
    }, 400);
  };

  const handleFillSampleRef = () => {
    const prefix =
      paymentMethod === "Direct UPI / BBPS Payout"
        ? "PILOTUPI"
        : paymentMethod === "Campaign Invoice (NEFT / IMPS)"
        ? "PILOTINV"
        : "PILOTPLG";
    setDepositRef(`${prefix}${Math.floor(100000 + Math.random() * 900000)}`);
    setModalError(null);
  };

  const toggleUtility = (utility: string) => {
    setSelectedUtilities((prev) =>
      prev.includes(utility)
        ? prev.length > 1
          ? prev.filter((u) => u !== utility)
          : prev
        : [...prev, utility]
    );
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) return;

    setCreating(true);
    setErrorMsg(null);
    setStatusToast(null);

    const supabase = createClient();
    const id = `CMP-${Math.floor(1000 + Math.random() * 9000)}`;
    const createdAtLabel = new Date().toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    try {
      const { error } = await supabase.from("brand_campaigns").insert({
        id,
        brand_name: brandName.trim(),
        budget: Number(budget || 0),
        city,
        selected_utilities: selectedUtilities,
        created_at_label: createdAtLabel,
        status: "pending",
      });

      if (error) throw new Error(error.message);

      setBrandName("");
      setStatusToast(
        `Draft campaign "${brandName.trim()}" created. Activate the relief pool to go live.`
      );
      await loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to create campaign."
      );
    } finally {
      setCreating(false);
    }
  };

  const handleActivatePool = async () => {
    if (!fundingCampaign) return;
    setModalError(null);

    if (!accountVerified) {
      setModalError("Please validate your sponsor details before activating.");
      return;
    }

    const cleanedRef = depositRef.trim().toUpperCase();
    if (cleanedRef.length < 8) {
      setModalError(
        "Enter a valid Reference / Pledge ID (at least 8 characters)."
      );
      return;
    }

    if (!confirmedTransfer) {
      setModalError("Please check the sponsorship confirmation box.");
      return;
    }

    setBusyId(fundingCampaign.id);
    setErrorMsg(null);
    setStatusToast(null);

    const supabase = createClient();
    const maskedAccount =
      paymentMethod === "Campaign Invoice (NEFT / IMPS)"
        ? `A/C ****${payerAccount.trim().slice(-4)} (${senderIfsc.trim().toUpperCase()})`
        : payerAccount.trim();

    try {
      const { error } = await supabase
        .from("brand_campaigns")
        .update({
          status: "active",
          escrow_ref: cleanedRef,
          payment_method: `${paymentMethod} • ${maskedAccount}`,
        })
        .eq("id", fundingCampaign.id);

      if (error) throw new Error(error.message);

      setStatusToast(
        `${fundingCampaign.brandName} relief pool activated (${cleanedRef}) — now live in Creator Deck!`
      );
      closeFundingModal();
      await loadData();
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Failed to activate relief pool."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleAutoSponsorBill = async (campaign: BrandCampaign) => {
    setBusyId(campaign.id);
    setErrorMsg(null);
    setStatusToast(null);

    const supabase = createClient();
    const spent = campaign.payouts.reduce((sum, p) => sum + p.amount, 0);
    const remaining = campaign.budget - spent;

    const matchingBill = liveBills.find(
      (b) =>
        campaign.selectedUtilities.includes(b.category) && b.amount <= remaining
    );

    if (!matchingBill) {
      setErrorMsg(
        `No matching live bills found in queue for ${campaign.selectedUtilities.join(", ")} within ₹${remaining.toLocaleString("en-IN")} remaining budget.`
      );
      setBusyId(null);
      return;
    }

    const utr = `BBPS${Math.floor(10000000 + Math.random() * 90000000)}`;
    const nowText = new Date().toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    });

    try {
      const { error: billErr } = await supabase
        .from("bills")
        .update({
          status: "Cleared",
          sponsor_name: campaign.brandName,
          sponsor_type: "Brand",
          utr,
          cleared_at: `Today, ${nowText}`,
        })
        .eq("id", matchingBill.id);

      if (billErr) throw new Error(billErr.message);

      const { error: payoutErr } = await supabase.from("brand_payouts").insert({
        id: `BM-${Date.now()}`,
        campaign_id: campaign.id,
        beneficiary: matchingBill.customer_name || "Verified User",
        utility: matchingBill.category,
        provider: matchingBill.provider,
        city: campaign.city,
        amount: matchingBill.amount,
        time_label: `Today, ${nowText} (Direct Brand Pool)`,
        utr,
      });

      if (payoutErr) throw new Error(payoutErr.message);

      setStatusToast(
        `Cleared ₹${matchingBill.amount.toLocaleString("en-IN")} (${matchingBill.provider}) via ${campaign.brandName} • UTR: ${utr}`
      );
      await loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to sponsor bill."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleSponsorSpecificBill = async (bill: LiveBill) => {
    const eligibleCampaigns = campaigns.filter(
      (c) =>
        c.status === "active" &&
        c.selectedUtilities.includes(bill.category) &&
        c.budget - c.payouts.reduce((sum, p) => sum + p.amount, 0) >= bill.amount
    );

    const chosenId = selectedCampaignByBill[bill.id];
    const activeCampaign =
      eligibleCampaigns.find((c) => c.id === chosenId) || eligibleCampaigns[0];

    if (!activeCampaign) {
      setErrorMsg(
        `No active campaign covers ${bill.category} within its remaining campaign budget for ₹${Number(bill.amount).toLocaleString("en-IN")}.`
      );
      return;
    }

    setBusyId(bill.id);
    setErrorMsg(null);
    setStatusToast(null);

    const supabase = createClient();
    const utr = `BBPS${Math.floor(10000000 + Math.random() * 90000000)}`;
    const nowText = new Date().toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    });

    try {
      const { error: billErr } = await supabase
        .from("bills")
        .update({
          status: "Cleared",
          sponsor_name: activeCampaign.brandName,
          sponsor_type: "Brand",
          utr,
          cleared_at: `Today, ${nowText}`,
        })
        .eq("id", bill.id);

      if (billErr) throw new Error(billErr.message);

      const { error: payoutErr } = await supabase.from("brand_payouts").insert({
        id: `BM-${Date.now()}`,
        campaign_id: activeCampaign.id,
        beneficiary: bill.customer_name || "Verified User",
        utility: bill.category,
        provider: bill.provider,
        city: activeCampaign.city,
        amount: bill.amount,
        time_label: `Today, ${nowText} (Direct Brand Pool)`,
        utr,
      });

      if (payoutErr) throw new Error(payoutErr.message);

      setStatusToast(
        `Cleared ₹${Number(bill.amount).toLocaleString("en-IN")} (${bill.provider}) via ${activeCampaign.brandName} • UTR: ${utr}`
      );
      await loadData();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to sponsor bill."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = (campaign: BrandCampaign) => {
    const headers = [
      "Payout ID",
      "Beneficiary",
      "Utility",
      "Provider",
      "City",
      "Amount (INR)",
      "Time",
      "BBPS UTR",
    ];
    const rows = campaign.payouts.map((p) => [
      p.id,
      p.beneficiary,
      p.utility,
      p.provider,
      p.city,
      String(p.amount),
      p.time_label,
      p.utr,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${campaign.brandName.toLowerCase().replace(/\s+/g, "-")}-impact-ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalActivePool = campaigns
    .filter((c) => c.status === "active")
    .reduce((sum, c) => sum + c.budget, 0);
  const totalDisbursed = campaigns.reduce(
    (sum, c) => sum + c.payouts.reduce((s, p) => s + p.amount, 0),
    0
  );
  const totalBillsCleared = campaigns.reduce(
    (sum, c) => sum + c.payouts.length,
    0
  );

  const canConfirmActivation =
    accountVerified &&
    depositRef.trim().length >= 8 &&
    confirmedTransfer &&
    busyId !== fundingCampaign?.id;

  return (
    <div className="min-h-screen bg-[#0D0D12] text-white font-sans px-6 py-10">
      <div className="max-w-5xl mx-auto">
        {/* Top Nav */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <Link
            href="/"
            className="text-sm text-gray-400 hover:text-white transition"
          >
            ← Back to BillMaaf
          </Link>
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
              ● PILOT RELIEF PORTAL
            </span>
            <Link
              href="/creator"
              className="px-4 py-1.5 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-200 text-xs font-semibold hover:bg-purple-500/25 transition"
            >
              Open Creator Deck →
            </Link>
          </div>
        </div>

        {/* Title */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-extrabold">
              <span className="bg-gradient-to-r from-amber-200 via-orange-300 to-pink-300 bg-clip-text text-transparent">
                Brand Relief Portal
              </span>
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              Launch verified utility bill relief pools, pair them with Creator
              drops, and export every BBPS / UPI payout UTR in real time.
            </p>
          </div>
          <button
            onClick={loadData}
            className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-gray-300 text-xs font-semibold hover:text-white transition"
          >
            ↻ Sync Cloud Data
          </button>
        </div>

        {/* Top KPI Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-[#14141C] border border-white/10 rounded-2xl p-4">
            <div className="text-xs text-gray-400">Active Relief Pool</div>
            <div className="text-2xl font-extrabold text-white mt-1">
              ₹{totalActivePool.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="bg-[#14141C] border border-white/10 rounded-2xl p-4">
            <div className="text-xs text-gray-400">Direct Relief Disbursed</div>
            <div className="text-2xl font-extrabold text-emerald-400 mt-1">
              ₹{totalDisbursed.toLocaleString("en-IN")}
            </div>
          </div>
          <div className="bg-[#14141C] border border-white/10 rounded-2xl p-4">
            <div className="text-xs text-gray-400">Brand Bills Cleared</div>
            <div className="text-2xl font-extrabold text-amber-300 mt-1">
              {totalBillsCleared}
            </div>
          </div>
          <div className="bg-[#14141C] border border-white/10 rounded-2xl p-4">
            <div className="text-xs text-gray-400">Live Bills Waiting</div>
            <div className="text-2xl font-extrabold text-pink-300 mt-1">
              {liveBills.length}
            </div>
          </div>
        </div>

        {/* Notifications */}
        {errorMsg && (
          <div className="mb-6 bg-red-500/10 border border-red-500/30 rounded-2xl p-4 text-xs text-red-300">
            ⚠️ {errorMsg}
          </div>
        )}
        {statusToast && (
          <div className="mb-6 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 text-xs text-emerald-300">
            ✓ {statusToast}
          </div>
        )}

        {/* Live Submitted Bills Queue */}
        <div className="mb-8 bg-[#14141C] border border-pink-500/20 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-white">
                Live Submitted Bills Queue ({liveBills.length})
              </h2>
              <p className="text-xs text-gray-400">
                Verified user bills currently waiting in Supabase for brand or
                creator relief.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-pink-500/15 text-pink-300 text-[11px] font-semibold">
              Live in Deck
            </span>
          </div>

          {liveBills.length === 0 ? (
            <div className="bg-[#0D0D12] border border-white/5 rounded-xl p-4 text-center text-xs text-gray-400">
              No pending bills waiting in the queue right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {liveBills.map((bill) => (
                <div
                  key={bill.id}
                  className="bg-[#0D0D12] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[11px] font-semibold">
                      {bill.category}
                    </span>
                    <span className="text-[11px] font-mono text-gray-500">
                      {bill.id}
                    </span>
                  </div>
                  <div>
                    <div className="text-lg font-extrabold text-white">
                      ₹{Number(bill.amount).toLocaleString("en-IN")}
                    </div>
                    <div className="text-xs text-amber-200 font-medium">
                      {bill.provider}
                    </div>
                    <div className="text-[11px] text-gray-400 mt-0.5">
                      Beneficiary: {bill.customer_name || "Verified User"}
                    </div>
                  </div>
                  <select
                    value={
                      selectedCampaignByBill[bill.id] ||
                      campaigns.find(
                        (c) =>
                          c.status === "active" &&
                          c.selectedUtilities.includes(bill.category) &&
                          c.budget -
                            c.payouts.reduce((sum, p) => sum + p.amount, 0) >=
                            bill.amount
                      )?.id ||
                      ""
                    }
                    onChange={(e) =>
                      setSelectedCampaignByBill((prev) => ({
                        ...prev,
                        [bill.id]: e.target.value,
                      }))
                    }
                    className="mt-3 w-full rounded-xl bg-[#0D0D12] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#D9468F]"
                  >
                    {campaigns
                      .filter(
                        (c) =>
                          c.status === "active" &&
                          c.selectedUtilities.includes(bill.category) &&
                          c.budget -
                            c.payouts.reduce((sum, p) => sum + p.amount, 0) >=
                            bill.amount
                      )
                      .map((c) => {
                        const rem =
                          c.budget -
                          c.payouts.reduce((sum, p) => sum + p.amount, 0);
                        return (
                          <option key={c.id} value={c.id}>
                            {c.brandName} (₹{rem.toLocaleString("en-IN")} left)
                          </option>
                        );
                      })}
                    {campaigns.filter(
                      (c) =>
                        c.status === "active" &&
                        c.selectedUtilities.includes(bill.category) &&
                        c.budget -
                          c.payouts.reduce((sum, p) => sum + p.amount, 0) >=
                          bill.amount
                    ).length === 0 && (
                      <option value="">No eligible active pool</option>
                    )}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleSponsorSpecificBill(bill)}
                    disabled={busyId === bill.id}
                    className="mt-2 w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#D9468F] to-[#F59E0B] hover:opacity-90 disabled:opacity-40 text-white text-xs font-bold transition"
                  >
                    {busyId === bill.id ? "Sponsoring..." : "⚡ Sponsor This Bill"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Launch Campaign Form */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleCreateCampaign}
              className="bg-[#14141C] border border-purple-500/20 rounded-2xl p-6 space-y-5 shadow-xl sticky top-6"
            >
              <div>
                <h2 className="text-lg font-bold text-white">
                  Launch Relief Pool
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Configure your sponsorship budget and eligible utility
                  categories.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Brand / Sponsor Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Your Brand or Community Fund"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full bg-[#0D0D12] border border-gray-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-pink-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Campaign Budget (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min="1000"
                    step="500"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    className="w-full bg-[#0D0D12] border border-gray-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-pink-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Target City / Region
                  </label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full bg-[#0D0D12] border border-gray-800 rounded-xl px-3 py-3 text-sm focus:outline-none focus:border-pink-500"
                  >
                    {CITY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-2">
                  Eligible Utility Categories
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {UTILITY_OPTIONS.map((u) => {
                    const active = selectedUtilities.includes(u);
                    return (
                      <button
                        type="button"
                        key={u}
                        onClick={() => toggleUtility(u)}
                        className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                          active
                            ? "bg-gradient-to-r from-[#D9468F] to-[#F59E0B] text-white border-transparent"
                            : "bg-[#0D0D12] text-gray-400 border-gray-800 hover:border-gray-600"
                        }`}
                      >
                        {active ? `✓ ${u}` : u}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] hover:opacity-90 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-pink-500/20 transition"
              >
                {creating ? "Creating in Supabase..." : "+ Create Relief Campaign"}
              </button>
            </form>
          </div>

          {/* Right Column: Cloud Campaigns & Live Payout Ledger */}
          <div className="lg:col-span-7 space-y-5">
            {loading ? (
              <div className="bg-[#14141C] border border-white/10 rounded-2xl p-10 text-center text-sm text-gray-400">
                Loading campaigns from Supabase...
              </div>
            ) : campaigns.length === 0 ? (
              <div className="bg-[#14141C] border border-white/10 rounded-2xl p-10 text-center space-y-2">
                <div className="text-3xl">🏢</div>
                <h3 className="text-base font-bold text-white">
                  No Brand Campaigns Yet
                </h3>
                <p className="text-xs text-gray-400 max-w-sm mx-auto">
                  Create your first campaign on the left and activate its relief
                  pool to unlock Brand Sponsorship inside the Creator Deck.
                </p>
              </div>
            ) : (
              campaigns.map((campaign) => {
                const spent = campaign.payouts.reduce((s, p) => s + p.amount, 0);
                const remaining = Math.max(0, campaign.budget - spent);
                const pct =
                  campaign.budget > 0
                    ? Math.min(100, Math.round((spent / campaign.budget) * 100))
                    : 0;

                return (
                  <div
                    key={campaign.id}
                    className="bg-[#14141C] border border-white/10 rounded-2xl p-6 space-y-5 shadow-lg"
                  >
                    {/* Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          {campaign.status === "active" ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-bold">
                              ● ACTIVE POOL
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[11px] font-bold">
                              ⏳ DRAFT POOL
                            </span>
                          )}
                          <span className="text-[11px] text-gray-500 font-mono">
                            {campaign.id}
                          </span>
                          <span className="text-[11px] text-gray-400">
                            • {campaign.city}
                          </span>
                        </div>
                        <h3 className="text-xl font-bold text-white">
                          {campaign.brandName}
                        </h3>
                        <p className="text-xs text-gray-400 mt-0.5">
                          Covers: {campaign.selectedUtilities.join(", ")} •
                          Created {campaign.createdAt}
                        </p>
                      </div>

                      <div className="text-right">
                        <div className="text-xs text-gray-400">
                          Campaign Budget
                        </div>
                        <div className="text-2xl font-extrabold text-white">
                          ₹{campaign.budget.toLocaleString("en-IN")}
                        </div>
                      </div>
                    </div>

                    {/* Pool Progress */}
                    {campaign.status === "active" ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-400">
                            Disbursed:{" "}
                            <strong className="text-emerald-400">
                              ₹{spent.toLocaleString("en-IN")}
                            </strong>{" "}
                            ({campaign.payouts.length} bills)
                          </span>
                          <span className="text-gray-400">
                            Remaining:{" "}
                            <strong className="text-white">
                              ₹{remaining.toLocaleString("en-IN")}
                            </strong>
                          </span>
                        </div>

                        <div className="w-full h-2 rounded-full bg-[#0D0D12] overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <div className="text-[11px] text-gray-400 flex flex-wrap items-center justify-between gap-2">
                          <span>
                            Activation Ref:{" "}
                            <strong className="font-mono text-amber-300">
                              {campaign.escrowRef}
                            </strong>{" "}
                            ({campaign.paymentMethod})
                          </span>
                          <span>Available in Creator Deck dropdown</span>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <button
                            onClick={() => handleAutoSponsorBill(campaign)}
                            disabled={busyId === campaign.id || remaining <= 0}
                            className="px-4 py-2 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] hover:opacity-90 disabled:opacity-40 text-white text-xs font-bold transition"
                          >
                            {busyId === campaign.id
                              ? "Sponsoring..."
                              : "⚡ Sponsor Next Live Bill"}
                          </button>

                          {campaign.payouts.length > 0 && (
                            <button
                              onClick={() => handleExportCsv(campaign)}
                              className="px-4 py-2 rounded-full bg-white/5 border border-white/10 text-gray-300 hover:text-white text-xs font-semibold transition"
                            >
                              ↓ Export Impact CSV
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#0D0D12] border border-amber-500/20 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs text-gray-300">
                          Confirm your ₹{campaign.budget.toLocaleString("en-IN")}{" "}
                          pilot sponsorship commitment to activate this pool for
                          live bill relief.
                        </div>
                        <button
                          onClick={() => openFundingModal(campaign)}
                          className="px-4 py-2 rounded-full bg-amber-500 text-black font-bold text-xs hover:bg-amber-400 transition"
                        >
                          Activate Pool →
                        </button>
                      </div>
                    )}

                    {/* Live Payout Audit Ledger */}
                    {campaign.payouts.length > 0 && (
                      <div className="pt-4 border-t border-white/10 space-y-2.5">
                        <div className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">
                          Verified Payout Ledger ({campaign.payouts.length})
                        </div>
                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                          {campaign.payouts.map((p) => (
                            <div
                              key={p.id}
                              className="bg-[#0D0D12] border border-white/5 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <div className="font-semibold text-white">
                                  {p.beneficiary}{" "}
                                  <span className="text-gray-400 font-normal">
                                    • {p.utility} ({p.provider})
                                  </span>
                                </div>
                                <div className="text-[11px] text-gray-400 mt-0.5">
                                  UTR:{" "}
                                  <span className="font-mono text-amber-300">
                                    {p.utr}
                                  </span>{" "}
                                  • {p.time_label}
                                </div>
                              </div>
                              <div className="font-extrabold text-emerald-400">
                                ₹{p.amount.toLocaleString("en-IN")}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Pilot Sponsorship Activation Modal */}
      {fundingCampaign && (
        <div
          className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50"
          onClick={closeFundingModal}
        >
          <div
            className="bg-[#14141C] border border-purple-500/30 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Activate Pilot Relief Pool
                </h3>
                <p className="text-[11px] text-gray-400">
                  Choose how your brand will settle verified utility bills and
                  log your campaign reference.
                </p>
              </div>
              <button
                onClick={closeFundingModal}
                className="text-gray-400 hover:text-white text-sm px-2 py-1"
              >
                ✕
              </button>
            </div>

            {/* Campaign Summary */}
            <div className="bg-[#0D0D12] border border-white/10 rounded-xl p-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-gray-400">
                  Campaign ({fundingCampaign.id})
                </div>
                <div className="text-sm font-bold text-white mt-0.5">
                  {fundingCampaign.brandName}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-gray-400">Committed Budget</div>
                <div className="text-xl font-extrabold text-amber-300">
                  ₹{fundingCampaign.budget.toLocaleString("en-IN")}
                </div>
              </div>
            </div>

            {/* Step 1: Select Settlement Mode */}
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-2">
                1. Select Sponsorship Settlement Mode
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PAYMENT_METHODS.map((method) => (
                  <button
                    type="button"
                    key={method}
                    onClick={() => resetModalFields(method)}
                    className={`px-3 py-2.5 rounded-xl text-[11px] font-semibold border text-center transition ${
                      paymentMethod === method
                        ? "bg-pink-500/15 border-pink-500 text-white"
                        : "bg-[#0D0D12] border-gray-800 text-gray-400 hover:border-gray-600"
                    }`}
                  >
                    {method === "Direct UPI / BBPS Payout"
                      ? "Direct UPI / BBPS"
                      : method === "Campaign Invoice (NEFT / IMPS)"
                      ? "Campaign Invoice"
                      : "Pilot Pledge"}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2: Pilot Settlement Info */}
            <div className="bg-[#0D0D12] border border-amber-500/25 rounded-xl p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Pilot Settlement Flow ({paymentMethod})
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold whitespace-nowrap">
                  Direct-to-Biller
                </span>
              </div>

              <div className="flex items-center justify-between bg-[#14141C] rounded-lg px-3 py-2">
                <div>
                  <div className="text-[10px] text-gray-400">
                    Campaign Tracking Code
                  </div>
                  <div className="font-mono text-white font-semibold">
                    {fundingCampaign.id}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyValue("memo", fundingCampaign.id)}
                  className="text-[11px] px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/15 text-amber-200"
                >
                  {copiedField === "memo" ? "Copied ✓" : "Copy"}
                </button>
              </div>

              <p className="text-[11px] text-gray-400 px-1 leading-relaxed">
                {paymentMethod === "Direct UPI / BBPS Payout"
                  ? "Your team clears selected utility bills directly via BBPS / UPI during the pilot and records each transaction UTR in the live impact ledger."
                  : paymentMethod === "Campaign Invoice (NEFT / IMPS)"
                  ? "BillMaaf issues a formal pilot campaign invoice with verified bank details upon sponsor onboarding—no funds are collected through unverified links."
                  : "Zero upfront transfer required. Commit your pilot budget cap now and settle verified utility bills on-demand as creators clear them."}
              </p>
            </div>

            {/* Step 3: Sponsor Details */}
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-gray-300">
                2. Validate Sponsor Contact / Payout Details
              </label>

              {paymentMethod === "Direct UPI / BBPS Payout" && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Sponsor UPI ID (e.g. finance@brand)"
                    value={payerAccount}
                    onChange={(e) => {
                      setPayerAccount(e.target.value);
                      setAccountVerified(false);
                      setVerifiedHolderName(null);
                    }}
                    className="flex-1 bg-[#0D0D12] border border-gray-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-pink-500"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyAccount}
                    disabled={verifyingAccount}
                    className="px-4 py-2.5 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-200 text-xs font-bold hover:bg-purple-500/30 transition"
                  >
                    {verifyingAccount
                      ? "Checking..."
                      : accountVerified
                      ? "Validated ✓"
                      : "Validate VPA"}
                  </button>
                </div>
              )}

              {paymentMethod === "Campaign Invoice (NEFT / IMPS)" && (
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="Sponsor Bank A/C Number (9–18 digits)"
                    value={payerAccount}
                    onChange={(e) => {
                      setPayerAccount(e.target.value.replace(/\D/g, ""));
                      setAccountVerified(false);
                      setVerifiedHolderName(null);
                    }}
                    className="w-full bg-[#0D0D12] border border-gray-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-pink-500"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={11}
                      placeholder="Sender IFSC (e.g. SBIN0000300)"
                      value={senderIfsc}
                      onChange={(e) => {
                        setSenderIfsc(e.target.value.toUpperCase());
                        setAccountVerified(false);
                        setVerifiedHolderName(null);
                      }}
                      className="flex-1 bg-[#0D0D12] border border-gray-800 rounded-xl px-3.5 py-2.5 text-xs uppercase font-mono focus:outline-none focus:border-pink-500"
                    />
                    <button
                      type="button"
                      onClick={handleVerifyAccount}
                      disabled={verifyingAccount}
                      className="px-4 py-2.5 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-200 text-xs font-bold hover:bg-purple-500/30 transition"
                    >
                      {verifyingAccount
                        ? "Checking..."
                        : accountVerified
                        ? "Validated ✓"
                        : "Validate A/C"}
                    </button>
                  </div>
                </div>
              )}

              {paymentMethod === "Pilot Pledge (Pay-As-You-Clear)" && (
                <div className="flex gap-2">
                  <input
                    type="email"
                    placeholder="Sponsor Email (e.g. partnerships@brand.com)"
                    value={payerAccount}
                    onChange={(e) => {
                      setPayerAccount(e.target.value);
                      setAccountVerified(false);
                      setVerifiedHolderName(null);
                    }}
                    className="flex-1 bg-[#0D0D12] border border-gray-800 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-pink-500"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyAccount}
                    disabled={verifyingAccount}
                    className="px-4 py-2.5 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-200 text-xs font-bold hover:bg-purple-500/30 transition"
                  >
                    {verifyingAccount
                      ? "Checking..."
                      : accountVerified
                      ? "Validated ✓"
                      : "Validate Email"}
                  </button>
                </div>
              )}

              {accountVerified && verifiedHolderName && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3.5 py-2 text-[11px] text-emerald-300 flex items-center justify-between">
                  <span>
                    ✓ Sponsor Profile Ready: <strong>{verifiedHolderName}</strong>
                  </span>
                  <span className="font-mono text-[10px]">VALIDATED</span>
                </div>
              )}
            </div>

            {/* Step 4: Reference / Pledge ID */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-gray-300">
                  3. Enter Campaign / Payment Reference ID
                </label>
                <button
                  type="button"
                  onClick={handleFillSampleRef}
                  className="text-[11px] text-amber-300 hover:underline"
                >
                  Generate Pilot Ref
                </button>
              </div>
              <input
                type="text"
                placeholder={
                  paymentMethod === "Direct UPI / BBPS Payout"
                    ? "UPI / Pilot Reference (e.g. PILOTUPI891204)"
                    : paymentMethod === "Campaign Invoice (NEFT / IMPS)"
                    ? "Invoice / Transfer Ref (e.g. PILOTINV891204)"
                    : "Pilot Pledge Code (e.g. PILOTPLG920144)"
                }
                value={depositRef}
                onChange={(e) => setDepositRef(e.target.value)}
                className="w-full bg-[#0D0D12] border border-gray-800 rounded-xl px-3.5 py-2.5 text-xs font-mono uppercase focus:outline-none focus:border-pink-500"
              />
            </div>

            {/* Step 5: Sponsor Confirmation Checkbox */}
            <label className="flex items-start gap-2.5 text-[11px] text-gray-300 bg-[#0D0D12] border border-white/10 rounded-xl p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedTransfer}
                onChange={(e) => setConfirmedTransfer(e.target.checked)}
                className="mt-0.5 accent-pink-500"
              />
              <span>
                I confirm our pilot commitment of ₹
                {fundingCampaign.budget.toLocaleString("en-IN")} for direct
                utility bill relief and authorize BillMaaf to log verified BBPS
                / UPI payouts under this campaign.
              </span>
            </label>

            {modalError && (
              <p className="text-xs text-red-400">⚠️ {modalError}</p>
            )}

            <button
              onClick={handleActivatePool}
              disabled={!canConfirmActivation}
              className="w-full py-3 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] hover:opacity-90 disabled:opacity-35 disabled:cursor-not-allowed text-white font-bold text-sm transition"
            >
              {busyId === fundingCampaign.id
                ? "Activating Pool in Cloud..."
                : "Confirm & Activate Relief Pool"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}