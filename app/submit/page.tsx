"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const AUTH_STORAGE_KEY = "billmaaf_user_phone";
const MAX_RECORD_SECONDS = 30;

const PROVIDERS: Record<string, string[]> = {
  Electricity: [
    "MSEDCL (Mahavitaran)",
    "Tata Power",
    "Adani Electricity",
    "CESC Kolkata",
    "BSES Rajdhani / Yamuna",
    "BESCOM",
    "Other Electricity Provider",
  ],
  Water: [
    "Pune Municipal Corporation (PMC) Water",
    "BMC (Brihanmumbai) Water",
    "Delhi Jal Board (DJB)",
    "BWSSB (Bangalore Water)",
    "KMC (Kolkata) Water",
    "Other Water Board",
  ],
  Gas: [
    "Mahanagar Gas (MGL)",
    "MNGL (Maharashtra Natural Gas)",
    "Indraprastha Gas (IGL)",
    "Adani Total Gas",
    "Indane / HP / Bharat Gas (LPG)",
    "Other Gas Provider",
  ],
  Internet: [
    "JioFiber / JioAirFiber",
    "Airtel Xstream Fiber",
    "Hathway Broadband",
    "ACT Fibernet",
    "Tata Play Fiber",
    "BSNL Bharat Fiber",
    "Other Internet Provider",
  ],
};

export default function SubmitBillPage() {
  const supabase = createClient();

  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState("Electricity");
  const [provider, setProvider] = useState(PROVIDERS.Electricity[0]);
  const [consumerNumber, setConsumerNumber] = useState("");
  const [amount, setAmount] = useState("1240");
  const [customerName, setCustomerName] = useState("");
  const [story, setStory] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Voice Note State
  const [isRecording, setIsRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-fill phone if user is already logged in
  useEffect(() => {
    const savedPhone = localStorage.getItem(AUTH_STORAGE_KEY);
    if (savedPhone) setPhone(savedPhone);
  }, []);

  const handleCategoryChange = (newCategory: string) => {
    setCategory(newCategory);
    setProvider(PROVIDERS[newCategory][0]);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startRecording = async () => {
    setMicError(null);
    setAudioBlob(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

      const mediaRecorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const type = mediaRecorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type });
        setAudioBlob(blob);

        if (audioUrl) URL.revokeObjectURL(audioUrl);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);

        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start(250);
      setIsRecording(true);
      setRecordSeconds(0);
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => {
          if (s + 1 >= MAX_RECORD_SECONDS) {
            stopRecording();
            return MAX_RECORD_SECONDS;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setMicError("Microphone access blocked. Please allow mic permission in your browser.");
    }
  };

  const clearVoiceNote = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioBlob(null);
    setRecordSeconds(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMicError(null);

    if (!story.trim() && !audioBlob) {
      setMicError("Please either write a short story or record a voice note.");
      return;
    }

    setIsSubmitting(true);

    try {
      const billId = `BILL-${Math.floor(1000 + Math.random() * 9000)}`;
      let uploadedVoiceUrl: string | null = null;

      // 1. Upload audio blob to Supabase Storage bucket 'voice-notes' if recorded
      if (audioBlob) {
        const fileExt = audioBlob.type.includes("mp4") ? "mp4" : "webm";
        const filePath = `${billId}-${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("voice-notes")
          .upload(filePath, audioBlob, {
            contentType: audioBlob.type || "audio/webm",
            upsert: true,
          });

        if (uploadError) {
          throw new Error(`Voice note upload failed: ${uploadError.message}`);
        }

        const { data: publicData } = supabase.storage
          .from("voice-notes")
          .getPublicUrl(filePath);

        uploadedVoiceUrl = publicData.publicUrl;
      }

      const maskedId =
        consumerNumber.length > 4
          ? `******${consumerNumber.slice(-4)}`
          : consumerNumber;

      const submittedAt = new Date().toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });

      // 2. Insert bill record into Supabase 'bills' table
      const { error: insertError } = await supabase.from("bills").insert({
        id: billId,
        phone,
        category,
        provider,
        consumer_id: maskedId,
        amount: Number(amount || 0),
        customer_name: customerName,
        story: story.trim() || `Voice note attached (${recordSeconds}s)`,
        has_voice_note: Boolean(audioBlob),
        voice_duration: recordSeconds,
        voice_note_url: uploadedVoiceUrl,
        status: "Live in Deck",
        submitted_at: submittedAt,
      });

      if (insertError) {
        throw new Error(`Database save failed: ${insertError.message}`);
      }

      localStorage.setItem(AUTH_STORAGE_KEY, phone);
      setSubmitted(true);
    } catch (err) {
      setMicError(err instanceof Error ? err.message : "Something went wrong saving your bill.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0D12] text-white font-sans px-6 py-10">
      <div className="max-w-xl mx-auto">
        <Link href="/" className="text-sm text-gray-400 hover:text-white transition">
          ← Back to BillMaaf
        </Link>

        <h1 className="text-3xl font-extrabold mt-4 mb-2">
          <span className="bg-gradient-to-r from-amber-200 via-orange-300 to-pink-300 bg-clip-text text-transparent">
            Submit Your Bill
          </span>
        </h1>
        <p className="text-gray-400 text-sm mb-8">
          Enter your utility details below. Verified bills are paid directly to the provider.
        </p>

        {submitted ? (
          <div className="bg-[#14141C] border border-pink-500/30 rounded-2xl p-8 text-center shadow-xl space-y-4">
            <div className="text-4xl">✅</div>
            <h2 className="text-xl font-bold text-white">Bill Saved to Cloud &amp; Linked!</h2>
            <p className="text-gray-400 text-sm">
              Your {category} bill of{" "}
              <strong className="text-white">₹{Number(amount).toLocaleString("en-IN")}</strong> for{" "}
              <strong className="text-amber-300">{provider}</strong> is now live in Supabase under{" "}
              <strong className="text-white">+91 {phone}</strong>.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/my-bills"
                className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] text-white font-semibold text-sm hover:opacity-90 transition"
              >
                Track in My Bills →
              </Link>
              <Link
                href="/creator"
                className="px-6 py-2.5 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-200 font-semibold text-sm hover:bg-purple-500/25 transition"
              >
                Open Creator Deck
              </Link>
              <button
                onClick={() => {
                  setSubmitted(false);
                  setConsumerNumber("");
                  setStory("");
                  clearVoiceNote();
                }}
                className="px-6 py-2.5 rounded-full bg-white/5 border border-white/10 text-gray-300 font-semibold text-sm hover:text-white transition"
              >
                Submit Another
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-[#14141C] border border-purple-500/20 rounded-2xl p-7 space-y-5 shadow-xl"
          >
            {/* Phone Number */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Mobile Number (for tracking &amp; WhatsApp alerts)
              </label>
              <div className="flex items-center bg-[#0D0D12] border border-gray-800 rounded-xl px-4 py-3 focus-within:border-pink-500">
                <span className="text-sm text-gray-400 mr-2">+91</span>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  placeholder="9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                  className="w-full bg-transparent text-sm focus:outline-none"
                />
              </div>
            </div>

            {/* Category */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">1. Bill Category</label>
              <div className="grid grid-cols-4 gap-2">
                {Object.keys(PROVIDERS).map((item) => (
                  <button
                    type="button"
                    key={item}
                    onClick={() => handleCategoryChange(item)}
                    className={`py-2 rounded-xl text-xs font-semibold border transition ${
                      category === item
                        ? "bg-gradient-to-r from-[#D9468F] to-[#F59E0B] text-white border-transparent"
                        : "bg-[#0D0D12] text-gray-300 border-gray-800 hover:border-gray-600"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {/* Provider */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">2. Utility Provider</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="w-full bg-[#0D0D12] border border-gray-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-pink-500"
              >
                {PROVIDERS[category].map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>

            {/* Consumer Number & Amount */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  3. Consumer Number
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 1234567890"
                  value={consumerNumber}
                  onChange={(e) => setConsumerNumber(e.target.value)}
                  className="w-full bg-[#0D0D12] border border-gray-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-pink-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Bill Amount (₹)
                </label>
                <input
                  type="number"
                  required
                  min="100"
                  placeholder="e.g. 1240"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full bg-[#0D0D12] border border-gray-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-pink-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Customer Name (as on bill)
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Rahul Sharma"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full bg-[#0D0D12] border border-gray-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-pink-500"
              />
            </div>

            {/* Story + Voice Note Recorder */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-300">
                  4. Personal Story (Type or Speak in any language)
                </label>
              </div>

              <textarea
                rows={3}
                placeholder="Type 2-3 lines (optional if you record a voice note)..."
                value={story}
                onChange={(e) => setStory(e.target.value)}
                className="w-full bg-[#0D0D12] border border-gray-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-pink-500"
              />

              {/* Voice Note Controls */}
              <div className="mt-3 bg-[#0D0D12] border border-white/10 rounded-xl p-3.5">
                {!audioUrl ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-xs text-gray-400">
                      {isRecording ? (
                        <span className="text-red-400 font-semibold animate-pulse">
                          ● Recording... 0:{recordSeconds.toString().padStart(2, "0")} / 0:30
                        </span>
                      ) : (
                        "Prefer speaking? Record up to 30s in Hindi, Marathi, Bengali, or any language."
                      )}
                    </div>

                    {!isRecording ? (
                      <button
                        type="button"
                        onClick={startRecording}
                        className="shrink-0 px-4 py-2 rounded-full bg-pink-500/15 border border-pink-500/40 text-pink-300 text-xs font-semibold hover:bg-pink-500/25 transition"
                      >
                        🎙️ Record Voice Note
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="shrink-0 px-4 py-2 rounded-full bg-red-500 text-white text-xs font-bold hover:bg-red-600 transition"
                      >
                        ■ Stop
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-emerald-400 font-semibold">
                        ✓ Voice Note Recorded ({recordSeconds}s)
                      </span>
                      <button
                        type="button"
                        onClick={clearVoiceNote}
                        className="text-red-400 hover:underline"
                      >
                        Delete &amp; Re-record
                      </button>
                    </div>
                    <audio controls src={audioUrl} className="w-full h-9" />
                  </div>
                )}

                {micError && <p className="text-xs text-red-400 mt-2">{micError}</p>}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] hover:opacity-90 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-pink-500/20 transition"
            >
              {isSubmitting ? "Saving to Supabase Cloud..." : "Submit for Verification"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}