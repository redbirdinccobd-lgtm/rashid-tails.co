import React, { useCallback, useEffect, useState } from "react";
import {
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Gift,
  LogOut,
  MapPin,
  Printer,
  ShieldCheck,
  Sparkles,
  Star,
  Upload,
  UserCircle2,
  Wallet,
  AlertTriangle,
  Bookmark,
  X,
} from "lucide-react";
import {
  BANGLADESH_LOCATIONS,
  type CommissionRecord,
  type CommissionSettings,
  type MarketplaceBooking,
  type MarketplaceDispute,
  type MarketplaceReview,
  type ReferralRecord,
  type ReferralSettings,
  type TechnicianAvailability,
  type TechnicianProfile,
} from "./marketplaceTypes";
import { TechnicianMembershipCard } from "./TechnicianMembershipCard";

const OFFICIAL_LOGO = "/assets/aistudio/a_clean_modern_glossy_corporate_logo_branding_im_0bb95c00.png";

async function fileToCompressedDataUrl(file: File, maxDim = 960): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(String(reader.result || ""));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => resolve(String(reader.result || ""));
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

interface DashboardPayload {
  role: string;
  user: any;
  technician?: TechnicianProfile | null;
  bookings: MarketplaceBooking[];
  savedTechnicians?: TechnicianProfile[];
  commissions?: CommissionRecord[];
  commissionSettings?: CommissionSettings;
  referrals?: ReferralRecord[];
  rewardWallet?: {
    pendingTk: number;
    approvedTk: number;
    paidTk: number;
  };
  referralSettings?: ReferralSettings;
  reviews: MarketplaceReview[];
  disputes: MarketplaceDispute[];
}

export function MarketplaceUserPortal({
  authToken,
  setAuthToken,
  currentUser,
  setCurrentUser,
  lang,
  onNavigate,
  activeReferralCode,
  onBookmarkChange,
}: {
  authToken: string;
  setAuthToken: (t: string) => void;
  currentUser: any;
  setCurrentUser: (u: any) => void;
  lang: "bn" | "en";
  onNavigate: (path: string) => void;
  activeReferralCode?: string;
  onBookmarkChange?: () => void;
}) {
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regDistrict, setRegDistrict] = useState("Faridpur");
  const [regAddress, setRegAddress] = useState("");
  const [regReferralCode, setRegReferralCode] = useState(activeReferralCode || "");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  const [dashLoading, setDashLoading] = useState(false);
  const [dash, setDash] = useState<DashboardPayload | null>(null);
  const [dashMsg, setDashMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [techTab, setTechTab] = useState<"jobs" | "card" | "earnings" | "profile" | "reviews" | "disputes">("jobs");
  const [custTab, setCustTab] = useState<"bookings" | "saved" | "referrals" | "reviews" | "disputes">("bookings");

  // Quotation form state per booking
  const [quoteBookingId, setQuoteBookingId] = useState<string | null>(null);
  const [quoteLabor, setQuoteLabor] = useState<number>(25000);
  const [quoteMaterials, setQuoteMaterials] = useState<number>(0);
  const [quoteNotes, setQuoteNotes] = useState<string>("");

  // Review modal state
  const [reviewBooking, setReviewBooking] = useState<MarketplaceBooking | null>(null);
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>("");

  // Dispute modal state
  const [disputeBooking, setDisputeBooking] = useState<MarketplaceBooking | null>(null);
  const [disputeReason, setDisputeReason] = useState<string>("");

  // Invoice preview modal
  const [invoiceBooking, setInvoiceBooking] = useState<MarketplaceBooking | null>(null);

  // Technician Profile editor
  const [editAvail, setEditAvail] = useState<TechnicianAvailability>("Available");
  const [editRateSqFt, setEditRateSqFt] = useState<number>(50);
  const [editDailyRate, setEditDailyRate] = useState<number>(1200);
  const [editCoverage, setEditCoverage] = useState<string>("");
  const [editBio, setEditBio] = useState<string>("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Copy helper
  const [copiedRef, setCopiedRef] = useState(false);

  useEffect(() => {
    if (activeReferralCode && !regReferralCode) {
      setRegReferralCode(activeReferralCode);
    }
  }, [activeReferralCode, regReferralCode]);

  const loadDashboard = useCallback(async (token: string) => {
    if (!token) return;
    setDashLoading(true);
    try {
      const res = await fetch("/api/marketplace/my-dashboard", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        if (res.status === 401) {
          sessionStorage.removeItem("rt_erp_token");
          setAuthToken("");
          setCurrentUser(null);
          setDash(null);
        }
        return;
      }
      const data: DashboardPayload = await res.json();
      setDash(data);
      if (data.user) setCurrentUser(data.user);
      if (data.technician) {
        setEditAvail(data.technician.availability || "Available");
        setEditRateSqFt(data.technician.ratePerSqFt || 50);
        setEditDailyRate(data.technician.dailyRate || 1200);
        setEditCoverage((data.technician.coverageAreas || []).join(", "));
        setEditBio(data.technician.bio || "");
      }
    } finally {
      setDashLoading(false);
    }
  }, [setAuthToken, setCurrentUser]);

  useEffect(() => {
    if (authToken) {
      loadDashboard(authToken);
    } else {
      setDash(null);
    }
  }, [authToken, loadDashboard]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "লগইন ব্যর্থ হয়েছে।");
      } else {
        sessionStorage.setItem("rt_erp_token", data.token);
        setAuthToken(data.token);
        setCurrentUser(data.user);
        await loadDashboard(data.token);
      }
    } catch {
      setAuthError("সার্ভার সংযোগে ত্রুটি হয়েছে।");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegisterCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    try {
      const res = await fetch("/api/marketplace/auth/register-customer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName,
          phone: regPhone,
          email: regEmail,
          password,
          district: regDistrict,
          address: regAddress,
          referralCode: regReferralCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "নিবন্ধন করা যায়নি।");
      } else {
        sessionStorage.setItem("rt_erp_token", data.token);
        setAuthToken(data.token);
        setCurrentUser(data.user);
        await loadDashboard(data.token);
      }
    } catch {
      setAuthError("নেটওয়ার্ক ত্রুটি, আবার চেষ্টা করুন।");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
      });
    } catch {
      // ignore
    }
    sessionStorage.removeItem("rt_erp_token");
    setAuthToken("");
    setCurrentUser(null);
    setDash(null);
  };

  const updateBookingAction = async (
    bookingId: string,
    payload: {
      action: "submit_quotation" | "approve_quotation" | "start_job" | "complete_job" | "cancel";
      quotationLaborTk?: number;
      quotationMaterialsTk?: number;
      quotationNotes?: string;
    }
  ) => {
    setDashMsg(null);
    const res = await fetch(`/api/marketplace/bookings/${encodeURIComponent(bookingId)}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setDashMsg({ type: "error", text: data.error || "অপারেশন সম্পন্ন করা যায়নি।" });
    } else {
      setDashMsg({ type: "success", text: `বুকিং (${bookingId}) হালনাগাদ হয়েছে!` });
      setQuoteBookingId(null);
      await loadDashboard(authToken);
    }
  };

  const handleSaveTechProfile = async (e: React.FormEvent, newPortfolioDataUrl?: string) => {
    e.preventDefault();
    setSavingProfile(true);
    setDashMsg(null);
    try {
      const res = await fetch("/api/marketplace/technicians/me", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          availability: editAvail,
          ratePerSqFt: editRateSqFt,
          dailyRate: editDailyRate,
          coverageAreas: editCoverage,
          bio: editBio,
          ...(newPortfolioDataUrl ? { newPortfolioDataUrl } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDashMsg({ type: "error", text: data.error || "প্রোফাইল আপডেট ব্যর্থ।" });
      } else {
        setDashMsg({ type: "success", text: "মিস্ত্রি প্রোফাইল ও কাজের অবস্থা সফলভাবে সংরক্ষিত হয়েছে!" });
        await loadDashboard(authToken);
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUploadTechPortfolio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToCompressedDataUrl(file, 960);
    await handleSaveTechProfile({ preventDefault: () => {} } as React.FormEvent, dataUrl);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewBooking) return;
    setDashMsg(null);
    const res = await fetch("/api/marketplace/reviews", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        bookingId: reviewBooking.id,
        rating: reviewRating,
        comment: reviewComment,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setDashMsg({ type: "error", text: data.error || "রিভিউ জমা হয়নি।" });
    } else {
      setDashMsg({ type: "success", text: "ধন্যবাদ! আপনার যাচাইকৃত রিভিউ প্রকাশিত হয়েছে।" });
      setReviewBooking(null);
      setReviewComment("");
      await loadDashboard(authToken);
    }
  };

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeBooking) return;
    setDashMsg(null);
    const res = await fetch("/api/marketplace/disputes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        bookingId: disputeBooking.id,
        reason: disputeReason,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setDashMsg({ type: "error", text: data.error || "অভিযোগ পাঠানো যায়নি।" });
    } else {
      setDashMsg({ type: "success", text: `অভিযোগ (${data.dispute?.id}) অ্যাডমিন রিভিউতে পাঠানো হয়েছে।` });
      setDisputeBooking(null);
      setDisputeReason("");
      await loadDashboard(authToken);
    }
  };

  const handleRemoveSaved = async (techId: string) => {
    await fetch("/api/marketplace/saved-technicians", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ technicianId: techId }),
    });
    if (onBookmarkChange) onBookmarkChange();
    await loadDashboard(authToken);
  };

  // 1. UNAUTHENTICATED VIEW
  if (!authToken || !currentUser) {
    return (
      <section className="max-w-4xl mx-auto px-4 py-12 space-y-6">
        <div className="surface-multilayer border border-[#D9B66F]/45 rounded-2xl p-6 md:p-8 shadow-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div className="flex items-center gap-3">
              <img src={OFFICIAL_LOGO} alt="Rashid Tiles" className="w-12 h-12 object-contain rounded-xl border border-[#D9B66F]/60 bg-[#080E1C] p-0.5" />
              <div>
                <h1 className="text-xl md:text-2xl font-bold text-white">
                  {lang === "bn" ? "গ্রাহক ও মিস্ত্রি পোর্টাল" : "Customer & Technician Portal"}
                </h1>
                <p className="text-xs text-[#D9B66F]">
                  {lang === "bn"
                    ? "আপনার বুকিং, কোটেশন, রেফারেল বোনাস এবং ভেরিফায়েড মেম্বারশিপ কার্ড পরিচালনা করুন"
                    : "Manage your bookings, quotations, referral rewards & digital membership card"}
                </p>
              </div>
            </div>

            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthError("");
                }}
                className={`px-4 py-2 rounded-lg font-bold ${
                  authMode === "login"
                    ? "bg-[#C49336] text-[#090E1A]"
                    : "bg-[#091120] text-slate-300 border border-white/15"
                }`}
              >
                {lang === "bn" ? "লগইন" : "Sign In"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("register");
                  setAuthError("");
                }}
                className={`px-4 py-2 rounded-lg font-bold ${
                  authMode === "register"
                    ? "bg-[#C49336] text-[#090E1A]"
                    : "bg-[#091120] text-slate-300 border border-white/15"
                }`}
              >
                {lang === "bn" ? "নতুন গ্রাহক অ্যাকাউন্ট" : "Customer Sign Up"}
              </button>
            </div>
          </div>

          {authError && (
            <div className="p-3 bg-red-950/75 border border-red-500/45 rounded-xl text-xs text-red-200">{authError}</div>
          )}

          {authMode === "login" ? (
            <form onSubmit={handleLogin} className="space-y-4 text-xs max-w-md mx-auto">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  {lang === "bn" ? "মোবাইল নম্বর বা ইমেইল *" : "Mobile Number or Email *"}
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="+88017... or email@example.com"
                  className="w-full px-3.5 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular focus:border-[#D9B66F] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  {lang === "bn" ? "পাসওয়ার্ড *" : "Password *"}
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white focus:border-[#D9B66F] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-2.5 bg-[#C49336] hover:bg-[#D9B66F] disabled:opacity-50 text-[#090E1A] font-bold text-sm rounded-xl"
              >
                {authBusy ? "যাচাই হচ্ছে..." : lang === "bn" ? "পোর্টালে প্রবেশ করুন" : "Sign In to Portal"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterCustomer} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">আপনার নাম *</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="যেমন: নাজমুল হুদা"
                    className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">মোবাইল নম্বর *</label>
                  <input
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+88018..."
                    className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">ইমেইল (ঐচ্ছিক)</label>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">জেলা</label>
                  <select
                    value={regDistrict}
                    onChange={(e) => setRegDistrict(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
                  >
                    {Object.entries(BANGLADESH_LOCATIONS).map(([d, m]) => (
                      <option key={d} value={d}>
                        {m.bn} ({d})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#D9B66F] font-semibold mb-1">রেফারেল কোড (যদি থাকে)</label>
                  <input
                    type="text"
                    value={regReferralCode}
                    onChange={(e) => setRegReferralCode(e.target.value.toUpperCase())}
                    placeholder="RTS-REF-XXXXXX"
                    className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">ঠিকানা (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
                />
              </div>
              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-2.5 bg-[#C49336] hover:bg-[#D9B66F] disabled:opacity-50 text-[#090E1A] font-bold text-sm rounded-xl"
              >
                {authBusy ? "অ্যাকাউন্ট তৈরি হচ্ছে..." : lang === "bn" ? "ফ্রি গ্রাহক অ্যাকাউন্ট খুলুন" : "Create Customer Account"}
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-slate-300">
              {lang === "bn"
                ? "আপনি কি পেশাদার টাইল মিস্ত্রি হিসেবে যোগ দিতে চান?"
                : "Are you a skilled tile craftsman looking to join our network?"}
            </span>
            <button
              type="button"
              onClick={() => onNavigate("/technician-register")}
              className="px-4 py-2 bg-[#102B4E] hover:bg-[#173B6B] border border-[#D9B66F]/45 text-[#D9B66F] font-bold rounded-lg"
            >
              {lang === "bn" ? "মিস্ত্রি হিসেবে আবেদন করুন →" : "Register as a Technician →"}
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Internal staff logged into /portal notice
  const isInternalStaff = ["Owner", "Manager", "Accountant", "Project Supervisor", "Permanent Employee"].includes(
    currentUser.role
  );

  if (isInternalStaff && dash?.role !== "Customer" && dash?.role !== "Technician") {
    return (
      <section className="max-w-3xl mx-auto px-4 py-12">
        <div className="surface-multilayer border border-[#D9B66F]/45 rounded-2xl p-6 md:p-8 space-y-4">
          <h2 className="text-xl font-bold text-white">
            {currentUser.name} ({currentUser.role})
          </h2>
          <p className="text-xs text-slate-300">
            আপনি অভ্যন্তরীণ ERP স্টাফ হিসেবে লগইন আছেন। সম্পূর্ণ কোম্পানি ম্যানেজমেন্ট, মিস্ত্রি ভেরিফিকেশন, কমিশন ও রেফারেল কন্ট্রোলের জন্য প্রাইভেট ERP পোর্টালে যান।
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate("/rt-admin")}
              className="px-5 py-2.5 bg-[#C49336] text-[#090E1A] text-xs font-bold rounded-xl"
            >
              প্রাইভেট ERP ও অ্যাডমিন প্যানেলে যান
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2.5 bg-red-950/70 text-red-200 text-xs font-semibold rounded-xl border border-red-800/40"
            >
              লগআউট করুন
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (dashLoading && !dash) {
    return (
      <section className="max-w-6xl mx-auto px-4 py-16 text-center text-sm text-slate-300">
        {lang === "bn" ? "ড্যাশবোর্ড লোড হচ্ছে..." : "Loading your dashboard..."}
      </section>
    );
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "https://www.rashidtiles.com";

  // ==========================================
  // 2. TECHNICIAN PORTAL DASHBOARD
  // ==========================================
  if (dash?.role === "Technician") {
    const tech = dash.technician;
    const commissions = dash.commissions || [];
    const totalGrossLabor = commissions.reduce((s, c) => s + (Number(c.laborAmountTk) || 0), 0);
    const totalCommission = commissions
      .filter((c) => c.status !== "Voided")
      .reduce((s, c) => s + (Number(c.companyCommissionTk) || 0), 0);
    const totalNetEarned = commissions
      .filter((c) => c.status !== "Voided")
      .reduce((s, c) => s + (Number(c.technicianNetPayoutTk) || 0), 0);

    return (
      <section className="max-w-7xl mx-auto px-4 md:px-6 py-8 space-y-6">
        {/* Top Portal Header */}
        <div className="surface-multilayer border border-[#D9B66F]/40 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {tech?.photoUrl && (
              <img
                src={tech.photoUrl}
                alt={tech.fullName}
                className="w-14 h-14 rounded-xl object-cover object-top border-2 border-[#D9B66F]"
              />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg md:text-xl font-bold text-white">{tech?.fullNameBn || currentUser.name}</h1>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    tech?.verificationStatus === "Approved"
                      ? "bg-emerald-950 text-emerald-300 border border-emerald-500/40"
                      : "bg-amber-950 text-amber-300 border border-amber-500/40"
                  }`}
                >
                  {tech?.verificationStatus || "Pending Verification"}
                </span>
              </div>
              <div className="text-xs text-slate-300 mt-0.5 font-mono-tabular">
                {tech?.membershipId ? `Card ID: ${tech.membershipId} · ` : ""}
                {tech?.district} · Rating {tech?.ratingAverage || "New"}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => loadDashboard(authToken)}
              className="px-3.5 py-2 bg-[#102B4E] hover:bg-[#173B6B] text-white rounded-xl border border-white/15"
            >
              রিফ্রেশ
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-2 bg-red-950/70 hover:bg-red-900 text-red-200 rounded-xl border border-red-800/40 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>লগআউট</span>
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="surface-multilayer border border-white/10 rounded-xl p-4">
            <div className="text-slate-400">মোট অ্যাসাইনকৃত কাজ</div>
            <div className="text-2xl font-bold text-white font-mono-tabular mt-1">{dash.bookings.length}টি</div>
          </div>
          <div className="surface-multilayer border border-white/10 rounded-xl p-4">
            <div className="text-slate-400">মোট লেবার ভ্যালু</div>
            <div className="text-2xl font-bold text-white font-mono-tabular mt-1">৳ {totalGrossLabor.toLocaleString()}</div>
          </div>
          <div className="surface-multilayer border border-white/10 rounded-xl p-4">
            <div className="text-slate-400">কোম্পানি সার্ভিস কমিশন</div>
            <div className="text-2xl font-bold text-[#D9B66F] font-mono-tabular mt-1">৳ {totalCommission.toLocaleString()}</div>
          </div>
          <div className="surface-multilayer border border-white/10 rounded-xl p-4">
            <div className="text-slate-400">নিট মিস্ত্রি আয় (Net)</div>
            <div className="text-2xl font-bold text-emerald-300 font-mono-tabular mt-1">৳ {totalNetEarned.toLocaleString()}</div>
          </div>
        </div>

        {dashMsg && (
          <div
            className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between ${
              dashMsg.type === "success"
                ? "bg-emerald-950/75 border border-emerald-500/45 text-emerald-200"
                : "bg-red-950/75 border border-red-500/45 text-red-200"
            }`}
          >
            <span>{dashMsg.text}</span>
            <button type="button" onClick={() => setDashMsg(null)}>✕</button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            { id: "jobs", label: `কাজের বুকিং ও কোটেশন (${dash.bookings.length})`, icon: Briefcase },
            { id: "card", label: "ডিজিটাল মেম্বারশিপ কার্ড (QR)", icon: ShieldCheck },
            { id: "earnings", label: `আয় ও কমিশন লেজার (${commissions.length})`, icon: Wallet },
            { id: "profile", label: "প্রোফাইল ও কাজের অবস্থা", icon: UserCircle2 },
            { id: "reviews", label: `রিভিউ (${dash.reviews.length})`, icon: Star },
            { id: "disputes", label: `অভিযোগ / সাপোর্ট (${dash.disputes.length})`, icon: AlertTriangle },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTechTab(t.id as any)}
              className={`px-3.5 py-2.5 rounded-xl font-semibold inline-flex items-center gap-1.5 border ${
                techTab === t.id
                  ? "bg-[#C49336] text-[#090E1A] border-[#C49336]"
                  : "bg-[#091120] text-slate-300 border-white/10 hover:text-white"
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Sub-tab: Jobs */}
        {techTab === "jobs" && (
          <div className="space-y-4">
            {dash.bookings.length === 0 ? (
              <div className="surface-multilayer border border-white/10 rounded-xl p-8 text-center text-xs text-slate-300">
                এখনো কোনো বুকিং অ্যাসাইন করা হয়নি। প্রোফাইলে আপনার Availability “Available” রাখুন এবং পোর্টফোলিও ছবি আপডেট করুন।
              </div>
            ) : (
              dash.bookings.map((bk) => (
                <div key={bk.id} className="surface-multilayer border border-white/10 rounded-2xl p-5 space-y-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
                    <div>
                      <div className="font-mono-tabular font-bold text-[#D9B66F]">{bk.id} · {bk.category}</div>
                      <h3 className="text-base font-bold text-white mt-0.5">
                        {bk.customerName} — {bk.estimatedAreaSqFt} বর্গফুট ({bk.propertyType})
                      </h3>
                      <div className="text-slate-300 mt-1 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#D9B66F]" />
                        <span>{bk.serviceAddress}, {bk.upazila}, {bk.district} · ফোনে যোগাযোগ: {bk.customerPhone}</span>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#102B4E] border border-[#D9B66F]/40 text-[#D9B66F] font-bold">
                      {bk.status}
                    </span>
                  </div>

                  {bk.description && <p className="text-slate-300">{bk.description}</p>}

                  {bk.quotationTotalTk ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#091120] p-3.5 rounded-xl border border-white/10 font-mono-tabular">
                      <div>
                        <span className="text-slate-400 block">লেবার কোটেশন</span>
                        <strong className="text-white">৳ {Number(bk.quotationLaborTk || 0).toLocaleString()}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">ম্যাটেরিয়াল (যদি থাকে)</span>
                        <strong className="text-white">৳ {Number(bk.quotationMaterialsTk || 0).toLocaleString()}</strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">মোট কোটেশন</span>
                        <strong className="text-[#D9B66F]">৳ {Number(bk.quotationTotalTk || 0).toLocaleString()}</strong>
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {["New Request", "Pending Review", "Technician Assigned", "Quotation Submitted"].includes(bk.status) && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuoteBookingId(bk.id);
                          setQuoteLabor(bk.quotationLaborTk || Math.round(bk.estimatedAreaSqFt * (tech?.ratePerSqFt || 50)));
                          setQuoteMaterials(bk.quotationMaterialsTk || 0);
                          setQuoteNotes(bk.quotationNotes || "");
                        }}
                        className="px-4 py-2 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] font-bold rounded-lg"
                      >
                        কোটেশন পাঠান / আপডেট করুন
                      </button>
                    )}
                    {bk.status === "Confirmed" && (
                      <button
                        type="button"
                        onClick={() => updateBookingAction(bk.id, { action: "start_job" })}
                        className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-lg"
                      >
                        কাজ শুরু করুন (Start Job)
                      </button>
                    )}
                    {bk.status === "In Progress" && (
                      <button
                        type="button"
                        onClick={() => updateBookingAction(bk.id, { action: "complete_job" })}
                        className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg"
                      >
                        কাজ সম্পন্ন হিসেবে চিহ্নিত করুন
                      </button>
                    )}
                    {bk.status !== "Cancelled" && bk.status !== "Disputed" && (
                      <button
                        type="button"
                        onClick={() => setDisputeBooking(bk)}
                        className="px-3.5 py-2 bg-[#091120] border border-red-500/40 text-red-200 rounded-lg"
                      >
                        সমস্যা জানান (Dispute)
                      </button>
                    )}
                  </div>

                  {quoteBookingId === bk.id && (
                    <div className="bg-[#091120] border border-[#D9B66F]/45 rounded-xl p-4 space-y-3">
                      <div className="font-bold text-[#D9B66F]">স্বচ্ছ কোটেশন জমা দিন ({bk.id})</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-slate-300 mb-1">লেবার মজুরি (৳) *</label>
                          <input
                            type="number"
                            min={500}
                            value={quoteLabor}
                            onChange={(e) => setQuoteLabor(Number(e.target.value) || 0)}
                            className="w-full px-3 py-2 bg-[#0E182B] border border-white/15 rounded-lg text-white font-mono-tabular"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-300 mb-1">ম্যাটেরিয়াল খরচ (৳, না থাকলে ০)</label>
                          <input
                            type="number"
                            min={0}
                            value={quoteMaterials}
                            onChange={(e) => setQuoteMaterials(Number(e.target.value) || 0)}
                            className="w-full px-3 py-2 bg-[#0E182B] border border-white/15 rounded-lg text-white font-mono-tabular"
                          />
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={quoteNotes}
                        onChange={(e) => setQuoteNotes(e.target.value)}
                        placeholder="সময়সীমা ও কাজের শর্ত লিখুন..."
                        className="w-full px-3 py-2 bg-[#0E182B] border border-white/15 rounded-lg text-white"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateBookingAction(bk.id, {
                              action: "submit_quotation",
                              quotationLaborTk: quoteLabor,
                              quotationMaterialsTk: quoteMaterials,
                              quotationNotes: quoteNotes,
                            })
                          }
                          className="px-4 py-2 bg-emerald-700 text-white font-bold rounded-lg"
                        >
                          গ্রাহকের কাছে কোটেশন পাঠান
                        </button>
                        <button
                          type="button"
                          onClick={() => setQuoteBookingId(null)}
                          className="px-4 py-2 bg-slate-800 text-slate-200 rounded-lg"
                        >
                          বাতিল
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* Sub-tab: Membership Card */}
        {techTab === "card" && tech && (
          <div className="surface-multilayer border border-white/10 rounded-2xl p-6 space-y-4">
            <TechnicianMembershipCard technician={tech} lang={lang} onNavigate={onNavigate} />
          </div>
        )}

        {/* Sub-tab: Earnings & Commission Ledger */}
        {techTab === "earnings" && (
          <div className="surface-multilayer border border-white/10 rounded-2xl p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">আয় ও স্বচ্ছ কমিশন হিসাব (Earnings & Commission Ledger)</h3>
                <p className="text-slate-300">
                  রেফারেল বোনাস কোম্পানির বাজেট থেকে দেওয়া হয় — আপনার লেবার আয় থেকে কখনোই রেফারেল বোনাস কাটা হয় না।
                </p>
              </div>
              <span className="font-mono-tabular text-[#D9B66F] font-semibold">
                Standard Rate: {dash.commissionSettings?.marketplacePercent ?? 10}% on completed labor
              </span>
            </div>

            {commissions.length === 0 ? (
              <p className="text-slate-400">কাজ সম্পন্ন হলে স্বয়ংক্রিয়ভাবে কমিশন ও নিট আয়ের হিসাব এখানে দেখা যাবে।</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/15 text-slate-400">
                      <th className="py-2 pr-3">ID / Booking</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 pr-3 text-right">Gross Labor</th>
                      <th className="py-2 pr-3 text-right">Rate</th>
                      <th className="py-2 pr-3 text-right">Commission</th>
                      <th className="py-2 pr-3 text-right">Net Payout</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-tabular">
                    {commissions.map((c) => (
                      <tr key={c.id} className="border-b border-white/5">
                        <td className="py-2.5 pr-3 font-bold text-white">{c.id} ({c.bookingId})</td>
                        <td className="py-2.5 pr-3 text-slate-300">{c.category}</td>
                        <td className="py-2.5 pr-3 text-right text-white">৳{Number(c.laborAmountTk).toLocaleString()}</td>
                        <td className="py-2.5 pr-3 text-right text-slate-300">{c.commissionRatePercent}%</td>
                        <td className="py-2.5 pr-3 text-right text-[#D9B66F]">৳{Number(c.companyCommissionTk).toLocaleString()}</td>
                        <td className="py-2.5 pr-3 text-right font-bold text-emerald-300">৳{Number(c.technicianNetPayoutTk).toLocaleString()}</td>
                        <td className="py-2.5">{c.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Sub-tab: Profile & Portfolio Editor */}
        {techTab === "profile" && (
          <div className="surface-multilayer border border-white/10 rounded-2xl p-6 space-y-5 text-xs">
            <h3 className="text-base font-bold text-[#D9B66F]">প্রোফাইল, কাজের রেট ও পোর্টফোলিও আপডেট</h3>
            <form onSubmit={(e) => handleSaveTechProfile(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">কাজের অবস্থা (Availability)</label>
                  <select
                    value={editAvail}
                    onChange={(e) => setEditAvail(e.target.value as TechnicianAvailability)}
                    className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
                  >
                    <option value="Available">Available (কাজের জন্য প্রস্তুত)</option>
                    <option value="Busy">Busy (কাজে ব্যস্ত)</option>
                    <option value="On Leave">On Leave (ছুটিতে)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">রেট / বর্গফুট (৳)</label>
                  <input
                    type="number"
                    min={15}
                    value={editRateSqFt}
                    onChange={(e) => setEditRateSqFt(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">দৈনিক মজুরি (৳)</label>
                  <input
                    type="number"
                    min={300}
                    value={editDailyRate}
                    onChange={(e) => setEditDailyRate(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">সার্ভিস এলাকা (কমা দিয়ে)</label>
                <input
                  type="text"
                  value={editCoverage}
                  onChange={(e) => setEditCoverage(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">বায়ো / অভিজ্ঞতার বিবরণ</label>
                <textarea
                  rows={3}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="px-4 py-2 bg-[#102B4E] hover:bg-[#173B6B] text-white rounded-lg border border-[#D9B66F]/40 cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-[#D9B66F]" />
                  <span>নতুন কাজের ছবি যোগ করুন</span>
                  <input type="file" accept="image/*" onChange={handleUploadTechPortfolio} className="hidden" />
                </label>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] font-bold rounded-xl"
                >
                  {savingProfile ? "সংরক্ষণ হচ্ছে..." : "প্রোফাইল সেভ করুন"}
                </button>
              </div>
            </form>

            {tech?.portfolioPhotos && tech.portfolioPhotos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {tech.portfolioPhotos.map((src, i) => (
                  <img key={i} src={src} alt="Work" className="w-full h-28 object-cover rounded-xl border border-white/10" />
                ))}
              </div>
            )}
          </div>
        )}

        {techTab === "reviews" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {dash.reviews.length === 0 ? (
              <div className="surface-multilayer border border-white/10 rounded-xl p-6 text-slate-400">এখনো কোনো রিভিউ আসেনি।</div>
            ) : (
              dash.reviews.map((r) => (
                <div key={r.id} className="surface-multilayer border border-white/10 rounded-xl p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <strong className="text-white">{r.customerName}</strong>
                    <span className="text-amber-300 font-bold font-mono-tabular">★ {r.rating}.0</span>
                  </div>
                  <p className="text-slate-300">{r.comment}</p>
                  <div className="text-[11px] text-slate-400">{r.category} · {r.createdAt}</div>
                </div>
              ))
            )}
          </div>
        )}

        {techTab === "disputes" && (
          <div className="space-y-3 text-xs">
            {dash.disputes.length === 0 ? (
              <div className="surface-multilayer border border-white/10 rounded-xl p-6 text-slate-400">কোনো চলমান অভিযোগ নেই।</div>
            ) : (
              dash.disputes.map((d) => (
                <div key={d.id} className="surface-multilayer border border-red-500/30 rounded-xl p-4 space-y-1">
                  <div className="flex justify-between font-bold">
                    <span className="text-white">{d.id} · Booking {d.bookingId}</span>
                    <span className="text-amber-300">{d.status}</span>
                  </div>
                  <p className="text-slate-300">{d.reason}</p>
                  {d.resolutionNotes && <p className="text-emerald-300">অ্যাডমিন সমাধান: {d.resolutionNotes}</p>}
                </div>
              ))
            )}
          </div>
        )}

        {disputeBooking && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <form onSubmit={handleSubmitDispute} className="surface-multilayer border border-red-500/40 rounded-2xl max-w-md w-full p-6 space-y-4 text-xs">
              <div className="flex justify-between items-center">
                <h3 className="text-base font-bold text-white">সমস্যা / ডিসপিউট জানান ({disputeBooking.id})</h3>
                <button type="button" onClick={() => setDisputeBooking(null)}><X className="w-4 h-4 text-slate-400" /></button>
              </div>
              <textarea
                required
                rows={4}
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="সমস্যার বিস্তারিত বিবরণ লিখুন..."
                className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
              />
              <button type="submit" className="w-full py-2.5 bg-red-600 text-white font-bold rounded-lg">অ্যাডমিনকে পাঠান</button>
            </form>
          </div>
        )}
      </section>
    );
  }

  // ==========================================
  // 3. CUSTOMER PORTAL DASHBOARD
  // ==========================================
  const wallet = dash?.rewardWallet || { pendingTk: 0, approvedTk: 0, paidTk: 0 };
  const referrals = dash?.referrals || [];
  const savedTechs = dash?.savedTechnicians || [];
  const myRefCode = dash?.user?.referralCode || currentUser?.referralCode || "RTS-REF-NAZMUL";
  const myRefLink = `${origin}/ref/${myRefCode}`;

  const handleCopyRef = () => {
    navigator.clipboard?.writeText?.(myRefLink);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  return (
    <section className="max-w-7xl mx-auto px-4 md:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="no-print surface-multilayer border border-[#D9B66F]/40 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#102B4E] border border-[#D9B66F]/60 flex items-center justify-center text-[#D9B66F] font-bold text-lg">
            {(currentUser.name || "C").charAt(0)}
          </div>
          <div>
            <h1 className="text-lg md:text-xl font-bold text-white">{currentUser.name}</h1>
            <div className="text-xs text-slate-300 font-mono-tabular">
              {currentUser.phone} · Code: <strong className="text-[#D9B66F]">{myRefCode}</strong>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => onNavigate("/booking")}
            className="px-4 py-2 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] font-bold rounded-xl inline-flex items-center gap-1.5"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>নতুন বুকিং দিন</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3.5 py-2 bg-red-950/70 text-red-200 rounded-xl border border-red-800/40 inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>লগআউট</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="no-print grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="surface-multilayer border border-white/10 rounded-xl p-4">
          <div className="text-slate-400">আমার মোট বুকিং</div>
          <div className="text-2xl font-bold text-white font-mono-tabular mt-1">{dash?.bookings?.length || 0}টি</div>
        </div>
        <div className="surface-multilayer border border-white/10 rounded-xl p-4">
          <div className="text-slate-400">সেভ করা মিস্ত্রি</div>
          <div className="text-2xl font-bold text-[#D9B66F] font-mono-tabular mt-1">{savedTechs.length} জন</div>
        </div>
        <div className="surface-multilayer border border-white/10 rounded-xl p-4">
          <div className="text-slate-400">অপেক্ষমাণ / অনুমোদিত বোনাস</div>
          <div className="text-2xl font-bold text-amber-300 font-mono-tabular mt-1">
            ৳ {(wallet.pendingTk + wallet.approvedTk).toLocaleString()}
          </div>
        </div>
        <div className="surface-multilayer border border-white/10 rounded-xl p-4">
          <div className="text-slate-400">মোট প্রাপ্ত রেফারেল বোনাস</div>
          <div className="text-2xl font-bold text-emerald-300 font-mono-tabular mt-1">
            ৳ {wallet.paidTk.toLocaleString()}
          </div>
        </div>
      </div>

      {dashMsg && (
        <div
          className={`no-print p-3 rounded-xl text-xs font-semibold flex items-center justify-between ${
            dashMsg.type === "success"
              ? "bg-emerald-950/75 border border-emerald-500/45 text-emerald-200"
              : "bg-red-950/75 border border-red-500/45 text-red-200"
          }`}
        >
          <span>{dashMsg.text}</span>
          <button type="button" onClick={() => setDashMsg(null)}>✕</button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="no-print flex flex-wrap gap-2 text-xs">
        {[
          { id: "bookings", label: `আমার বুকিং ও কোটেশন (${dash?.bookings?.length || 0})`, icon: FileText },
          { id: "referrals", label: `রেফারেল ও রিওয়ার্ড ওয়ালেট (${referrals.length})`, icon: Gift },
          { id: "saved", label: `সেভ করা মিস্ত্রি (${savedTechs.length})`, icon: Bookmark },
          { id: "reviews", label: `আমার রিভিউ (${dash?.reviews?.length || 0})`, icon: Star },
          { id: "disputes", label: `অভিযোগ / সহায়তা (${dash?.disputes?.length || 0})`, icon: AlertTriangle },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setCustTab(t.id as any)}
            className={`px-3.5 py-2.5 rounded-xl font-semibold inline-flex items-center gap-1.5 border ${
              custTab === t.id
                ? "bg-[#C49336] text-[#090E1A] border-[#C49336]"
                : "bg-[#091120] text-slate-300 border-white/10 hover:text-white"
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Customer Sub-tab: Bookings */}
      {custTab === "bookings" && (
        <div className="no-print space-y-4">
          {(dash?.bookings || []).length === 0 ? (
            <div className="surface-multilayer border border-white/10 rounded-xl p-8 text-center text-xs text-slate-300 space-y-3">
              <p>আপনি এখনো কোনো টাইলসের কাজের বুকিং দেননি।</p>
              <button
                type="button"
                onClick={() => onNavigate("/technicians")}
                className="px-4 py-2 bg-[#C49336] text-[#090E1A] font-bold rounded-lg"
              >
                ভেরিফায়েড মিস্ত্রি খুঁজুন
              </button>
            </div>
          ) : (
            (dash?.bookings || []).map((bk) => (
              <div key={bk.id} className="surface-multilayer border border-white/10 rounded-2xl p-5 space-y-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <div className="font-mono-tabular font-bold text-[#D9B66F]">
                      {bk.id} · {bk.category} · {bk.estimatedAreaSqFt} sq.ft.
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      মিস্ত্রি: {bk.assignedTechnicianName || "অ্যাডমিন মিস্ত্রি নির্ধারণ করছেন"}
                    </div>
                    <div className="text-slate-300 mt-0.5">{bk.serviceAddress}, {bk.upazila}, {bk.district}</div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#102B4E] border border-[#D9B66F]/40 text-[#D9B66F] font-bold">
                    {bk.status}
                  </span>
                </div>

                {bk.quotationTotalTk ? (
                  <div className="bg-[#091120] p-3.5 rounded-xl border border-white/10 flex flex-wrap items-center justify-between gap-4 font-mono-tabular">
                    <div>
                      <span className="text-slate-400">লেবার:</span> <strong className="text-white">৳{Number(bk.quotationLaborTk || 0).toLocaleString()}</strong> ·{" "}
                      <span className="text-slate-400">ম্যাটেরিয়াল:</span> <strong className="text-white">৳{Number(bk.quotationMaterialsTk || 0).toLocaleString()}</strong>
                    </div>
                    <div className="text-[#D9B66F] font-bold text-sm">
                      মোট: ৳{Number(bk.quotationTotalTk || 0).toLocaleString()}
                    </div>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-2">
                  {["Quotation Submitted", "Awaiting Customer Approval"].includes(bk.status) && (
                    <button
                      type="button"
                      onClick={() => updateBookingAction(bk.id, { action: "approve_quotation" })}
                      className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg"
                    >
                      কোটেশন অনুমোদন করুন (Approve)
                    </button>
                  )}
                  {bk.status === "In Progress" && (
                    <button
                      type="button"
                      onClick={() => updateBookingAction(bk.id, { action: "complete_job" })}
                      className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg"
                    >
                      কাজ সম্পন্ন নিশ্চিত করুন
                    </button>
                  )}
                  {bk.status === "Completed" && !bk.reviewSubmitted && (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewBooking(bk);
                        setReviewRating(5);
                        setReviewComment("");
                      }}
                      className="px-4 py-2 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] font-bold rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Star className="w-3.5 h-3.5" />
                      <span>রিভিউ ও রেটিং দিন</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setInvoiceBooking(bk)}
                    className="px-3.5 py-2 bg-[#102B4E] hover:bg-[#173B6B] text-white font-semibold rounded-lg border border-white/15 inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#D9B66F]" />
                    <span>রসিদ / Invoice PDF</span>
                  </button>
                  {["New Request", "Pending Review", "Technician Assigned", "Awaiting Customer Approval"].includes(bk.status) && (
                    <button
                      type="button"
                      onClick={() => updateBookingAction(bk.id, { action: "cancel" })}
                      className="px-3.5 py-2 bg-[#091120] border border-white/15 text-slate-300 rounded-lg"
                    >
                      বুকিং বাতিল করুন
                    </button>
                  )}
                  {bk.status !== "Cancelled" && bk.status !== "Disputed" && (
                    <button
                      type="button"
                      onClick={() => setDisputeBooking(bk)}
                      className="px-3.5 py-2 bg-[#091120] border border-red-500/40 text-red-200 rounded-lg"
                    >
                      অভিযোগ জানান
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Customer Sub-tab: Referrals & Reward Wallet */}
      {custTab === "referrals" && (
        <div className="no-print space-y-5 text-xs">
          <div className="surface-multilayer border border-[#D9B66F]/45 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#D9B66F]">আপনার ব্যক্তিগত রেফারেল লিংক ও কৃতজ্ঞতা বোনাস ওয়ালেট</h3>
                <p className="text-slate-300 mt-0.5">
                  পরিচিত কেউ আপনার লিংক ব্যবহার করে কাজ সম্পন্ন করলে কোম্পানি কৃতজ্ঞতা বোনাস দেবে (মিস্ত্রির মজুরি থেকে কোনো টাকা কাটা হয় না)।
                </p>
              </div>
              <span className="font-mono-tabular px-3 py-1 bg-emerald-950 text-emerald-300 rounded-full border border-emerald-500/40">
                Single-Tier Appreciation Bonus
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 px-4 py-2.5 bg-[#091120] border border-white/15 rounded-xl font-mono-tabular text-white flex items-center justify-between gap-2 overflow-x-auto">
                <span>{myRefLink}</span>
                <strong className="text-[#D9B66F]">{myRefCode}</strong>
              </div>
              <button
                type="button"
                onClick={handleCopyRef}
                className="px-4 py-2.5 bg-[#C49336] text-[#090E1A] font-bold rounded-xl inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                {copiedRef ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedRef ? "কপি হয়েছে!" : "লিংক কপি করুন"}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-[#091120] p-3.5 rounded-xl border border-white/10">
                <div className="text-slate-400">Pending (কাজ যাচাই)</div>
                <div className="text-lg font-bold text-amber-300 font-mono-tabular">৳ {wallet.pendingTk.toLocaleString()}</div>
              </div>
              <div className="bg-[#091120] p-3.5 rounded-xl border border-white/10">
                <div className="text-slate-400">Approved (পেমেন্ট প্রস্তুত)</div>
                <div className="text-lg font-bold text-sky-300 font-mono-tabular">৳ {wallet.approvedTk.toLocaleString()}</div>
              </div>
              <div className="bg-[#091120] p-3.5 rounded-xl border border-white/10">
                <div className="text-slate-400">Paid (পরিশোধিত)</div>
                <div className="text-lg font-bold text-emerald-300 font-mono-tabular">৳ {wallet.paidTk.toLocaleString()}</div>
              </div>
            </div>

            {referrals.length > 0 && (
              <div className="overflow-x-auto pt-2">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/15 text-slate-400">
                      <th className="py-2 pr-3">ID</th>
                      <th className="py-2 pr-3">Referred Customer</th>
                      <th className="py-2 pr-3">Booking</th>
                      <th className="py-2 pr-3 text-right">Qualifying Job</th>
                      <th className="py-2 pr-3 text-right">Bonus</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-tabular">
                    {referrals.map((r) => (
                      <tr key={r.id} className="border-b border-white/5">
                        <td className="py-2 pr-3 text-white font-bold">{r.id}</td>
                        <td className="py-2 pr-3 text-slate-200">{r.referredCustomerName || "—"}</td>
                        <td className="py-2 pr-3 text-[#D9B66F]">{r.bookingId || "Registered"}</td>
                        <td className="py-2 pr-3 text-right">৳{Number(r.qualifyingJobValueTk || 0).toLocaleString()}</td>
                        <td className="py-2 pr-3 text-right text-emerald-300 font-bold">৳{Number(r.rewardAmountTk || 0).toLocaleString()}</td>
                        <td className="py-2">{r.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Customer Sub-tab: Saved Technicians */}
      {custTab === "saved" && (
        <div className="no-print grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {savedTechs.length === 0 ? (
            <div className="col-span-full surface-multilayer border border-white/10 rounded-xl p-6 text-slate-400">
              কোনো মিস্ত্রি বুকমার্ক করা নেই। মিস্ত্রি ডিরেক্টরি থেকে পছন্দের মিস্ত্রি সেভ করুন।
            </div>
          ) : (
            savedTechs.map((t) => (
              <div key={t.id} className="surface-multilayer border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <img src={t.photoUrl} alt={t.fullName} className="w-14 h-14 rounded-xl object-cover object-top border border-[#D9B66F]" />
                  <div>
                    <div className="font-bold text-white text-sm">{t.fullNameBn || t.fullName}</div>
                    <div className="text-[#D9B66F] font-mono-tabular">{t.membershipId}</div>
                    <div className="text-slate-400">{t.upazila}, {t.district} · ৳{t.ratePerSqFt}/sq.ft.</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/booking?tech=${encodeURIComponent(t.id)}`)}
                    className="flex-1 py-2 bg-[#C49336] text-[#090E1A] font-bold rounded-lg"
                  >
                    বুকিং দিন
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveSaved(t.id)}
                    className="px-3 py-2 bg-[#091120] border border-white/15 text-slate-300 rounded-lg"
                  >
                    সরান
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Customer Sub-tab: Reviews */}
      {custTab === "reviews" && (
        <div className="no-print grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {(dash?.reviews || []).length === 0 ? (
            <div className="surface-multilayer border border-white/10 rounded-xl p-6 text-slate-400">আপনি এখনো কোনো রিভিউ দেননি।</div>
          ) : (
            (dash?.reviews || []).map((r) => (
              <div key={r.id} className="surface-multilayer border border-white/10 rounded-xl p-5 space-y-2">
                <div className="flex justify-between font-bold">
                  <span className="text-white">{r.technicianName}</span>
                  <span className="text-amber-300 font-mono-tabular">★ {r.rating}.0</span>
                </div>
                <p className="text-slate-300">{r.comment}</p>
              </div>
            ))
          )}
        </div>
      )}

      {custTab === "disputes" && (
        <div className="no-print space-y-3 text-xs">
          {(dash?.disputes || []).length === 0 ? (
            <div className="surface-multilayer border border-white/10 rounded-xl p-6 text-slate-400">কোনো অভিযোগ দাখিল করা হয়নি।</div>
          ) : (
            (dash?.disputes || []).map((d) => (
              <div key={d.id} className="surface-multilayer border border-red-500/30 rounded-xl p-4 space-y-1">
                <div className="flex justify-between font-bold">
                  <span className="text-white">{d.id} · Booking {d.bookingId}</span>
                  <span className="text-amber-300">{d.status}</span>
                </div>
                <p className="text-slate-300">{d.reason}</p>
                {d.resolutionNotes && <p className="text-emerald-300">অ্যাডমিন সমাধান: {d.resolutionNotes}</p>}
              </div>
            ))
          )}
        </div>
      )}

      {/* Review Modal */}
      {reviewBooking && (
        <div className="no-print fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitReview} className="surface-multilayer border border-[#D9B66F]/50 rounded-2xl max-w-md w-full p-6 space-y-4 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-white">যাচাইকৃত রিভিউ দিন ({reviewBooking.id})</h3>
              <button type="button" onClick={() => setReviewBooking(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">রেটিং (১–৫ স্টার)</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    className={`px-3 py-2 rounded-lg font-bold border ${
                      reviewRating >= n ? "bg-[#C49336] text-[#090E1A] border-[#C49336]" : "bg-[#091120] text-slate-400 border-white/15"
                    }`}
                  >
                    ★ {n}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              required
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="মিস্ত্রির কাজের মান ও সময়ানুবর্তিতা সম্পর্কে লিখুন..."
              className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
            />
            <button type="submit" className="w-full py-2.5 bg-[#C49336] text-[#090E1A] font-bold rounded-xl">
              রিভিউ প্রকাশ করুন
            </button>
          </form>
        </div>
      )}

      {/* Dispute Modal */}
      {disputeBooking && (
        <div className="no-print fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitDispute} className="surface-multilayer border border-red-500/40 rounded-2xl max-w-md w-full p-6 space-y-4 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-white">অভিযোগ দাখিল করুন ({disputeBooking.id})</h3>
              <button type="button" onClick={() => setDisputeBooking(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <textarea
              required
              rows={4}
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="কাজের গুণগত মান বা বিল সংক্রান্ত সমস্যা লিখুন..."
              className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
            />
            <button type="submit" className="w-full py-2.5 bg-red-600 text-white font-bold rounded-xl">অ্যাডমিন টিমকে জানান</button>
          </form>
        </div>
      )}

      {/* Printable Invoice / Service Receipt Modal */}
      {invoiceBooking && (
        <div className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="print-only-sheet relative bg-white text-slate-900 rounded-2xl max-w-2xl w-full p-6 md:p-8 shadow-2xl space-y-5 overflow-hidden">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.045]">
              <img src={OFFICIAL_LOGO} alt="" className="w-80 h-80 object-contain" />
            </div>

            <div className="no-print relative z-10 flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="text-sm font-bold text-[#102B4E]">ডিজিটাল সার্ভিস রসিদ ও ইনভয়েস</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-1.5 bg-[#102B4E] text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>প্রিন্ট / PDF সেভ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceBooking(null)}
                  className="px-3 py-1.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between border-b-2 border-[#C49336] pb-4">
              <div className="flex items-center gap-3">
                <img src={OFFICIAL_LOGO} alt="Logo" className="w-12 h-12 object-contain rounded-lg bg-[#080E1C] p-1 border border-[#C49336]" />
                <div>
                  <h2 className="text-lg font-bold text-[#102B4E]">রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস</h2>
                  <p className="text-[11px] text-slate-600">অম্বিকাপুর, ফরিদপুর · www.rashidtiles.com · +8801721942124</p>
                </div>
              </div>
              <div className="text-right text-xs font-mono-tabular">
                <div className="font-bold text-[#102B4E]">{invoiceBooking.invoiceNumber || invoiceBooking.id}</div>
                <div className="text-slate-500">Date: {invoiceBooking.updatedAt}</div>
              </div>
            </div>

            <div className="relative z-10 grid grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-slate-500">গ্রাহক (Client):</div>
                <div className="font-bold text-slate-900">{invoiceBooking.customerName}</div>
                <div className="font-mono-tabular">{invoiceBooking.customerPhone}</div>
                <div>{invoiceBooking.serviceAddress}, {invoiceBooking.upazila}, {invoiceBooking.district}</div>
              </div>
              <div className="text-right">
                <div className="text-slate-500">মিস্ত্রি ও সার্ভিস:</div>
                <div className="font-bold text-slate-900">{invoiceBooking.assignedTechnicianName || "Rashid Tiles Network"}</div>
                <div>{invoiceBooking.category} · {invoiceBooking.estimatedAreaSqFt} sq.ft.</div>
                <div>Status: <strong>{invoiceBooking.status}</strong></div>
              </div>
            </div>

            <table className="relative z-10 w-full text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-[#102B4E] text-white">
                  <th className="p-2.5 text-left border border-slate-300">বিবরণ</th>
                  <th className="p-2.5 text-right border border-slate-300">পরিমাণ (৳)</th>
                </tr>
              </thead>
              <tbody className="font-mono-tabular">
                <tr>
                  <td className="p-2.5 border border-slate-300">টাইলস স্থাপন লেবার চার্জ ({invoiceBooking.category})</td>
                  <td className="p-2.5 text-right border border-slate-300">৳ {Number(invoiceBooking.quotationLaborTk || 0).toLocaleString()}</td>
                </tr>
                <tr>
                  <td className="p-2.5 border border-slate-300">ম্যাটেরিয়াল / গ্রাউট ও আনুষঙ্গিক</td>
                  <td className="p-2.5 text-right border border-slate-300">৳ {Number(invoiceBooking.quotationMaterialsTk || 0).toLocaleString()}</td>
                </tr>
                <tr className="bg-amber-50 font-bold">
                  <td className="p-2.5 border border-slate-300 text-[#102B4E]">সর্বমোট বিল (Total Quotation)</td>
                  <td className="p-2.5 text-right border border-slate-300 text-[#102B4E]">৳ {Number(invoiceBooking.quotationTotalTk || 0).toLocaleString()}</td>
                </tr>
              </tbody>
            </table>

            <div className="relative z-10 pt-4 border-t border-slate-200 flex justify-between text-[11px] text-slate-500">
              <span>Booking Ref: {invoiceBooking.id}</span>
              <span>স্বত্বাধিকারী: মোঃ রশিদ আহমেদ (+8801721942124)</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
