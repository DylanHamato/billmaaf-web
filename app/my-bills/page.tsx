"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const AUTH_STORAGE_KEY = "billmaaf_user_phone";

interface UserBill {
  id: string;
  phone: string;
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
}

export default function MyBillsPage() {
  const [phone, setPhone] = useState<string | null>(null);
  const [phoneInput, setPhoneInput] = useState("");
  const [bills, setBills] = useState<UserBill[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [whatsappPreviewBill, setWhatsappPreviewBill] = useState<UserBill | null>(null);

  const fetchBills = useCallback(async (userPhone: string) => {
    setLoading(true);
    setErrorMsg(null);
    const supabase = createClient();

    try {
      const { data, error } = await supabase
        .from("bills")
        .select("*")
        .eq("phone", userPhone)
        .order("created_at", { ascending: false });

      if (error) {
        throw new Error(error.message);
      }

      const mapped: UserBill[] = (data || []).map((row) => ({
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
      }));

      setBills(mapped);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load bills from Supabase."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const savedPhone = localStorage.getItem(AUTH_STORAGE_KEY);
    if (savedPhone) {
      setPhone(savedPhone);
      fetchBills(savedPhone);
    }
  }, [fetchBills]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phoneInput.replace(/\D/g, "");
    if (cleaned.length < 10) return;
    localStorage.setItem(AUTH_STORAGE_KEY, cleaned);
    setPhone(cleaned);
    fetchBills(cleaned);
  };

  const handleLogout = () => {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setPhone(null);
    setPhoneInput("");
    setBills([]);
  };

  const clearedBills = bills.filter((b) => b.status === "Cleared");
  const activeBills = bills.filter((b) => b.status !== "Cleared");
  const totalRelief = clearedBills.reduce((sum, b) => sum + b.amount, 0);

  return (
    <div className="min-h-screen bg-[#0D0D12] text-white font-sans px-6 py-10">
      <div className="max-w-3xl mx-auto">
        {/* Top Bar */}
        <div className="flex items-center justify-between mb-6">
          <Link href="/" className="text-sm text-gray-400 hover:text-white transition">
            ← Back to BillMaaf
          </Link>

          {phone && (
            <div className="flex items-center gap-3 text-xs">
              <span className="text-gray-400">
                LOGGED IN: <strong className="text-white">+91 {phone}</strong>
              </span>
              <button
                onClick={handleLogout}
                className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:border-white/20 transition"
              >
                LOGOUT
              </button>
            </div>
          )}
        </div>

        {/* Login View */}
        {!phone ? (
          <div className="max-w-md mx-auto mt-12 bg-[#14141C] border border-purple-500/20 rounded-2xl p-8 shadow-xl space-y-5">
            <h1 className="text-2xl font-extrabold">
              <span className="bg-gradient-to-r from-amber-200 via-orange-300 to-pink-300 bg-clip-text text-transparent">
                My Bills &amp; Relief
              </span>
            </h1>
            <p className="text-xs text-gray-400">
              Enter your 10-digit mobile number to view your cloud-synced bills, live deck status, and Bharat Connect payment receipts.
            </p>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="flex items-center bg-[#0D0D12] border border-gray-800 rounded-xl px-4 py-3 focus-within:border-pink-500">
                <span className="text-sm text-gray-400 mr-2">+91</span>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  placeholder="9876543210"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, ""))}
                  className="w-full bg-transparent text-sm focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] hover:opacity-90 text-white font-bold text-sm transition"
              >
                View My Cloud Bills →
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h1 className="text-3xl font-extrabold">
                  <span className="bg-gradient-to-r from-amber-200 via-orange-300 to-pink-300 bg-clip-text text-transparent">
                    My Bills &amp; Relief
                  </span>
                </h1>
                <p className="text-xs text-gray-400 mt-1">
                  Showing cloud-synced bills linked to +91 {phone}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => fetchBills(phone)}
                  className="px-4 py-2.5 rounded-full bg-white/5 border border-white/10 text-gray-300 text-xs font-semibold hover:text-white transition"
                >
                  ↻ Refresh
                </button>
                <Link
                  href="/submit"
                  className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] text-white font-bold text-xs shadow-lg shadow-pink-500/20 hover:opacity-90 transition"
                >
                  + Submit New Bill
                </Link>
              </div>
            </div>

            {/* Summary Stats */}
            <div className="grid grid-cols-3 gap-4 mb-8">
              <div className="bg-[#14141C] border border-white/10 rounded-2xl p-5">
                <div className="text-xs text-gray-400">Total Relief Received</div>
                <div className="text-2xl font-extrabold text-emerald-400 mt-1">
                  ₹{totalRelief.toLocaleString("en-IN")}
                </div>
              </div>
              <div className="bg-[#14141C] border border-white/10 rounded-2xl p-5">
                <div className="text-xs text-gray-400">Bills Cleared</div>
                <div className="text-2xl font-extrabold text-amber-300 mt-1">
                  {clearedBills.length}
                </div>
              </div>
              <div className="bg-[#14141C] border border-white/10 rounded-2xl p-5">
                <div className="text-xs text-gray-400">Active / In Deck</div>
                <div className="text-2xl font-extrabold text-white mt-1">
                  {activeBills.length}
                </div>
              </div>
            </div>

            {/* Error Banner */}
            {errorMsg && (
              <div className="mb-6 bg-red-500/10 border border-red-500/30 rounded-2xl p-4 text-xs text-red-300">
                ⚠️ {errorMsg}
              </div>
            )}

            {/* Bills List */}
            {loading ? (
              <div className="bg-[#14141C] border border-white/10 rounded-2xl p-10 text-center text-sm text-gray-400">
                Loading your bills from Supabase...
              </div>
            ) : bills.length === 0 ? (
              <div className="bg-[#14141C] border border-white/10 rounded-2xl p-10 text-center space-y-3">
                <div className="text-3xl">📄</div>
                <h2 className="text-lg font-bold text-white">No Cloud Bills Yet</h2>
                <p className="text-xs text-gray-400 max-w-sm mx-auto">
                  No bills found in Supabase for +91 {phone}. Submit a utility bill to see it appear here live.
                </p>
                <div className="pt-2">
                  <Link
                    href="/submit"
                    className="inline-block px-6 py-2.5 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] text-white text-xs font-bold hover:opacity-90 transition"
                  >
                    + Submit Your First Bill
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {bills.map((bill) => (
                  <div
                    key={bill.id}
                    className="bg-[#14141C] border border-white/10 rounded-2xl p-6 space-y-4 shadow-lg"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[11px] font-bold">
                            {bill.category}
                          </span>

                          {bill.status === "Cleared" ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-bold">
                              ✓ Cleared
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 text-[11px] font-bold">
                              ● {bill.status}
                            </span>
                          )}

                          {bill.hasVoiceNote && (
                            <span className="px-2.5 py-0.5 rounded-full bg-pink-500/15 text-pink-300 text-[11px] font-semibold">
                              🎙️ Voice Note ({bill.voiceDuration || 0}s)
                            </span>
                          )}
                        </div>

                        <h3 className="text-lg font-bold text-white">{bill.provider}</h3>
                        <p className="text-xs text-gray-400">
                          {bill.customerName} • Consumer ID: {bill.consumerId} • Submitted{" "}
                          {bill.submittedAt}
                        </p>
                      </div>

                      <div className="text-right space-y-2">
                        <div className="text-2xl font-extrabold text-white">
                          ₹{bill.amount.toLocaleString("en-IN")}
                        </div>
                        {bill.status === "Cleared" && (
                          <button
                            onClick={() => setWhatsappPreviewBill(bill)}
                            className="px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold hover:bg-emerald-500/25 transition"
                          >
                            Preview WhatsApp Alert
                          </button>
                        )}
                      </div>
                    </div>

                    {bill.story && (
                      <p className="text-xs text-gray-300 italic">
                        &ldquo;{bill.story}&rdquo;
                      </p>
                    )}

                    {bill.voiceNoteUrl && (
                      <div>
                        <audio controls src={bill.voiceNoteUrl} className="w-full h-8" />
                      </div>
                    )}

                    {bill.status === "Cleared" ? (
                      <div className="pt-3 border-t border-white/10 text-xs text-gray-400 space-y-0.5">
                        <div>
                          Sponsored by{" "}
                          <strong className="text-pink-300">{bill.sponsorName}</strong>{" "}
                          {bill.sponsorType ? `(${bill.sponsorType})` : ""}
                        </div>
                        <div>
                          Bharat Connect UTR:{" "}
                          <span className="font-mono text-amber-300">{bill.utr}</span>
                          {bill.clearedAt ? ` • ${bill.clearedAt}` : ""}
                        </div>
                      </div>
                    ) : (
                      <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-gray-400">
                        <span>Waiting in the Creator &amp; Brand Relief Deck.</span>
                        <Link
                          href="/creator"
                          className="text-purple-300 hover:text-purple-200 font-semibold"
                        >
                          Open Creator Deck →
                        </Link>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* WhatsApp Alert Preview Modal */}
      {whatsappPreviewBill && (
        <div
          className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50"
          onClick={() => setWhatsappPreviewBill(null)}
        >
          <div
            className="bg-[#111B21] border border-emerald-500/30 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="text-sm font-bold text-emerald-300">
                  BillMaaf WhatsApp Alert
                </span>
              </div>
              <button
                onClick={() => setWhatsappPreviewBill(null)}
                className="text-gray-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <div className="bg-[#005C4B] text-white rounded-xl p-4 text-xs leading-relaxed space-y-2">
              <p className="font-bold">🎉 Good news, {whatsappPreviewBill.customerName}!</p>
              <p>
                Your <strong>{whatsappPreviewBill.provider}</strong> ({whatsappPreviewBill.category}) bill of{" "}
                <strong>₹{whatsappPreviewBill.amount.toLocaleString("en-IN")}</strong> has been{" "}
                <strong>100% cleared</strong> directly via Bharat Connect (BBPS).
              </p>
              <p>
                <strong>Sponsored by:</strong> {whatsappPreviewBill.sponsorName}
                <br />
                <strong>BBPS UTR:</strong> {whatsappPreviewBill.utr}
                <br />
                <strong>Time:</strong> {whatsappPreviewBill.clearedAt || "Just now"}
              </p>
              <p className="text-[11px] text-emerald-200 pt-1">
                — Team BillMaaf • Zero cash middlemen, 100% direct bill relief
              </p>
            </div>

            <button
              onClick={() => setWhatsappPreviewBill(null)}
              className="w-full py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition"
            >
              Close Preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
}