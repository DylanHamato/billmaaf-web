import Link from "next/link";
import LiveImpactBar from "./components/LiveImpactBar";
export default function Home() {
  return (
    <div className="min-h-screen bg-[#0D0D12] text-white font-sans selection:bg-pink-500/30">
      {/* Navbar */}
      <nav className="flex items-center justify-between px-6 py-5 max-w-6xl mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full border border-amber-400/50 bg-amber-400/10 flex items-center justify-center text-amber-400 font-bold text-lg">
            ₹
          </div>
          <div>
            <div className="text-xl font-bold tracking-tight leading-none">
              <span className="text-white">Bill</span>
              <span className="text-amber-300">Maaf</span>
            </div>
            <div className="text-[9px] tracking-widest text-gray-400 uppercase mt-0.5">
              Collective Relief
            </div>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-7 text-sm text-gray-300">
          <Link href="/submit" className="hover:text-white transition">Submit Bill</Link>
          <Link href="/my-bills" className="hover:text-white transition">My Bills</Link>
          <Link href="/creator" className="hover:text-white transition">Creator Portal</Link>
          <Link href="/brand" className="hover:text-white transition">Brand Portal</Link>
          <a href="#how-it-works" className="hover:text-white transition">How it Works</a>
        </div>

        <Link
          href="/my-bills"
          className="px-4 py-1.5 rounded-full border border-pink-400/40 text-xs font-medium text-pink-200 hover:bg-pink-500/10 transition"
        >
          Login / My Bills
        </Link>
      </nav>

      {/* Hero Section */}
      <header className="text-center px-6 pt-12 pb-10 max-w-4xl mx-auto">
        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-tight">
          <span className="bg-gradient-to-r from-amber-200 via-orange-300 to-pink-300 bg-clip-text text-transparent">
            BillMaaf:
          </span>{" "}
          The New Era of Collective Social Impact
        </h1>
        <p className="mt-5 text-gray-400 text-base md:text-lg max-w-2xl mx-auto leading-relaxed">
          A revolutionary swiping platform connecting real-world utility bill relief, corporate sponsorships, and community-driven verification.
        </p>
      </header>
      <LiveImpactBar />
      {/* 3 Portal Cards */}
      <main className="max-w-6xl mx-auto px-6 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Submit or Track a Bill */}
          <div className="bg-[#14141C] border border-purple-500/20 rounded-2xl p-7 flex flex-col justify-between hover:border-pink-500/40 transition shadow-xl">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-sky-500/20 to-amber-500/20 border border-white/10 flex items-center justify-center text-3xl mb-5">
                🧾
              </div>
              <h2 className="text-2xl font-bold mb-1">Submit a Bill</h2>
              <p className="text-sm text-gray-300 font-medium mb-3">
                User: Submit or Track Your Bill
              </p>
              <p className="text-gray-400 text-xs leading-relaxed mb-6">
                Need help with an electricity, water, or gas bill? Submit it for verification, or log in with your phone number to check status.
              </p>

              <div className="space-y-2.5">
                <Link
                  href="/submit"
                  className="block w-full py-3 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] hover:opacity-90 text-white font-semibold text-sm shadow-lg shadow-pink-500/20 transition"
                >
                  Submit My Bill
                </Link>
                <Link
                  href="/my-bills"
                  className="block w-full py-2.5 rounded-full bg-white/5 border border-white/15 hover:bg-white/10 text-amber-200 font-semibold text-xs transition"
                >
                  Track Existing Bill (Phone Login)
                </Link>
              </div>
            </div>

            {/* Mini Social Proof */}
            <div className="mt-6 pt-5 border-t border-white/10">
              <div className="bg-[#1B1B26] rounded-xl p-3 flex items-center gap-3 border border-white/5">
                <div className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0">
                  AR
                </div>
                <div className="text-left">
                  <div className="text-xs font-semibold text-white">User Amit R.</div>
                  <div className="text-[11px] text-amber-300">₹1,240 Electricity Bill</div>
                </div>
              </div>
              <p className="text-[11px] text-gray-400 text-center mt-3">
                Real relief, safe &amp; secure. Paid directly to utility providers.
              </p>
            </div>
          </div>

          {/* Card 2: Creator Portal */}
          <div className="bg-[#14141C] border border-purple-500/20 rounded-2xl p-7 flex flex-col justify-between hover:border-pink-500/40 transition shadow-xl">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-white/10 flex items-center justify-center text-3xl mb-5">
                📢
              </div>
              <h2 className="text-2xl font-bold mb-1">Creator Portal</h2>
              <p className="text-sm text-gray-300 font-medium mb-3">
                Creator: Champion a Cause
              </p>
              <p className="text-gray-400 text-xs leading-relaxed mb-6">
                Help verified users by showcasing their needs to your community using the live swipe deck and clearing bills.
              </p>

              <Link
                href="/creator"
                className="block w-full py-3 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] hover:opacity-90 text-white font-semibold text-sm shadow-lg shadow-pink-500/20 transition"
              >
                Enter Creator Portal
              </Link>
            </div>

            {/* Mini Creator Highlight */}
            <div className="mt-6 pt-5 border-t border-white/10">
              <p className="text-[11px] text-gray-400 text-center mb-3">
                Verified creators unlock special sponsor matching.
              </p>
              <div className="bg-[#1B1B26] rounded-xl p-3 flex items-center gap-3 border border-white/5">
                <div className="w-9 h-9 rounded-full bg-purple-500/20 text-purple-300 flex items-center justify-center text-xs font-bold shrink-0">
                  LIVE
                </div>
                <div className="text-left">
                  <div className="text-xs font-semibold text-white">Swipe Deck Ready</div>
                  <div className="text-[11px] text-gray-400">Clear bills live with followers</div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Brand Portal */}
          <div className="bg-[#14141C] border border-purple-500/20 rounded-2xl p-7 flex flex-col justify-between hover:border-pink-500/40 transition shadow-xl">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-blue-500/20 to-amber-500/20 border border-white/10 flex items-center justify-center text-3xl mb-5">
                🏢
              </div>
              <h2 className="text-2xl font-bold mb-1">Brand Portal</h2>
              <p className="text-sm text-gray-300 font-medium mb-3">
                Brand: Make a Massive Impact
              </p>
              <p className="text-gray-400 text-xs leading-relaxed mb-6">
                Launch targeted relief drops to help thousands of families. Leverage geo-targeting and 100% verified vetting.
              </p>

              <Link
                href="/brand"
                className="block w-full py-3 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] hover:opacity-90 text-white font-semibold text-sm shadow-lg shadow-pink-500/20 transition"
              >
                Brand Portal Access
              </Link>
            </div>

            {/* Mini Brand Logos */}
            <div className="mt-6 pt-5 border-t border-white/10">
              <p className="text-[11px] text-gray-400 text-center mb-3">
                Built for transparent CSR &amp; brand relief drops.
              </p>
              <div className="flex items-center justify-center gap-2">
                <span className="px-3 py-1.5 rounded-full bg-white text-black text-[10px] font-extrabold tracking-tight">
                  D2C Brands
                </span>
                <span className="px-3 py-1.5 rounded-full bg-white text-blue-900 text-[10px] font-extrabold tracking-tight">
                  CSR Teams
                </span>
                <span className="px-3 py-1.5 rounded-full bg-white text-sky-700 text-[10px] font-extrabold tracking-tight">
                  Local Sponsors
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* How It Works Section */}
      <section id="how-it-works" className="bg-[#161722] border-t border-white/5 py-16 px-6">
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold mb-12">How it Works</h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-center">
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-2xl bg-[#1E1F2E] border border-white/10 flex items-center justify-center text-3xl mb-4">
                📲
              </div>
              <h3 className="text-sm font-semibold text-gray-200">
                1. User Submits &amp; Vetting
              </h3>
            </div>

            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-2xl bg-[#1E1F2E] border border-white/10 flex items-center justify-center text-3xl mb-4">
                👆
              </div>
              <h3 className="text-sm font-semibold text-gray-200">
                2. Creator / Brand Sponsors (Swiping &amp; Drops)
              </h3>
            </div>

            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-2xl bg-[#1E1F2E] border border-white/10 flex items-center justify-center text-3xl mb-4">
                🤝
              </div>
              <h3 className="text-sm font-semibold text-gray-200">
                3. Collective Impact (Direct Utility Payout)
              </h3>
            </div>
          </div>

          <div className="mt-12">
            <Link
              href="/submit"
              className="inline-block px-10 py-3.5 rounded-full bg-gradient-to-r from-[#D9468F] to-[#F59E0B] hover:opacity-90 text-white font-bold text-sm shadow-lg shadow-pink-500/20 transition"
            >
              Join the BillMaaf Movement
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}