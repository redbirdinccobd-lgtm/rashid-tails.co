import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  DollarSign,
  Eye,
  FileText,
  Gift,
  Percent,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import {
  TILE_WORK_CATEGORIES,
  type CommissionRecord,
  type CommissionSettings,
  type MarketplaceBooking,
  type MarketplaceDispute,
  type ReferralRecord,
  type ReferralSettings,
  type TechnicianProfile,
} from "./marketplaceTypes";
import { TechnicianMembershipCard } from "./TechnicianMembershipCard";

interface AdminMarketplaceOverview {
  technicians: TechnicianProfile[];
  bookings: MarketplaceBooking[];
  commissionSettings: CommissionSettings;
  commissions: CommissionRecord[];
  referralSettings: ReferralSettings;
  referrals: ReferralRecord[];
  reviews: any[];
  disputes: MarketplaceDispute[];
}

export function AdminMarketplacePanel({
  mode,
  authToken,
  currentUser,
  onRefreshParent,
  onOpenPdf,
}: {
  mode: "technicians" | "bookings" | "referrals";
  authToken: string;
  currentUser: any;
  onRefreshParent: () => Promise<void>;
  onOpenPdf?: (section: string, title?: string, note?: string) => void;
}) {
  const [data, setData] = useState<AdminMarketplaceOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Technicians filter & preview card
  const [techFilter, setTechFilter] = useState<string>("All");
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const [previewCardTech, setPreviewCardTech] = useState<TechnicianProfile | null>(null);

  // Commission settings draft
  const [commDraft, setCommDraft] = useState<CommissionSettings | null>(null);
  const [savingComm, setSavingComm] = useState(false);

  // Referral settings draft
  const [refDraft, setRefDraft] = useState<ReferralSettings | null>(null);
  const [savingRef, setSavingRef] = useState(false);

  // Dispute resolution notes
  const [resolveNoteDrafts, setResolveNoteDrafts] = useState<Record<string, string>>({});

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/marketplace/overview", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const json: AdminMarketplaceOverview = await res.json();
        setData(json);
        setCommDraft(json.commissionSettings);
        setRefDraft(json.referralSettings);
      }
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleTechDecision = async (techId: string, decision: "Approve" | "More Info Needed" | "Suspend" | "Reject") => {
    setMsg(null);
    const res = await fetch(`/api/admin/marketplace/technicians/${encodeURIComponent(techId)}/decision`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ decision, notes: decisionNotes[techId] || "" }),
    });
    const out = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: out.error || "অপারেশন ব্যর্থ।" });
    } else {
      setMsg({
        type: "success",
        text: `${out.technician?.fullName} → ${decision}${out.technician?.membershipId ? ` (${out.technician.membershipId})` : ""}`,
      });
      await fetchOverview();
      await onRefreshParent();
    }
  };

  const handleAssignTechnician = async (bookingId: string, assignedTechnicianId: string) => {
    if (!assignedTechnicianId) return;
    setMsg(null);
    const res = await fetch(`/api/marketplace/bookings/${encodeURIComponent(bookingId)}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ assignedTechnicianId }),
    });
    const out = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: out.error || "মিস্ত্রি অ্যাসাইন করা যায়নি।" });
    } else {
      setMsg({ type: "success", text: `বুকিং ${bookingId}-এ মিস্ত্রি অ্যাসাইন সম্পন্ন!` });
      await fetchOverview();
      await onRefreshParent();
    }
  };

  const handleBookingStatusOverride = async (bookingId: string, actionOrStatus: { action?: string; status?: string }) => {
    setMsg(null);
    const res = await fetch(`/api/marketplace/bookings/${encodeURIComponent(bookingId)}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(actionOrStatus),
    });
    const out = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: out.error || "আপডেট ব্যর্থ।" });
    } else {
      setMsg({ type: "success", text: `বুকিং ${bookingId} হালনাগাদ হয়েছে!` });
      await fetchOverview();
      await onRefreshParent();
    }
  };

  const handleSaveCommissionSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commDraft) return;
    setSavingComm(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/marketplace/commission-settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(commDraft),
      });
      const out = await res.json();
      if (!res.ok) {
        setMsg({ type: "error", text: out.error || "কমিশন সেটিংস সেভ হয়নি।" });
      } else {
        setMsg({ type: "success", text: "কোম্পানি সার্ভিস কমিশন নীতিমালা সফলভাবে আপডেট হয়েছে!" });
        await fetchOverview();
      }
    } finally {
      setSavingComm(false);
    }
  };

  const handleSettleCommission = async (commId: string, status: "Settled" | "Voided" | "Pending Review") => {
    setMsg(null);
    const res = await fetch(`/api/admin/marketplace/commissions/${encodeURIComponent(commId)}/settle`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ status }),
    });
    const out = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: out.error || "সেটেলমেন্ট আপডেট ব্যর্থ।" });
    } else {
      setMsg({ type: "success", text: `কমিশন ${commId} → ${status}` });
      await fetchOverview();
    }
  };

  const handleSaveReferralSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refDraft) return;
    setSavingRef(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/marketplace/referral-settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(refDraft),
      });
      const out = await res.json();
      if (!res.ok) {
        setMsg({ type: "error", text: out.error || "রেফারেল সেটিংস সেভ হয়নি।" });
      } else {
        setMsg({ type: "success", text: "গ্রাহক কৃতজ্ঞতা ও রেফারেল ক্যাম্পেইন সেটিংস সেভ হয়েছে!" });
        await fetchOverview();
      }
    } finally {
      setSavingRef(false);
    }
  };

  const handleReferralDecision = async (refId: string, decision: "Approve" | "Pay" | "Reject") => {
    setMsg(null);
    const res = await fetch(`/api/admin/marketplace/referrals/${encodeURIComponent(refId)}/decision`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ decision }),
    });
    const out = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: out.error || "রেফারেল সিদ্ধান্ত আপডেট হয়নি।" });
    } else {
      setMsg({ type: "success", text: `রেফারেল ${refId} → ${out.referral?.status}` });
      await fetchOverview();
    }
  };

  const handleResolveDispute = async (disputeId: string) => {
    setMsg(null);
    const res = await fetch(`/api/admin/marketplace/disputes/${encodeURIComponent(disputeId)}/resolve`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        resolutionNotes: resolveNoteDrafts[disputeId] || "Resolved after supervisor inspection.",
        bookingStatus: "Completed",
      }),
    });
    const out = await res.json();
    if (!res.ok) {
      setMsg({ type: "error", text: out.error || "ডিসপিউট সমাধান করা যায়নি।" });
    } else {
      setMsg({ type: "success", text: `ডিসপিউট ${disputeId} সমাধান হয়েছে!` });
      await fetchOverview();
    }
  };

  if (loading && !data) {
    return (
      <div className="erp-glass-card rounded-2xl p-8 text-center text-xs text-slate-300">
        মার্কেটপ্লেস তথ্য লোড হচ্ছে...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="erp-glass-card rounded-2xl p-8 text-center text-xs text-red-300">
        এই মডিউল দেখার অনুমতি শুধুমাত্র Owner, Manager বা Accountant-এর জন্য সংরক্ষিত।
      </div>
    );
  }

  const approvedTechs = data.technicians.filter((t) => t.verificationStatus === "Approved");
  const pendingTechsCount = data.technicians.filter((t) => t.verificationStatus === "Pending Verification").length;
  const totalCompanyCommission = data.commissions
    .filter((c) => c.status !== "Voided")
    .reduce((s, c) => s + (Number(c.companyCommissionTk) || 0), 0);

  return (
    <div className="space-y-6 text-xs">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            {mode === "technicians"
              ? "টাইল মিস্ত্রি ভেরিফিকেশন ও ডিজিটাল মেম্বারশিপ কার্ড"
              : mode === "bookings"
              ? "মার্কেটপ্লেস বুকিং, ডিসপিউট ও কোম্পানি কমিশন"
              : "গ্রাহক রেফারেল প্রোগ্রাম ও কৃতজ্ঞতা বোনাস পে-আউট"}
          </h2>
          <p className="text-slate-300 mt-0.5">
            পরিচালনা: {currentUser.name} ({currentUser.role}) · সকল ডাটা সার্ভারে এনক্রিপ্টেড ও অডিট-ট্র্যাকড
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onOpenPdf && (
            <button
              type="button"
              onClick={() =>
                onOpenPdf(
                  "overview",
                  mode === "technicians"
                    ? "টাইল মিস্ত্রি নেটওয়ার্ক ও মেম্বারশিপ রিপোর্ট"
                    : mode === "bookings"
                    ? "মার্কেটপ্লেস বুকিং ও কোম্পানি কমিশন লেজার"
                    : "গ্রাহক রেফারেল ও রিওয়ার্ড ডিসপ্যাচ রিপোর্ট",
                  `ভেরিফায়েড মিস্ত্রি: ${approvedTechs.length} জন (Pending: ${pendingTechsCount}) | মোট বুকিং: ${data.bookings.length}টি | অর্জিত কমিশন: ৳${totalCompanyCommission.toLocaleString()}`
                )
              }
              className="px-3.5 py-2 bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl inline-flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>লেটারহেড রিপোর্ট</span>
            </button>
          )}
          <button
            type="button"
            onClick={fetchOverview}
            className="px-3 py-2 bg-[#121B30] hover:bg-[#192644] text-white rounded-xl border border-white/10 inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#D6AE55]" />
            <span>রিফ্রেশ</span>
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`p-3 rounded-xl font-semibold flex items-center justify-between ${
            msg.type === "success"
              ? "bg-emerald-950/75 border border-emerald-500/45 text-emerald-200"
              : "bg-red-950/75 border border-red-500/45 text-red-200"
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)}>✕</button>
        </div>
      )}

      {/* ========================================== */}
      {/* MODE 1: TECHNICIAN VERIFICATION & CARDS    */}
      {/* ========================================== */}
      {mode === "technicians" && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {["All", "Pending Verification", "Approved", "More Info Needed", "Suspended", "Rejected"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setTechFilter(st)}
                className={`px-3 py-1.5 rounded-lg font-semibold border ${
                  techFilter === st
                    ? "bg-[#D6AE55] text-[#080E1C] border-[#D6AE55]"
                    : "bg-[#091120] text-slate-300 border-white/10"
                }`}
              >
                {st} (
                {st === "All"
                  ? data.technicians.length
                  : data.technicians.filter((t) => t.verificationStatus === st).length}
                )
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {data.technicians
              .filter((t) => techFilter === "All" || t.verificationStatus === techFilter)
              .map((tech) => (
                <div key={tech.id} className="erp-glass-card rounded-2xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={tech.photoUrl}
                        alt={tech.fullName}
                        className="w-16 h-16 rounded-xl object-cover object-top border-2 border-[#D6AE55]/70 bg-[#080E1C] shrink-0"
                      />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-white truncate">{tech.fullNameBn || tech.fullName}</h3>
                        <div className="text-[#D6AE55] font-mono-tabular">
                          {tech.id} · {tech.membershipId || "কার্ড ইস্যু হয়নি"}
                        </div>
                        <div className="text-slate-300 mt-0.5">
                          {tech.upazila}, {tech.district} · {tech.phone}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                        tech.verificationStatus === "Approved"
                          ? "bg-emerald-950 text-emerald-300 border border-emerald-500/40"
                          : tech.verificationStatus === "Pending Verification"
                          ? "bg-amber-950 text-amber-300 border border-amber-500/40"
                          : "bg-red-950 text-red-200 border border-red-500/40"
                      }`}
                    >
                      {tech.verificationStatus}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 bg-[#080E1C] p-3 rounded-xl border border-white/10">
                    <div>
                      <span className="text-slate-400 block">এনআইডি (মাস্কড)</span>
                      <strong className="font-mono-tabular text-white">
                        {tech.nidMasked || "••••••"} {tech.hasIdentityDoc ? "(Doc Saved)" : ""}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">রেফারেন্স ব্যক্তি</span>
                      <strong className="text-white">{tech.referenceName || "—"} ({tech.referencePhone || "—"})</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">দক্ষতা ও অভিজ্ঞতা</span>
                      <strong className="text-slate-200">{tech.categories.join(", ")} ({tech.experienceYears} yrs)</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">দর / রেটিং</span>
                      <strong className="font-mono-tabular text-[#D6AE55]">
                        ৳{tech.ratePerSqFt}/sqft · ★ {tech.ratingAverage || "New"}
                      </strong>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={decisionNotes[tech.id] ?? tech.verificationNotes ?? ""}
                    onChange={(e) => setDecisionNotes((p) => ({ ...p, [tech.id]: e.target.value }))}
                    placeholder="অ্যাডমিন নোট / যাচাইয়ের মন্তব্য লিখুন..."
                    className="w-full px-3 py-2 bg-[#080E1C] border border-white/15 rounded-lg text-white"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleTechDecision(tech.id, "Approve")}
                      className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg inline-flex items-center gap-1"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Approve & Issue Card</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTechDecision(tech.id, "More Info Needed")}
                      className="px-3 py-2 bg-amber-900/70 hover:bg-amber-800 text-amber-100 font-semibold rounded-lg"
                    >
                      More Info Needed
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTechDecision(tech.id, "Suspend")}
                      className="px-3 py-2 bg-[#121B30] border border-white/15 text-slate-200 rounded-lg"
                    >
                      Suspend
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTechDecision(tech.id, "Reject")}
                      className="px-3 py-2 bg-red-950/70 hover:bg-red-900 text-red-200 rounded-lg inline-flex items-center gap-1"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewCardTech(tech)}
                      className="ml-auto px-3 py-2 bg-[#102B4E] hover:bg-[#173B6B] border border-[#D6AE55]/45 text-[#D6AE55] font-bold rounded-lg inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>কার্ড প্রিভিউ</span>
                    </button>
                  </div>
                </div>
              ))}
          </div>

          {previewCardTech && (
            <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 overflow-y-auto" onClick={() => setPreviewCardTech(null)}>
              <div className="max-w-2xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setPreviewCardTech(null)}
                    className="px-3 py-1.5 bg-[#080E1C] border border-white/20 rounded-lg text-white inline-flex items-center gap-1"
                  >
                    <X className="w-4 h-4" />
                    <span>বন্ধ করুন</span>
                  </button>
                </div>
                <TechnicianMembershipCard technician={previewCardTech} lang="bn" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================== */}
      {/* MODE 2: BOOKINGS, DISPUTES & COMMISSIONS   */}
      {/* ========================================== */}
      {mode === "bookings" && (
        <div className="space-y-6">
          {/* Commission Settings Engine */}
          {commDraft && (
            <form onSubmit={handleSaveCommissionSettings} className="erp-glass-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <h3 className="text-base font-bold text-[#D6AE55] flex items-center gap-2">
                  <Percent className="w-4 h-4" />
                  <span>কোম্পানি সার্ভিস কমিশন কনফিগারেশন (Dynamic Commission Rules)</span>
                </h3>
                <span className="text-slate-300 font-mono-tabular">
                  অর্জিত মোট কমিশন: <strong className="text-emerald-300">৳{totalCompanyCommission.toLocaleString()}</strong>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-slate-300 mb-1">ডিফল্ট হার (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={commDraft.defaultPercent}
                    onChange={(e) => setCommDraft({ ...commDraft, defaultPercent: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-[#080E1C] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">মার্কেটপ্লেস (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={commDraft.marketplacePercent}
                    onChange={(e) => setCommDraft({ ...commDraft, marketplacePercent: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-[#080E1C] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">ডাইরেক্ট প্রজেক্ট (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={commDraft.directProjectPercent}
                    onChange={(e) => setCommDraft({ ...commDraft, directProjectPercent: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-[#080E1C] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">ফিক্সড ফি (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={commDraft.fixedFeeAmount}
                    onChange={(e) => setCommDraft({ ...commDraft, fixedFeeAmount: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-[#080E1C] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">প্রোমো হার (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={commDraft.promoPercent}
                    onChange={(e) => setCommDraft({ ...commDraft, promoPercent: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-[#080E1C] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
              </div>

              {/* Per-category commission percentages */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                {TILE_WORK_CATEGORIES.map((c) => (
                  <div key={c.id} className="bg-[#080E1C] p-2.5 rounded-lg border border-white/10">
                    <div className="text-[10px] text-slate-400 truncate" title={c.id}>{c.id}</div>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={commDraft.categoryRates?.[c.id] ?? commDraft.defaultPercent}
                      onChange={(e) =>
                        setCommDraft({
                          ...commDraft,
                          categoryRates: {
                            ...(commDraft.categoryRates || {}),
                            [c.id]: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full mt-1 px-2 py-1 bg-[#121B30] border border-white/15 rounded text-white font-mono-tabular"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-4 text-slate-300">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={commDraft.applyOnMaterials}
                      onChange={(e) => setCommDraft({ ...commDraft, applyOnMaterials: e.target.checked })}
                      className="accent-[#D6AE55]"
                    />
                    <span>ম্যাটেরিয়াল বিলের ওপরও কমিশন প্রযোজ্য</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={commDraft.promoActive}
                      onChange={(e) => setCommDraft({ ...commDraft, promoActive: e.target.checked })}
                      className="accent-[#D6AE55]"
                    />
                    <span>প্রোমোশনাল কমিশন চালু রাখুন</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingComm}
                  className="px-5 py-2 bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl"
                >
                  {savingComm ? "সেভ হচ্ছে..." : "কমিশন সেটিংস সেভ করুন"}
                </button>
              </div>
            </form>
          )}

          {/* Marketplace Booking Pipeline */}
          <div className="erp-glass-card rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-white">মার্কেটপ্লেস বুকিং পাইপলাইন ({data.bookings.length}টি)</h3>
            <div className="space-y-3">
              {data.bookings.map((bk) => (
                <div key={bk.id} className="bg-[#080E1C] border border-white/10 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="font-mono-tabular font-bold text-[#D6AE55]">
                      {bk.id} · {bk.status} · Source: {bk.bookingSource}
                    </div>
                    <div className="font-bold text-white text-sm">
                      {bk.customerName} ({bk.customerPhone}) — {bk.category}, {bk.estimatedAreaSqFt} sq.ft.
                    </div>
                    <div className="text-slate-400">
                      {bk.serviceAddress}, {bk.upazila}, {bk.district}
                      {bk.quotationTotalTk ? ` · Quote: ৳${Number(bk.quotationTotalTk).toLocaleString()} (Labor ৳${Number(bk.quotationLaborTk || 0).toLocaleString()})` : ""}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={bk.assignedTechnicianId || ""}
                      onChange={(e) => handleAssignTechnician(bk.id, e.target.value)}
                      className="px-3 py-2 bg-[#121B30] border border-white/15 rounded-lg text-white"
                    >
                      <option value="">-- মিস্ত্রি অ্যাসাইন করুন --</option>
                      {approvedTechs.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.fullNameBn || t.fullName} ({t.district})
                        </option>
                      ))}
                    </select>
                    {bk.status !== "Completed" && bk.status !== "Cancelled" && (
                      <button
                        type="button"
                        onClick={() => handleBookingStatusOverride(bk.id, { action: "complete_job" })}
                        className="px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg"
                      >
                        সম্পন্ন করুন
                      </button>
                    )}
                    {bk.status !== "Cancelled" && bk.status !== "Completed" && (
                      <button
                        type="button"
                        onClick={() => handleBookingStatusOverride(bk.id, { action: "cancel" })}
                        className="px-3 py-2 bg-red-950/70 text-red-200 rounded-lg border border-red-800/40"
                      >
                        বাতিল
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Commission Settlement Ledger */}
          <div className="erp-glass-card rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#D6AE55] flex items-center gap-2">
              <DollarSign className="w-4 h-4" />
              <span>কমিশন ও পে-আউট সেটেলমেন্ট লেজার ({data.commissions.length}টি)</span>
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/15 text-slate-400">
                    <th className="py-2 pr-3">ID / Booking</th>
                    <th className="py-2 pr-3">Technician</th>
                    <th className="py-2 pr-3 text-right">Labor Base</th>
                    <th className="py-2 pr-3 text-right">Commission</th>
                    <th className="py-2 pr-3 text-right">Tech Net</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="font-mono-tabular">
                  {data.commissions.map((c) => (
                    <tr key={c.id} className="border-b border-white/5">
                      <td className="py-2.5 pr-3 text-white font-bold">{c.id} ({c.bookingId})</td>
                      <td className="py-2.5 pr-3 text-slate-200">{c.technicianName}</td>
                      <td className="py-2.5 pr-3 text-right text-white">৳{Number(c.laborAmountTk).toLocaleString()}</td>
                      <td className="py-2.5 pr-3 text-right text-[#D6AE55]">
                        ৳{Number(c.companyCommissionTk).toLocaleString()} ({c.commissionRatePercent}%)
                      </td>
                      <td className="py-2.5 pr-3 text-right text-emerald-300">৳{Number(c.technicianNetPayoutTk).toLocaleString()}</td>
                      <td className="py-2.5 pr-3">{c.status}</td>
                      <td className="py-2.5">
                        <div className="flex gap-1.5">
                          {c.status !== "Settled" && c.status !== "Voided" && (
                            <button
                              type="button"
                              onClick={() => handleSettleCommission(c.id, "Settled")}
                              className="px-2.5 py-1 bg-emerald-700 text-white rounded font-semibold"
                            >
                              Mark Settled
                            </button>
                          )}
                          {c.status !== "Voided" && (
                            <button
                              type="button"
                              onClick={() => handleSettleCommission(c.id, "Voided")}
                              className="px-2.5 py-1 bg-red-950/70 text-red-200 rounded"
                            >
                              Void
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Disputes */}
          {data.disputes.length > 0 && (
            <div className="erp-glass-card rounded-2xl p-6 space-y-4 border border-red-500/35">
              <h3 className="text-base font-bold text-red-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                <span>অভিযোগ ও ডিসপিউট ম্যানেজমেন্ট ({data.disputes.length}টি)</span>
              </h3>
              <div className="space-y-3">
                {data.disputes.map((d) => (
                  <div key={d.id} className="bg-[#080E1C] border border-white/10 rounded-xl p-4 space-y-2">
                    <div className="flex justify-between font-bold">
                      <span className="text-white">{d.id} · Booking {d.bookingId} ({d.raisedByName} · {d.raisedByRole})</span>
                      <span className="text-amber-300">{d.status}</span>
                    </div>
                    <p className="text-slate-300">{d.reason}</p>
                    {d.status !== "Resolved" ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <input
                          type="text"
                          value={resolveNoteDrafts[d.id] || ""}
                          onChange={(e) => setResolveNoteDrafts((p) => ({ ...p, [d.id]: e.target.value }))}
                          placeholder="সমাধানের বিবরণ লিখুন..."
                          className="flex-1 min-w-[200px] px-3 py-1.5 bg-[#121B30] border border-white/15 rounded-lg text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleResolveDispute(d.id)}
                          className="px-4 py-1.5 bg-emerald-700 text-white font-bold rounded-lg"
                        >
                          সমাধান সম্পন্ন (Resolve)
                        </button>
                      </div>
                    ) : (
                      <div className="text-emerald-300">সমাধান: {d.resolutionNotes}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================== */}
      {/* MODE 3: REFERRAL SETTINGS & PAYOUT QUEUE   */}
      {/* ========================================== */}
      {mode === "referrals" && (
        <div className="space-y-6">
          {refDraft && (
            <form onSubmit={handleSaveReferralSettings} className="erp-glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-base font-bold text-[#D6AE55] flex items-center gap-2">
                  <Gift className="w-4 h-4" />
                  <span>গ্রাহক কৃতজ্ঞতা ও রেফারেল বোনাস প্রোগ্রাম সেটিংস</span>
                </h3>
                <label className="inline-flex items-center gap-2 cursor-pointer text-emerald-300 font-bold">
                  <input
                    type="checkbox"
                    checked={refDraft.campaignActive}
                    onChange={(e) => setRefDraft({ ...refDraft, campaignActive: e.target.checked })}
                    className="accent-emerald-500"
                  />
                  <span>ক্যাম্পেইন সক্রিয় (Active)</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div>
                  <label className="block text-slate-300 mb-1">বোনাসের ধরণ</label>
                  <select
                    value={refDraft.rewardType}
                    onChange={(e) => setRefDraft({ ...refDraft, rewardType: e.target.value as any })}
                    className="w-full px-3 py-2 bg-[#080E1C] border border-white/15 rounded-lg text-white"
                  >
                    <option value="Cash">Cash (নগদ / বিকাশ)</option>
                    <option value="Wallet Credit">Wallet Credit</option>
                    <option value="Discount">Service Discount</option>
                    <option value="Loyalty Points">Loyalty Points</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">হিসাবের পদ্ধতি</label>
                  <select
                    value={refDraft.rewardMode}
                    onChange={(e) => setRefDraft({ ...refDraft, rewardMode: e.target.value as any })}
                    className="w-full px-3 py-2 bg-[#080E1C] border border-white/15 rounded-lg text-white"
                  >
                    <option value="Fixed">Fixed Amount (৳)</option>
                    <option value="Percentage">Percentage (%)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">ফিক্সড বোনাস (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={refDraft.fixedAmountTk}
                    onChange={(e) => setRefDraft({ ...refDraft, fixedAmountTk: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-[#080E1C] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">শতাংশ (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={refDraft.percentOfLabor}
                    onChange={(e) => setRefDraft({ ...refDraft, percentOfLabor: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-[#080E1C] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">সর্বনিম্ন জব ভ্যালু (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={refDraft.minQualifyingJobValueTk}
                    onChange={(e) => setRefDraft({ ...refDraft, minQualifyingJobValueTk: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-[#080E1C] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">মেয়াদ (দিন)</label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={refDraft.attributionDays}
                    onChange={(e) => setRefDraft({ ...refDraft, attributionDays: Number(e.target.value) || 30 })}
                    className="w-full px-3 py-2 bg-[#080E1C] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={refDraft.deductFromTechnicianEarnings}
                    onChange={(e) => setRefDraft({ ...refDraft, deductFromTechnicianEarnings: e.target.checked })}
                    className="accent-red-500"
                  />
                  <span>মিস্ত্রির মজুরি থেকে কর্তন (সততা নীতি অনুযায়ী সাধারণত OFF রাখা উচিত)</span>
                </label>

                <button
                  type="submit"
                  disabled={savingRef}
                  className="px-5 py-2 bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl"
                >
                  {savingRef ? "সেভ হচ্ছে..." : "রেফারেল ক্যাম্পেইন সেভ করুন"}
                </button>
              </div>
            </form>
          )}

          {/* Referral Funnel & Payout Approval Table */}
          <div className="erp-glass-card rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-[#D6AE55]" />
              <span>রেফারেল ফানেল ও বোনাস অনুমোদন কিউ ({data.referrals.length}টি)</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/15 text-slate-400">
                    <th className="py-2 pr-3">ID / Code</th>
                    <th className="py-2 pr-3">Referrer</th>
                    <th className="py-2 pr-3">Referred Customer</th>
                    <th className="py-2 pr-3">Booking</th>
                    <th className="py-2 pr-3 text-right">Qualifying Job</th>
                    <th className="py-2 pr-3 text-right">Bonus</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Admin Decision</th>
                  </tr>
                </thead>
                <tbody className="font-mono-tabular">
                  {data.referrals.map((r) => (
                    <tr key={r.id} className="border-b border-white/5">
                      <td className="py-2.5 pr-3 font-bold text-white">{r.id} ({r.referralCode})</td>
                      <td className="py-2.5 pr-3 text-slate-200">{r.referrerName}</td>
                      <td className="py-2.5 pr-3 text-slate-200">{r.referredCustomerName || "—"}</td>
                      <td className="py-2.5 pr-3 text-[#D6AE55]">{r.bookingId || "Pending"}</td>
                      <td className="py-2.5 pr-3 text-right">৳{Number(r.qualifyingJobValueTk || 0).toLocaleString()}</td>
                      <td className="py-2.5 pr-3 text-right text-emerald-300 font-bold">৳{Number(r.rewardAmountTk || 0).toLocaleString()}</td>
                      <td className="py-2.5 pr-3">{r.status}</td>
                      <td className="py-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          {["Reward Pending", "Job Completed"].includes(r.status) && (
                            <button
                              type="button"
                              onClick={() => handleReferralDecision(r.id, "Approve")}
                              className="px-2.5 py-1 bg-sky-700 text-white rounded font-semibold inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Approve</span>
                            </button>
                          )}
                          {["Reward Pending", "Reward Approved"].includes(r.status) && (
                            <button
                              type="button"
                              onClick={() => handleReferralDecision(r.id, "Pay")}
                              className="px-2.5 py-1 bg-emerald-700 text-white rounded font-semibold"
                            >
                              Mark Paid
                            </button>
                          )}
                          {!["Reward Paid", "Rejected", "Cancelled"].includes(r.status) && (
                            <button
                              type="button"
                              onClick={() => handleReferralDecision(r.id, "Reject")}
                              className="px-2.5 py-1 bg-red-950/70 text-red-200 rounded"
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
