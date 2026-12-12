import React, { useEffect, useState, useCallback } from "react";
import {
  Search,
  MapPin,
  Star,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Bookmark,
  Briefcase,
  UserPlus,
  Gift,
  Calendar,
  FileCheck,
  Upload,
  Copy,
  Check,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  X,
  AlertTriangle,
  Award,
  Phone,
  ArrowUpRight,
  QrCode,
  Info,
} from "lucide-react";
import {
  BANGLADESH_LOCATIONS,
  TILE_WORK_CATEGORIES,
  type TechnicianProfile,
  type MarketplaceReview,
  type TileWorkCategory,
} from "./marketplaceTypes";
import { TechnicianMembershipCard } from "./TechnicianMembershipCard";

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

// ==========================================
// 1. HOME PAGE: THREE PRIMARY MARKETPLACE PILLARS
// ==========================================
export function MarketplaceHomePillars({
  lang,
  stats,
  referralProgram,
  onNavigate,
}: {
  lang: "bn" | "en";
  stats?: {
    verifiedTechnicians: number;
    completedMarketplaceJobs: number;
    totalReviews: number;
    districtsCovered: number;
  };
  referralProgram?: any;
  onNavigate: (path: string) => void;
}) {
  const pillars = [
    {
      num: "01",
      titleBn: "ভেরিফায়েড টাইল মিস্ত্রি খুঁজুন",
      titleEn: "Find a Verified Tile Technician",
      descBn:
        "জেলা, কাজের ধরণ, অভিজ্ঞতা ও রেট অনুযায়ী যাচাইকৃত টাইলস, মার্বেল ও গ্রানাইট মিস্ত্রি খুঁজুন—এবং এআই স্মার্ট ম্যাচিং দিয়ে সেরা মিস্ত্রি নির্বাচন করুন।",
      descEn:
        "Search company-verified tile, marble, and granite technicians by district, skill, rate, and real customer reviews with AI Smart Matching.",
      ctaBn: "মিস্ত্রি ডিরেক্টরি ও AI ম্যাচিং",
      ctaEn: "Explore Directory",
      path: "/technicians",
      icon: Search,
      accent: "border-[#D9B66F]/45 hover:border-[#D9B66F]",
    },
    {
      num: "02",
      titleBn: "পেশাদার টাইল মিস্ত্রি হিসেবে নিবন্ধন",
      titleEn: "Register as a Professional Technician",
      descBn:
        "দক্ষ টাইল ও পাথর কারিগর হিসেবে আবেদন করুন। অ্যাডমিন যাচাই শেষে পান অফিসিয়াল QR মেম্বারশিপ কার্ড ও সরাসরি কাজের বুকিং সুযোগ।",
      descEn:
        "Apply to join our trusted network. Upon verification and approval, receive an official QR Digital Membership Card and direct job leads.",
      ctaBn: "মিস্ত্রি রেজিস্ট্রেশন করুন",
      ctaEn: "Register as Technician",
      path: "/technician-register",
      icon: UserPlus,
      accent: "border-sky-400/35 hover:border-sky-400",
    },
    {
      num: "03",
      titleBn: "গ্রাহক রেফার করুন ও কৃতজ্ঞতা বোনাস পান",
      titleEn: "Refer a Customer & Earn Appreciation Rewards",
      descBn:
        `পরিচিত কাউকে টাইলস কাজের জন্য রশিদ টাইলসে রেফার করলে, কাজ সফলভাবে সম্পন্ন হওয়ার পর কোম্পানি আপনাকে কৃতজ্ঞতা স্বরূপ ৳${(referralProgram?.fixedAmountTk || 1000).toLocaleString()} পর্যন্ত নির্ধারিত বোনাস প্রদান করবে।`,
      descEn:
        `Introduce friends or builders to Rashid Tiles. Once a qualifying project completes, receive up to ৳${(referralProgram?.fixedAmountTk || 1000).toLocaleString()} thank-you appreciation bonus.`,
      ctaBn: "রেফারেল ও রিওয়ার্ড দেখুন",
      ctaEn: "Referral Program",
      path: "/referral",
      icon: Gift,
      accent: "border-emerald-400/35 hover:border-emerald-400",
    },
  ];

  return (
    <section className="py-14 border-b border-white/10 bg-[#080E1C]/85">
      <div className="max-w-7xl mx-auto px-4 md:px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold text-[#D9B66F]">
              {lang === "bn"
                ? "রশিদ টাইলস অ্যান্ড সলিউশনস — ডিজিটাল সার্ভিস মার্কেটপ্লেস"
                : "Rashid Tiles & Solutions — Trusted Tile Service Marketplace"}
            </span>
            <h2 className="text-2xl md:text-3xl font-bold text-[#F5F0E9] mt-1">
              {lang === "bn"
                ? "মিস্ত্রি খুঁজে নিন, দক্ষ কারিগর হিসেবে যুক্ত হোন অথবা রেফার করে বোনাস পান"
                : "Connect With Verified Craftsmen, Join Our Network, or Refer With Confidence"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate("/verify")}
              className="px-3.5 py-2 bg-[#102B4E] hover:bg-[#173B6B] border border-[#D9B66F]/40 text-xs font-semibold text-white rounded-lg inline-flex items-center gap-1.5"
            >
              <QrCode className="w-3.5 h-3.5 text-[#D9B66F]" />
              <span>{lang === "bn" ? "আইডি / QR যাচাই" : "Verify Membership"}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/portal")}
              className="px-3.5 py-2 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
            >
              <span>{lang === "bn" ? "গ্রাহক ও মিস্ত্রি পোর্টাল" : "Customer / Tech Portal"}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 3 Core Marketplace Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {pillars.map((p) => (
            <div
              key={p.num}
              className={`surface-multilayer border rounded-2xl p-6 flex flex-col justify-between gap-5 transition-colors ${p.accent}`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono-tabular font-bold text-[#D9B66F]">{p.num}</span>
                  <div className="w-10 h-10 rounded-xl bg-[#091120] border border-white/10 flex items-center justify-center">
                    <p.icon className="w-5 h-5 text-[#D9B66F]" />
                  </div>
                </div>
                <h3 className="text-lg font-bold text-white">
                  {lang === "bn" ? p.titleBn : p.titleEn}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {lang === "bn" ? p.descBn : p.descEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(p.path)}
                className="w-full py-2.5 px-4 bg-[#102B4E] hover:bg-[#173B6B] border border-[#D9B66F]/40 text-xs font-bold text-[#F5F0E9] rounded-xl inline-flex items-center justify-between transition-colors"
              >
                <span>{lang === "bn" ? p.ctaBn : p.ctaEn}</span>
                <ChevronRight className="w-4 h-4 text-[#D9B66F]" />
              </button>
            </div>
          ))}
        </div>

        {/* Verified Live Marketplace Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2 border-t border-white/10 text-xs">
            <div className="bg-[#091120]/80 border border-white/10 rounded-xl p-4">
              <div className="text-xl font-bold font-mono-tabular text-[#D9B66F]">
                {stats.verifiedTechnicians}
              </div>
              <div className="text-slate-300 mt-0.5">
                {lang === "bn" ? "যাচাইকৃত ও সক্রিয় মিস্ত্রি" : "Verified Active Technicians"}
              </div>
            </div>
            <div className="bg-[#091120]/80 border border-white/10 rounded-xl p-4">
              <div className="text-xl font-bold font-mono-tabular text-emerald-300">
                {stats.districtsCovered}
              </div>
              <div className="text-slate-300 mt-0.5">
                {lang === "bn" ? "সক্রিয় জেলা কভারেজ" : "Districts Covered"}
              </div>
            </div>
            <div className="bg-[#091120]/80 border border-white/10 rounded-xl p-4">
              <div className="text-xl font-bold font-mono-tabular text-white">
                {stats.completedMarketplaceJobs}
              </div>
              <div className="text-slate-300 mt-0.5">
                {lang === "bn" ? "সম্পন্ন মার্কেটপ্লেস কাজ" : "Completed Bookings"}
              </div>
            </div>
            <div className="bg-[#091120]/80 border border-white/10 rounded-xl p-4">
              <div className="text-xl font-bold font-mono-tabular text-[#D9B66F]">
                {stats.totalReviews}
              </div>
              <div className="text-slate-300 mt-0.5">
                {lang === "bn" ? "ভেরিফায়েড কাস্টমার রিভিউ" : "Verified Customer Reviews"}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// ==========================================
// 2. FIND A TILE TECHNICIAN DIRECTORY & AI SMART MATCHING
// ==========================================
export function FindTechnicianDirectoryPage({
  lang,
  authToken,
  currentUser,
  onNavigate,
  onBookTechnician,
}: {
  lang: "bn" | "en";
  authToken: string;
  currentUser: any;
  onNavigate: (path: string) => void;
  onBookTechnician: (tech: TechnicianProfile) => void;
}) {
  const [technicians, setTechnicians] = useState<TechnicianProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [district, setDistrict] = useState("All");
  const [upazila, setUpazila] = useState("All");
  const [category, setCategory] = useState("All");
  const [availability, setAvailability] = useState("All");
  const [minExp, setMinExp] = useState("");
  const [maxRate, setMaxRate] = useState("");
  const [minRating, setMinRating] = useState("");

  const [selectedTech, setSelectedTech] = useState<TechnicianProfile | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [saveNotice, setSaveNotice] = useState("");

  // AI Smart Match State
  const [aiQuery, setAiQuery] = useState("");
  const [aiMatching, setAiMatching] = useState(false);
  const [aiMatchResult, setAiMatchResult] = useState<{
    aiSummary: string;
    matches: Array<{
      technician: TechnicianProfile;
      matchScore: number;
      reasonBn: string;
      reasonEn: string;
    }>;
  } | null>(null);

  const loadTechnicians = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (district !== "All") params.set("district", district);
      if (upazila !== "All") params.set("upazila", upazila);
      if (category !== "All") params.set("category", category);
      if (availability !== "All") params.set("availability", availability);
      if (minExp) params.set("minExp", minExp);
      if (maxRate) params.set("maxRate", maxRate);
      if (minRating) params.set("minRating", minRating);
      const res = await fetch(`/api/marketplace/technicians?${params.toString()}`);
      const data = await res.json();
      setTechnicians(data.technicians || []);
    } catch {
      setTechnicians([]);
    } finally {
      setLoading(false);
    }
  }, [q, district, upazila, category, availability, minExp, maxRate, minRating]);

  useEffect(() => {
    loadTechnicians();
  }, [loadTechnicians]);

  useEffect(() => {
    if (!authToken || currentUser?.role !== "Customer") return;
    fetch("/api/marketplace/my-dashboard", {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.savedTechnicians) {
          setSavedIds(d.savedTechnicians.map((t: any) => t.id));
        }
      })
      .catch(() => {});
  }, [authToken, currentUser]);

  const handleToggleSave = async (techId: string) => {
    if (!authToken) {
      setSaveNotice(
        lang === "bn"
          ? "মিস্ত্রি সেভ করতে অনুগ্রহ করে গ্রাহক পোর্টালে লগইন করুন।"
          : "Please sign in to Customer Portal to save technicians."
      );
      return;
    }
    const res = await fetch("/api/marketplace/saved-technicians", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ technicianId: techId }),
    });
    if (res.ok) {
      const data = await res.json();
      setSavedIds(data.savedIds || []);
    }
  };

  const runAiSmartMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiMatching(true);
    try {
      const res = await fetch("/api/marketplace/ai-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: aiQuery,
          district: district === "All" ? "" : district,
          category: category === "All" ? "" : category,
          maxRate: Number(maxRate) || 0,
          lang,
        }),
      });
      const data = await res.json();
      if (res.ok) setAiMatchResult(data);
    } finally {
      setAiMatching(false);
    }
  };

  const availableUpazilas = district !== "All" && BANGLADESH_LOCATIONS[district] ? BANGLADESH_LOCATIONS[district].upazilas : [];

  return (
    <section className="max-w-7xl mx-auto px-4 md:px-6 py-12 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-[#D9B66F]">
            {lang === "bn" ? "রশিদ টাইলস যাচাইকৃত কারিগর ডিরেক্টরি" : "Rashid Tiles Verified Craftsmanship Directory"}
          </span>
          <h1 className="text-3xl font-bold text-[#F5F0E9] mt-1">
            {lang === "bn" ? "দক্ষ ও ভেরিফায়েড টাইল মিস্ত্রি খুঁজুন" : "Find Verified Tile Technicians"}
          </h1>
          <p className="text-xs md:text-sm text-slate-300 mt-1 max-w-2xl">
            {lang === "bn"
              ? "শুধুমাত্র এনআইডি ও অভিজ্ঞতা যাচাইকৃত অনুমোদিত মিস্ত্রিদের তালিকা। কাজের ধরণ, জেলা ও রেট অনুযায়ী বেছে নিন।"
              : "Only admin-verified technicians with active Rashid Tiles membership appear in this public directory."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate("/technician-register")}
            className="px-4 py-2 bg-[#102B4E] hover:bg-[#173B6B] border border-[#D9B66F]/40 text-xs font-bold text-white rounded-lg inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#D9B66F]" />
            <span>{lang === "bn" ? "মিস্ত্রি হিসেবে আবেদন" : "Register as Technician"}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/booking")}
            className="px-4 py-2 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{lang === "bn" ? "কাজের বুকিং দিন" : "Book a Job"}</span>
          </button>
        </div>
      </div>

      {/* AI Smart Technician Matcher */}
      <div className="surface-multilayer border border-[#D9B66F]/45 rounded-2xl p-5 md:p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[#D9B66F]">
          <Sparkles className="w-4 h-4" />
          <span>{lang === "bn" ? "এআই স্মার্ট মিস্ত্রি ম্যাচিং (AI Smart Match)" : "AI Smart Technician Matching"}</span>
        </div>
        <form onSubmit={runAiSmartMatch} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={aiQuery}
            onChange={(e) => setAiQuery(e.target.value)}
            placeholder={
              lang === "bn"
                ? "আপনার কাজের বিবরণ লিখুন (যেমন: ফরিদপুরে ১৮০০ বর্গফুট পোরসিলিন ফ্লোর বা সিঁড়িতে গ্রানাইট)"
                : "Describe your project (e.g. 1800 sq ft porcelain floor in Faridpur or granite stairs in Dhaka)..."
            }
            className="flex-1 px-4 py-2.5 bg-[#091120] border border-white/15 rounded-xl text-sm text-white focus:border-[#D9B66F] focus:outline-none"
          />
          <button
            type="submit"
            disabled={aiMatching}
            className="px-5 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] disabled:opacity-50 text-[#090E1A] text-xs font-bold rounded-xl whitespace-nowrap inline-flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            <span>{aiMatching ? "বিশ্লেষণ হচ্ছে..." : lang === "bn" ? "সেরা মিস্ত্রি খুঁজুন" : "Match Technicians"}</span>
          </button>
        </form>

        {aiMatchResult && (
          <div className="bg-[#091120]/90 border border-[#D9B66F]/30 rounded-xl p-4 space-y-3">
            <p className="text-xs text-slate-200 leading-relaxed">{aiMatchResult.aiSummary}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {aiMatchResult.matches.map((m) => (
                <div
                  key={m.technician.id}
                  className="bg-[#0E182B] border border-white/10 rounded-xl p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={m.technician.photoUrl}
                      alt={m.technician.fullName}
                      className="w-12 h-12 rounded-lg object-cover object-top border border-[#D9B66F]/50 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {lang === "bn" ? m.technician.fullNameBn : m.technician.fullName} ·{" "}
                        <span className="text-emerald-300 font-mono-tabular">{m.matchScore}% Match</span>
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">
                        {lang === "bn" ? m.reasonBn : m.reasonEn}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedTech(m.technician)}
                    className="px-2.5 py-1.5 bg-[#102B4E] hover:bg-[#173B6B] text-[#D9B66F] text-[11px] font-bold rounded-lg shrink-0"
                  >
                    {lang === "bn" ? "দেখুন" : "View"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Multi-Criteria Filter Bar */}
      <div className="surface-multilayer border border-white/10 rounded-2xl p-4 md:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={lang === "bn" ? "নাম, এলাকা বা মেম্বারশিপ আইডি..." : "Name, area or membership ID..."}
            className="w-full pl-9 pr-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white focus:border-[#D9B66F] focus:outline-none"
          />
        </div>

        <select
          value={district}
          onChange={(e) => {
            setDistrict(e.target.value);
            setUpazila("All");
          }}
          className="px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
        >
          <option value="All">{lang === "bn" ? "সকল জেলা (All Districts)" : "All Districts"}</option>
          {Object.entries(BANGLADESH_LOCATIONS).map(([dist, meta]) => (
            <option key={dist} value={dist}>
              {lang === "bn" ? `${meta.bn} (${dist})` : dist}
            </option>
          ))}
        </select>

        <select
          value={upazila}
          onChange={(e) => setUpazila(e.target.value)}
          disabled={district === "All"}
          className="px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white disabled:opacity-50"
        >
          <option value="All">{lang === "bn" ? "সকল উপজেলা / থানা" : "All Upazilas"}</option>
          {availableUpazilas.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
        >
          <option value="All">{lang === "bn" ? "সকল কাজের ক্যাটাগরি" : "All Tile Categories"}</option>
          {TILE_WORK_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {lang === "bn" ? c.bn : c.en}
            </option>
          ))}
        </select>

        <select
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
          className="px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
        >
          <option value="All">{lang === "bn" ? "উপলব্ধতা: যেকোনো" : "Availability: Any"}</option>
          <option value="Available">Available</option>
          <option value="Busy">Busy</option>
          <option value="On Leave">On Leave</option>
        </select>

        <select
          value={minExp}
          onChange={(e) => setMinExp(e.target.value)}
          className="px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
        >
          <option value="">{lang === "bn" ? "অভিজ্ঞতা: যেকোনো" : "Experience: Any"}</option>
          <option value="3">3+ Years</option>
          <option value="5">5+ Years</option>
          <option value="8">8+ Years</option>
          <option value="10">10+ Years</option>
        </select>

        <input
          type="number"
          min={0}
          value={maxRate}
          onChange={(e) => setMaxRate(e.target.value)}
          placeholder={lang === "bn" ? "সর্বোচ্চ রেট (৳ / বর্গফুট)" : "Max Rate (৳ / Sq.Ft.)"}
          className="px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
        />

        <select
          value={minRating}
          onChange={(e) => setMinRating(e.target.value)}
          className="px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
        >
          <option value="">{lang === "bn" ? "রেটিং: যেকোনো" : "Rating: Any"}</option>
          <option value="4">4.0+ Stars</option>
          <option value="4.5">4.5+ Stars</option>
        </select>
      </div>

      {saveNotice && (
        <div className="p-3 rounded-xl bg-amber-950/70 border border-amber-500/40 text-xs text-amber-200 flex items-center justify-between">
          <span>{saveNotice}</span>
          <button type="button" onClick={() => onNavigate("/portal")} className="underline font-bold">
            {lang === "bn" ? "পোর্টালে যান" : "Go to Portal"}
          </button>
        </div>
      )}

      {/* Directory Grid */}
      {loading ? (
        <div className="text-center py-12 text-sm text-slate-400">
          {lang === "bn" ? "যাচাইকৃত মিস্ত্রি তালিকা লোড হচ্ছে..." : "Loading verified technicians..."}
        </div>
      ) : technicians.length === 0 ? (
        <div className="surface-multilayer border border-white/10 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-300">
            {lang === "bn" ? "আপনার ফিল্টারের সাথে কোনো ভেরিফায়েড মিস্ত্রি মেলেনি।" : "No verified technicians match the selected filters."}
          </p>
          <button
            type="button"
            onClick={() => {
              setQ("");
              setDistrict("All");
              setUpazila("All");
              setCategory("All");
              setAvailability("All");
              setMinExp("");
              setMaxRate("");
              setMinRating("");
            }}
            className="px-4 py-2 bg-[#C49336] text-[#090E1A] text-xs font-bold rounded-lg"
          >
            {lang === "bn" ? "ফিল্টার রিসেট করুন" : "Reset Filters"}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {technicians.map((tech) => {
            const isSaved = savedIds.includes(tech.id);
            return (
              <article
                key={tech.id}
                className="surface-multilayer border border-white/10 hover:border-[#D9B66F]/55 rounded-2xl overflow-hidden flex flex-col justify-between transition-colors"
              >
                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={tech.photoUrl}
                        alt={tech.fullName}
                        className="w-16 h-16 rounded-xl object-cover object-top border-2 border-[#D9B66F]/60 bg-[#091120] shrink-0"
                      />
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-white truncate">
                          {lang === "bn" ? tech.fullNameBn || tech.fullName : tech.fullName}
                        </h3>
                        <div className="text-[11px] text-[#D9B66F] font-mono-tabular flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>{tech.membershipId}</span>
                        </div>
                        <div className="text-[11px] text-slate-300 truncate flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-[#D9B66F] shrink-0" />
                          <span>
                            {tech.upazila}, {tech.district}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleSave(tech.id)}
                      aria-label="Save technician"
                      className={`p-2 rounded-lg border transition-colors shrink-0 ${
                        isSaved
                          ? "bg-[#C49336]/20 border-[#D9B66F] text-[#D9B66F]"
                          : "bg-[#091120] border-white/10 text-slate-400 hover:text-white"
                      }`}
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Concise Typographic Metadata Row (Zero Pill Clutter) */}
                  <div className="text-xs text-slate-300 border-y border-white/10 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      {tech.categories.slice(0, 2).join(" · ")}
                    </span>
                    <span className="font-mono-tabular text-[#D9B66F]">
                      {tech.experienceYears} yrs ·{" "}
                      <span className={tech.availability === "Available" ? "text-emerald-300" : "text-amber-300"}>
                        {tech.availability}
                      </span>
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                    {lang === "bn" ? tech.bioBn || tech.bio : tech.bio}
                  </p>

                  <div className="grid grid-cols-3 gap-2 bg-[#091120]/80 border border-white/10 rounded-xl p-3 text-center text-xs">
                    <div>
                      <div className="text-[10px] text-slate-400">{lang === "bn" ? "বর্গফুট রেট" : "Per Sq.Ft."}</div>
                      <div className="font-bold font-mono-tabular text-[#D9B66F]">৳{tech.ratePerSqFt}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">{lang === "bn" ? "দৈনিক হাজিরা" : "Daily Rate"}</div>
                      <div className="font-bold font-mono-tabular text-white">৳{tech.dailyRate}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">{lang === "bn" ? "রেটিং" : "Rating"}</div>
                      <div className="font-bold font-mono-tabular text-amber-300 inline-flex items-center gap-1 justify-center">
                        <Star className="w-3 h-3 fill-amber-300" />
                        <span>{tech.ratingAverage > 0 ? tech.ratingAverage : "New"}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTech(tech)}
                    className="flex-1 py-2 bg-[#102B4E] hover:bg-[#173B6B] border border-white/15 text-xs font-semibold text-white rounded-xl"
                  >
                    {lang === "bn" ? "বিস্তারিত ও পোর্টফোলিও" : "Profile & Card"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onBookTechnician(tech)}
                    className="flex-1 py-2 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-xl"
                  >
                    {lang === "bn" ? "বুকিং দিন" : "Book Now"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Technician Detail Modal */}
      {selectedTech && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedTech(null)}
        >
          <div
            className="surface-multilayer border border-[#D9B66F]/55 rounded-2xl max-w-3xl w-full p-6 md:p-8 space-y-6 my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex items-center gap-4">
                <img
                  src={selectedTech.photoUrl}
                  alt={selectedTech.fullName}
                  className="w-20 h-20 rounded-xl object-cover object-top border-2 border-[#D9B66F]"
                />
                <div>
                  <h2 className="text-xl font-bold text-white">
                    {lang === "bn" ? selectedTech.fullNameBn || selectedTech.fullName : selectedTech.fullName}
                  </h2>
                  <div className="text-xs font-mono-tabular text-[#D9B66F]">
                    Verified Member · {selectedTech.membershipId}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    {selectedTech.upazila}, {selectedTech.district} · {selectedTech.experienceYears} years experience
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedTech(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-[#091120] p-4 rounded-xl border border-white/10 space-y-2">
                <div className="font-bold text-[#D9B66F]">{lang === "bn" ? "কাজের দক্ষতা ও কভারেজ" : "Trades & Coverage"}</div>
                <div className="text-slate-200">{selectedTech.categories.join(" · ")}</div>
                <div className="text-slate-400">
                  {lang === "bn" ? "সার্ভিস এলাকা: " : "Coverage: "}
                  {selectedTech.coverageAreas.join(", ")}
                </div>
                <div className="text-slate-400">
                  {lang === "bn" ? "পছন্দের প্রজেক্ট: " : "Work Types: "}
                  {selectedTech.preferredWorkTypes.join(", ")}
                </div>
              </div>

              <div className="bg-[#091120] p-4 rounded-xl border border-white/10 space-y-2">
                <div className="font-bold text-[#D9B66F]">{lang === "bn" ? "স্ট্যান্ডার্ড রেট ও রেটিং" : "Rates & Verified Track Record"}</div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Rate / Sq. Ft.:</span>
                  <span className="font-mono-tabular font-bold text-white">৳ {selectedTech.ratePerSqFt}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Daily Labor Rate:</span>
                  <span className="font-mono-tabular font-bold text-white">৳ {selectedTech.dailyRate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Verified Rating:</span>
                  <span className="font-mono-tabular font-bold text-amber-300">
                    {selectedTech.ratingAverage > 0 ? `${selectedTech.ratingAverage} / 5 (${selectedTech.reviewCount} reviews)` : "Verified New Member"}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-200 leading-relaxed">
              {lang === "bn" ? selectedTech.bioBn || selectedTech.bio : selectedTech.bio}
            </p>

            {selectedTech.portfolioPhotos.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#D9B66F]">{lang === "bn" ? "সম্পন্ন কাজের ছবি" : "Work Portfolio"}</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {selectedTech.portfolioPhotos.map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt="Portfolio"
                      className="w-full h-32 object-cover rounded-xl border border-white/10"
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setSelectedTech(null);
                  onNavigate(`/verify/${selectedTech.membershipId}`);
                }}
                className="px-4 py-2 bg-[#102B4E] hover:bg-[#173B6B] border border-[#D9B66F]/40 text-xs font-bold text-white rounded-xl inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>{lang === "bn" ? "QR মেম্বারশিপ যাচাই করুন" : "Verify Membership QR"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const t = selectedTech;
                  setSelectedTech(null);
                  onBookTechnician(t);
                }}
                className="px-5 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
              >
                <Calendar className="w-4 h-4" />
                <span>{lang === "bn" ? "এই মিস্ত্রির জন্য বুকিং দিন" : "Book This Technician"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// ==========================================
// 3. TECHNICIAN REGISTRATION PAGE
// ==========================================
export function TechnicianRegistrationPage({
  lang,
  onSuccessLogin,
  onNavigate,
}: {
  lang: "bn" | "en";
  onSuccessLogin: (token: string, user: any) => void;
  onNavigate: (path: string) => void;
}) {
  const [fullName, setFullName] = useState("");
  const [fullNameBn, setFullNameBn] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [district, setDistrict] = useState("Faridpur");
  const [upazila, setUpazila] = useState(BANGLADESH_LOCATIONS.Faridpur.upazilas[0]);
  const [address, setAddress] = useState("");
  const [coverageAreas, setCoverageAreas] = useState("Faridpur Sadar (Ambikapur), Bhanga");
  const [experienceYears, setExperienceYears] = useState(5);
  const [categories, setCategories] = useState<TileWorkCategory[]>(["Floor Tile", "Wall Tile"]);
  const [ratePerSqFt, setRatePerSqFt] = useState(50);
  const [dailyRate, setDailyRate] = useState(1200);
  const [bio, setBio] = useState("");
  const [referenceName, setReferenceName] = useState("");
  const [referencePhone, setReferencePhone] = useState("");
  const [nidNumber, setNidNumber] = useState("");
  const [availability, setAvailability] = useState<"Available" | "Busy" | "On Leave">("Available");
  const [preferredWorkTypes, setPreferredWorkTypes] = useState<string[]>(["Residential", "Commercial"]);

  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [nidDocDataUrl, setNidDocDataUrl] = useState("");
  const [portfolioDataUrls, setPortfolioDataUrls] = useState<string[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [registeredTech, setRegisteredTech] = useState<TechnicianProfile | null>(null);

  const toggleCategory = (cat: TileWorkCategory) => {
    setCategories((prev) =>
      prev.includes(cat) ? (prev.length > 1 ? prev.filter((c) => c !== cat) : prev) : [...prev, cat]
    );
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setPhotoDataUrl(await fileToCompressedDataUrl(f, 700));
  };

  const handleNidUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setNidDocDataUrl(await fileToCompressedDataUrl(f, 960));
  };

  const handlePortfolioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    const urls = await Promise.all(files.map((f) => fileToCompressedDataUrl(f, 960)));
    setPortfolioDataUrls((prev) => [...prev, ...urls].slice(0, 5));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/marketplace/technicians/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          fullNameBn,
          phone,
          email,
          password,
          district,
          upazila,
          address,
          coverageAreas,
          experienceYears,
          categories,
          ratePerSqFt,
          dailyRate,
          bio,
          referenceName,
          referencePhone,
          nidNumber,
          availability,
          preferredWorkTypes,
          photoDataUrl,
          nidDocDataUrl,
          portfolioDataUrls,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "নিবন্ধন ব্যর্থ হয়েছে।");
      } else {
        setRegisteredTech(data.technician);
        if (data.token && data.user) {
          onSuccessLogin(data.token, data.user);
        }
      }
    } catch {
      setError("নেটওয়ার্ক ত্রুটি, আবার চেষ্টা করুন।");
    } finally {
      setSubmitting(false);
    }
  };

  if (registeredTech) {
    return (
      <section className="max-w-3xl mx-auto px-4 py-12 space-y-6">
        <div className="surface-multilayer border border-emerald-500/45 rounded-2xl p-6 md:p-8 space-y-4">
          <div className="flex items-center gap-3 text-emerald-300">
            <CheckCircle2 className="w-7 h-7 shrink-0" />
            <div>
              <h2 className="text-xl font-bold text-white">
                {lang === "bn" ? "মিস্ত্রি নিবন্ধন আবেদন জমা হয়েছে!" : "Technician Application Submitted!"}
              </h2>
              <p className="text-xs text-slate-300">
                Status: <strong className="text-amber-300">Pending Verification</strong>
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">
            {lang === "bn"
              ? "ধন্যবাদ! রশিদ টাইলস অ্যান্ড সলিউশনস-এর অ্যাডমিন টিম আপনার তথ্য, কাজের অভিজ্ঞতা ও এনআইডি যাচাই করার পর আপনাকে অনুমোদন দেবেন এবং আপনার ডিজিটাল QR মেম্বারশিপ কার্ড সক্রিয় হবে।"
              : "Thank you! Our team will verify your identity and experience. Once approved, your digital QR Membership Card will activate."}
          </p>
          <TechnicianMembershipCard technician={registeredTech} lang={lang} onNavigate={onNavigate} />
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate("/portal")}
              className="px-5 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-xl"
            >
              {lang === "bn" ? "মিস্ত্রি ড্যাশবোর্ডে যান" : "Open Technician Dashboard"}
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/technicians")}
              className="px-5 py-2.5 bg-[#102B4E] text-white text-xs font-semibold rounded-xl border border-white/15"
            >
              {lang === "bn" ? "ডিরেক্টরি দেখুন" : "View Directory"}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-4xl mx-auto px-4 py-12 space-y-6">
      <div className="surface-multilayer border border-[#D9B66F]/40 rounded-2xl p-6 md:p-8 space-y-6">
        <div className="border-b border-white/10 pb-4">
          <span className="text-xs font-semibold text-[#D9B66F]">
            {lang === "bn" ? "পেশাদার টাইল মিস্ত্রি নেটওয়ার্ক" : "Professional Tile Craftsman Onboarding"}
          </span>
          <h1 className="text-2xl md:text-3xl font-bold text-[#F5F0E9] mt-1">
            {lang === "bn" ? "টাইল মিস্ত্রি হিসেবে নিবন্ধন করুন" : "Register as a Professional Tile Technician"}
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            {lang === "bn"
              ? "আপনার এনআইডি ও ব্যক্তিগত ঠিকানা পাবলিক ওয়েবসাইটে কখনো প্রকাশ করা হয় না — শুধুমাত্র অ্যাডমিন যাচাইয়ের জন্য সুরক্ষিত থাকে।"
              : "Your NID and home address remain encrypted/private for admin verification only and are never shown publicly."}
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-950/70 border border-red-500/45 rounded-xl text-xs text-red-200">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6 text-xs">
          {/* 1. Identity & Account */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Full Name (English) *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Md. Rakibul Hasan"
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">পূর্ণ নাম (বাংলা)</label>
              <input
                type="text"
                value={fullNameBn}
                onChange={(e) => setFullNameBn(e.target.value)}
                placeholder="যেমন: মোঃ রকিবুল হাসান"
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">মোবাইল নম্বর (লগইন আইডি) *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+88017..."
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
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
                placeholder="••••••••"
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">ইমেইল (ঐচ্ছিক)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@email.com"
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">আপনার প্রোফাইল ছবি</label>
              <label className="flex items-center gap-2 px-3 py-2.5 bg-[#102B4E] hover:bg-[#173B6B] rounded-lg border border-[#D9B66F]/35 cursor-pointer text-white">
                <Upload className="w-4 h-4 text-[#D9B66F]" />
                <span>{photoDataUrl ? "ছবি নির্বাচিত হয়েছে ✓" : "পাসপোর্ট/প্রোফাইল ছবি আপলোড"}</span>
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>
            </div>
          </div>

          {/* 2. Location & Coverage */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-white/10 pt-5">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">বর্তমান জেলা *</label>
              <select
                value={district}
                onChange={(e) => {
                  const d = e.target.value;
                  setDistrict(d);
                  setUpazila(BANGLADESH_LOCATIONS[d]?.upazilas[0] || d);
                }}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              >
                {Object.entries(BANGLADESH_LOCATIONS).map(([dist, meta]) => (
                  <option key={dist} value={dist}>
                    {meta.bn} ({dist})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">উপজেলা / থানা *</label>
              <select
                value={upazila}
                onChange={(e) => setUpazila(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              >
                {(BANGLADESH_LOCATIONS[district]?.upazilas || [district]).map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">বর্তমান কাজের অবস্থা</label>
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value as any)}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              >
                <option value="Available">Available (কাজের জন্য প্রস্তুত)</option>
                <option value="Busy">Busy (চলমান সাইটে ব্যস্ত)</option>
                <option value="On Leave">On Leave (ছুটিতে)</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-slate-300 font-semibold mb-1">সার্ভিস কভারেজ এলাকা (কমা দিয়ে লিখুন)</label>
              <input
                type="text"
                value={coverageAreas}
                onChange={(e) => setCoverageAreas(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">পূর্ণ ঠিকানা (ব্যক্তিগত)</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="গ্রাম / রোড / বাড়ি নং"
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              />
            </div>
          </div>

          {/* 3. Skills & Rates */}
          <div className="space-y-4 border-t border-white/10 pt-5">
            <div>
              <label className="block text-[#D9B66F] font-bold mb-2">কাজের দক্ষতার ক্যাটাগরি নির্বাচন করুন *</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {TILE_WORK_CATEGORIES.map((c) => (
                  <label
                    key={c.id}
                    className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer ${
                      categories.includes(c.id)
                        ? "bg-[#C49336]/20 border-[#D9B66F] text-white"
                        : "bg-[#091120] border-white/10 text-slate-300"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={categories.includes(c.id)}
                      onChange={() => toggleCategory(c.id)}
                      className="accent-[#C49336]"
                    />
                    <span>{lang === "bn" ? c.bn : c.en}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">মোট অভিজ্ঞতা (বছর) *</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">গড় বর্গফুট রেট (৳ / Sq.Ft.) *</label>
                <input
                  type="number"
                  min={15}
                  value={ratePerSqFt}
                  onChange={(e) => setRatePerSqFt(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">দৈনিক মজুরি (৳ / Day) *</label>
                <input
                  type="number"
                  min={300}
                  value={dailyRate}
                  onChange={(e) => setDailyRate(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">আপনার কাজ ও দক্ষতার সংক্ষিপ্ত বিবরণ</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="যেমন: লেজার লেভেল, ইপক্সি গ্রাউট, গ্রানাইট সিঁড়ি ও পোরসিলিন টাইলসে অভিজ্ঞতা..."
                className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">কাজের পোর্টফোলিও ছবি (সর্বোচ্চ ৫টি)</label>
              <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#102B4E] hover:bg-[#173B6B] rounded-lg border border-[#D9B66F]/40 cursor-pointer text-white">
                <Upload className="w-4 h-4 text-[#D9B66F]" />
                <span>কাজের ছবি যুক্ত করুন ({portfolioDataUrls.length}/5)</span>
                <input type="file" accept="image/*" multiple onChange={handlePortfolioUpload} className="hidden" />
              </label>
            </div>
          </div>

          {/* 4. Private Identity Verification */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-white/10 pt-5">
            <div>
              <label className="block text-[#D9B66F] font-semibold mb-1">এনআইডি / জন্ম নিবন্ধন নম্বর (এনক্রিপ্টেড থাকবে) *</label>
              <input
                type="text"
                required
                value={nidNumber}
                onChange={(e) => setNidNumber(e.target.value)}
                placeholder="10 or 17 digit NID number"
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">এনআইডি ছবির কপি (শুধুমাত্র অ্যাডমিন ভল্টে)</label>
              <label className="flex items-center gap-2 px-3 py-2.5 bg-[#091120] hover:bg-[#102B4E] rounded-lg border border-white/15 cursor-pointer text-white">
                <FileCheck className="w-4 h-4 text-[#D9B66F]" />
                <span>{nidDocDataUrl ? "ডকুমেন্ট সংযুক্ত ✓" : "এনআইডি ছবি আপলোড (ঐচ্ছিক)"}</span>
                <input type="file" accept="image/*" onChange={handleNidUpload} className="hidden" />
              </label>
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">পরিচিত রেফারেন্স ব্যক্তির নাম (যদি থাকে)</label>
              <input
                type="text"
                value={referenceName}
                onChange={(e) => setReferenceName(e.target.value)}
                placeholder="যেমন: সুপারভাইজার বা ঠিকাদার"
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">রেফারেন্স মোবাইল</label>
              <input
                type="tel"
                value={referencePhone}
                onChange={(e) => setReferencePhone(e.target.value)}
                placeholder="+8801..."
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#C49336] hover:bg-[#D9B66F] disabled:opacity-50 text-[#090E1A] font-bold text-sm rounded-xl shadow-lg"
          >
            {submitting
              ? "আবেদন জমা হচ্ছে..."
              : lang === "bn"
                ? "ভেরিফিকেশনের জন্য আবেদন জমা দিন"
                : "Submit Technician Registration for Review"}
          </button>
        </form>
      </div>
    </section>
  );
}

// ==========================================
// 4. PUBLIC MEMBERSHIP VERIFICATION (/verify & /verify/:id)
// ==========================================
export function MembershipVerificationPage({
  lang,
  initialMembershipId,
  onNavigate,
}: {
  lang: "bn" | "en";
  initialMembershipId?: string;
  onNavigate: (path: string) => void;
}) {
  const [searchId, setSearchId] = useState(initialMembershipId || "");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");

  const performVerify = useCallback(async (idToCheck: string) => {
    const clean = idToCheck.trim();
    if (!clean) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch(`/api/marketplace/verify/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Membership ID not found.");
      } else {
        setResult(data);
      }
    } catch {
      setError("Network error checking verification status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialMembershipId) {
      setSearchId(initialMembershipId);
      performVerify(initialMembershipId);
    }
  }, [initialMembershipId, performVerify]);

  return (
    <section className="max-w-3xl mx-auto px-4 py-12 space-y-6">
      <div className="surface-multilayer border border-[#D9B66F]/40 rounded-2xl p-6 md:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#102B4E] border border-[#D9B66F]/50 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-[#D9B66F]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#F5F0E9]">
              {lang === "bn" ? "মিস্ত্রি মেম্বারশিপ আইডি ও QR যাচাই" : "Technician Membership Verification"}
            </h1>
            <p className="text-xs text-slate-300">
              {lang === "bn"
                ? "কার্ডের QR কোড স্ক্যান করুন অথবা মেম্বারশিপ নম্বর লিখুন (উদাহরণ: RTS-TC-2026-000101)"
                : "Enter Membership ID (e.g. RTS-TC-2026-000101) to confirm official Rashid Tiles network membership."}
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onNavigate(`/verify/${searchId.trim()}`);
            performVerify(searchId);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={searchId}
            onChange={(e) => setSearchId(e.target.value)}
            placeholder="RTS-TC-2026-000101"
            className="flex-1 px-4 py-2.5 bg-[#091120] border border-white/15 rounded-xl text-sm text-white font-mono-tabular focus:border-[#D9B66F] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-xl"
          >
            {loading ? "যাচাই হচ্ছে..." : lang === "bn" ? "যাচাই করুন" : "Verify ID"}
          </button>
        </form>

        {error && (
          <div className="p-4 rounded-xl bg-red-950/60 border border-red-500/45 text-xs text-red-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {result?.membership && (
          <div
            className={`rounded-2xl p-6 border space-y-4 ${
              result.verified
                ? "bg-emerald-950/35 border-emerald-500/50"
                : "bg-amber-950/35 border-amber-500/50"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <img
                  src={result.membership.photoUrl}
                  alt={result.membership.fullName}
                  className="w-16 h-16 rounded-xl object-cover object-top border-2 border-[#D9B66F]"
                />
                <div>
                  <h2 className="text-lg font-bold text-white">
                    {lang === "bn" ? result.membership.fullNameBn : result.membership.fullName}
                  </h2>
                  <div className="text-xs font-mono-tabular text-[#D9B66F]">{result.membership.membershipId}</div>
                </div>
              </div>
              <div
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                  result.verified ? "bg-emerald-800/70 text-emerald-100" : "bg-amber-900/70 text-amber-100"
                }`}
              >
                {result.verified ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                <span>
                  {result.verified
                    ? lang === "bn"
                      ? "সক্রিয় ও ভেরিফায়েড সদস্য"
                      : "Verified Active Member"
                    : `${result.membership.verificationStatus} (${result.membership.cardStatus})`}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block">কাজের ক্যাটাগরি</span>
                <span className="font-semibold text-white">{result.membership.categories?.join(" · ")}</span>
              </div>
              <div>
                <span className="text-slate-400 block">অঞ্চল</span>
                <span className="font-semibold text-white">
                  {result.membership.upazila}, {result.membership.district}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">নিবন্ধন ও মেয়াদ</span>
                <span className="font-mono-tabular text-slate-200">
                  Reg: {result.membership.registeredDate} · Exp: {result.membership.membershipExpiryAt || "Pending"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">যাচাইকৃত রেটিং</span>
                <span className="font-mono-tabular text-amber-300">
                  {result.membership.ratingAverage > 0 ? `${result.membership.ratingAverage}/5 (${result.membership.reviewCount} reviews)` : "Verified New Member"}
                </span>
              </div>
            </div>

            <div className="p-3 bg-[#080E1C]/85 border border-white/10 rounded-xl text-[11px] text-slate-300 leading-relaxed">
              {lang === "bn" ? result.membership.disclaimerBn : result.membership.disclaimerEn}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// ==========================================
// 5. CUSTOMER BOOKING SUBMISSION PAGE (/booking)
// ==========================================
export function CustomerBookingPage({
  lang,
  authToken,
  currentUser,
  technicians,
  preselectedTechId,
  activeReferralCode,
  onNavigate,
}: {
  lang: "bn" | "en";
  authToken: string;
  currentUser: any;
  technicians: TechnicianProfile[];
  preselectedTechId?: string;
  activeReferralCode?: string;
  onNavigate: (path: string) => void;
}) {
  const [customerName, setCustomerName] = useState(currentUser?.name || "");
  const [customerPhone, setCustomerPhone] = useState(currentUser?.phone || "");
  const [customerEmail, setCustomerEmail] = useState(currentUser?.email || "");
  const [district, setDistrict] = useState(currentUser?.district || "Faridpur");
  const [upazila, setUpazila] = useState(BANGLADESH_LOCATIONS[currentUser?.district || "Faridpur"]?.upazilas[0] || "Faridpur Sadar (Ambikapur)");
  const [serviceAddress, setServiceAddress] = useState(currentUser?.address || "");
  const [propertyType, setPropertyType] = useState<"Residential" | "Commercial" | "Duplex / Villa" | "Industrial">("Residential");
  const [category, setCategory] = useState<TileWorkCategory>("Floor Tile");
  const [estimatedAreaSqFt, setEstimatedAreaSqFt] = useState(1200);
  const [tileType, setTileType] = useState("600x600 Double-Charge Porcelain");
  const [preferredDate, setPreferredDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [budgetTk, setBudgetTk] = useState("");
  const [preferredTechnicianId, setPreferredTechnicianId] = useState(preselectedTechId || "");
  const [referralCode, setReferralCode] = useState(activeReferralCode || "");
  const [description, setDescription] = useState("");
  const [sitePhotoDataUrls, setSitePhotoDataUrls] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdBooking, setCreatedBooking] = useState<any>(null);

  useEffect(() => {
    if (preselectedTechId) setPreferredTechnicianId(preselectedTechId);
  }, [preselectedTechId]);

  useEffect(() => {
    if (activeReferralCode && !referralCode) setReferralCode(activeReferralCode);
  }, [activeReferralCode, referralCode]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    const urls = await Promise.all(files.map((f) => fileToCompressedDataUrl(f, 900)));
    setSitePhotoDataUrls((prev) => [...prev, ...urls].slice(0, 4));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch("/api/marketplace/bookings", {
        method: "POST",
        headers,
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          district,
          upazila,
          serviceAddress,
          propertyType,
          category,
          estimatedAreaSqFt,
          tileType,
          preferredDate,
          budgetTk: budgetTk ? Number(budgetTk) : undefined,
          preferredTechnicianId,
          referralCode,
          description,
          sitePhotoDataUrls,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "বুকিং জমা দেওয়া যায়নি।");
      } else {
        setCreatedBooking(data.booking);
      }
    } catch {
      setError("নেটওয়ার্ক ত্রুটি, অনুগ্রহ করে আবার চেষ্টা করুন।");
    } finally {
      setSubmitting(false);
    }
  };

  if (createdBooking) {
    return (
      <section className="max-w-3xl mx-auto px-4 py-12">
        <div className="surface-multilayer border border-emerald-500/45 rounded-2xl p-6 md:p-8 space-y-5">
          <div className="flex items-center gap-3 text-emerald-300">
            <CheckCircle2 className="w-7 h-7 shrink-0" />
            <div>
              <h2 className="text-xl font-bold text-white">
                {lang === "bn" ? "কাজের বুকিং সফলভাবে জমা হয়েছে!" : "Service Booking Submitted Successfully!"}
              </h2>
              <div className="text-xs font-mono-tabular text-[#D9B66F]">
                Booking ID: {createdBooking.id} · Status: {createdBooking.status}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#091120] p-4 rounded-xl border border-white/10">
            <div>
              <span className="text-slate-400 block">কাজের ধরণ ও পরিমাণ</span>
              <span className="text-white font-semibold">{createdBooking.category} · {createdBooking.estimatedAreaSqFt} sq ft</span>
            </div>
            <div>
              <span className="text-slate-400 block">নির্বাচিত মিস্ত্রি</span>
              <span className="text-white font-semibold">{createdBooking.assignedTechnicianName || "রশিদ টাইলস টিম অ্যাসাইন করবে"}</span>
            </div>
            <div>
              <span className="text-slate-400 block">ঠিকানা</span>
              <span className="text-slate-200">{createdBooking.serviceAddress}, {createdBooking.upazila}, {createdBooking.district}</span>
            </div>
            <div>
              <span className="text-slate-400 block">রেফারেল কোড</span>
              <span className="font-mono-tabular text-[#D9B66F]">{createdBooking.referralCodeUsed || "প্রযোজ্য নয়"}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate("/portal")}
              className="px-5 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-xl"
            >
              {lang === "bn" ? "গ্রাহক পোর্টালে বুকিং ট্র্যাক করুন" : "Track in Customer Portal"}
            </button>
            <button
              type="button"
              onClick={() => setCreatedBooking(null)}
              className="px-5 py-2.5 bg-[#102B4E] text-white text-xs font-semibold rounded-xl border border-white/15"
            >
              {lang === "bn" ? "নতুন বুকিং দিন" : "Submit Another Booking"}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-4xl mx-auto px-4 py-12">
      <div className="surface-multilayer border border-[#D9B66F]/40 rounded-2xl p-6 md:p-8 space-y-6">
        <div className="border-b border-white/10 pb-4">
          <span className="text-xs font-semibold text-[#D9B66F]">
            {lang === "bn" ? "স্বচ্ছ বুকিং ও কোটেশন ওয়ার্কফ্লো" : "Transparent Booking & Quotation Workflow"}
          </span>
          <h1 className="text-2xl md:text-3xl font-bold text-[#F5F0E9] mt-1">
            {lang === "bn" ? "টাইলস ও ফ্লোরিং কাজের বুকিং দিন" : "Book a Tile Installation Service"}
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            {lang === "bn"
              ? "বুকিং দেওয়ার পর আপনার নির্ধারিত বা কোম্পানি অ্যাসাইনকৃত মিস্ত্রি কোটেশন পাঠাবেন—আপনি অনুমোদন করলেই কাজ শুরু হবে।"
              : "After submission, a verified technician will send a transparent quotation for your approval before work starts."}
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-950/70 border border-red-500/45 rounded-xl text-xs text-red-200">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">আপনার নাম *</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">মোবাইল নম্বর *</label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+88017..."
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">ইমেইল (ঐচ্ছিক)</label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">জেলা *</label>
              <select
                value={district}
                onChange={(e) => {
                  const d = e.target.value;
                  setDistrict(d);
                  setUpazila(BANGLADESH_LOCATIONS[d]?.upazilas[0] || d);
                }}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              >
                {Object.entries(BANGLADESH_LOCATIONS).map(([d, meta]) => (
                  <option key={d} value={d}>
                    {meta.bn} ({d})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">উপজেলা / এলাকা *</label>
              <select
                value={upazila}
                onChange={(e) => setUpazila(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              >
                {(BANGLADESH_LOCATIONS[district]?.upazilas || [district]).map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">বিল্ডিং / প্রোপার্টি টাইপ</label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value as any)}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              >
                <option value="Residential">Residential (আবাসিক)</option>
                <option value="Commercial">Commercial (বাণিজ্যিক)</option>
                <option value="Duplex / Villa">Duplex / Villa</option>
                <option value="Industrial">Industrial</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">সাইটের পূর্ণ ঠিকানা *</label>
            <input
              type="text"
              required
              value={serviceAddress}
              onChange={(e) => setServiceAddress(e.target.value)}
              placeholder="বাড়ি নং, রোড, বাজার বা মহল্লার নাম"
              className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">কাজের ক্যাটাগরি *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              >
                {TILE_WORK_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === "bn" ? c.bn : c.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">আনুমানিক ক্ষেত্রফল (বর্গফুট) *</label>
              <input
                type="number"
                min={20}
                required
                value={estimatedAreaSqFt}
                onChange={(e) => setEstimatedAreaSqFt(Number(e.target.value) || 0)}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">টাইলস / পাথরের ধরণ</label>
              <input
                type="text"
                value={tileType}
                onChange={(e) => setTileType(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">পছন্দের মিস্ত্রি (ঐচ্ছিক)</label>
              <select
                value={preferredTechnicianId}
                onChange={(e) => setPreferredTechnicianId(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              >
                <option value="">কোম্পানি সেরা মিস্ত্রি নির্বাচন করবে</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullNameBn || t.fullName} ({t.district} · ৳{t.ratePerSqFt}/sqft)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">সম্ভাব্য শুরু তারিখ</label>
              <input
                type="date"
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-[#D9B66F] font-semibold mb-1">রেফারেল কোড (যদি থাকে)</label>
              <input
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="RTS-REF-XXXXXX"
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">আনুমানিক বাজেট (৳, ঐচ্ছিক)</label>
              <input
                type="number"
                value={budgetTk}
                onChange={(e) => setBudgetTk(e.target.value)}
                placeholder="যেমন: 80000"
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">সাইটের ছবি আপলোড (ঐচ্ছিক, সর্বোচ্চ ৪টি)</label>
              <label className="flex items-center gap-2 px-3 py-2.5 bg-[#102B4E] hover:bg-[#173B6B] rounded-lg border border-[#D9B66F]/40 cursor-pointer text-white">
                <Upload className="w-4 h-4 text-[#D9B66F]" />
                <span>সাইটের ছবি যোগ করুন ({sitePhotoDataUrls.length}/4)</span>
                <input type="file" accept="image/*" multiple onChange={handlePhotoSelect} className="hidden" />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">কাজের বিস্তারিত বিবরণ</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="রুমের সংখ্যা, ফ্লোর লেভেল বা বিশেষ চাহিদা লিখুন..."
              className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#C49336] hover:bg-[#D9B66F] disabled:opacity-50 text-[#090E1A] font-bold text-sm rounded-xl shadow-lg"
          >
            {submitting ? "বুকিং জমা হচ্ছে..." : lang === "bn" ? "বুকিং নিশ্চিত করুন" : "Submit Booking Request"}
          </button>
        </form>
      </div>
    </section>
  );
}

// ==========================================
// 6. REFERRAL & CUSTOMER APPRECIATION REWARD PAGE (/referral)
// ==========================================
export function ReferralRewardsPage({
  lang,
  currentUser,
  referralProgram,
  onNavigate,
}: {
  lang: "bn" | "en";
  currentUser: any;
  referralProgram?: any;
  onNavigate: (path: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const origin = typeof window !== "undefined" ? window.location.origin : "https://www.rashidtiles.com";
  const myCode = currentUser?.referralCode || "RTS-REF-NAZMUL";
  const myLink = `${origin}/ref/${myCode}`;
  const rp = referralProgram || {
    fixedAmountTk: 1000,
    minQualifyingJobValueTk: 8000,
    attributionDays: 30,
    rewardType: "Cash",
    rewardMode: "Fixed",
    percentOfLabor: 5,
    maxRewardTk: 5000,
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText?.(myLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <section className="max-w-5xl mx-auto px-4 py-12 space-y-8">
      <div className="surface-multilayer border border-[#D9B66F]/45 rounded-2xl p-6 md:p-10 space-y-6">
        <div className="space-y-3">
          <span className="text-xs font-semibold text-[#D9B66F]">
            {lang === "bn"
              ? "স্বচ্ছ ও নৈতিক কৃতজ্ঞতা প্রোগ্রাম — কোনো দালাল বা এমএলএম নয়"
              : "Ethical Customer Appreciation Bonus — No Middleman or MLM"}
          </span>
          <h1 className="text-2xl md:text-4xl font-bold text-[#F5F0E9] leading-tight">
            {lang === "bn"
              ? "আপনার রেফারেন্সে নতুন গ্রাহক টাইলসের কাজ করালে, কাজ সম্পন্ন হওয়ার পর কোম্পানি আপনাকে কৃতজ্ঞতা স্বরূপ নির্ধারিত বোনাস প্রদান করবে"
              : "When someone you refer completes a tile installation project with us, we thank you with a transparent appreciation bonus"}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
            {lang === "bn"
              ? "“আপনার পরিচিত কেউ যদি আপনার রেফারেন্সে আমাদের মাধ্যমে টাইলসের কাজ করান এবং কাজটি সফলভাবে সম্পন্ন হয়, তাহলে কোম্পানি কৃতজ্ঞতা স্বরূপ আপনাকে একটি নির্ধারিত রেফারেল বোনাস প্রদান করবে।” — এই বোনাস সম্পূর্ণভাবে কোম্পানির বিপণন বাজেট থেকে দেওয়া হয় এবং এতে মিস্ত্রির মজুরি থেকে কোনো টাকা কাটা হয় না।"
              : "“When someone you know hires Rashid Tiles & Solutions through your referral link and the tile work is completed, our company rewards you with an appreciation bonus as a thank-you.” Funded strictly by our company budget—never deducted from technician earnings."}
          </p>
        </div>

        {/* Dynamic Program Terms Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="bg-[#091120] border border-white/10 rounded-xl p-4">
            <div className="text-slate-400">{lang === "bn" ? "নির্ধারিত কৃতজ্ঞতা বোনাস" : "Appreciation Reward"}</div>
            <div className="text-xl font-bold font-mono-tabular text-[#D9B66F] mt-1">
              {rp.rewardMode === "Percentage"
                ? `${rp.percentOfLabor}% (Max ৳${Number(rp.maxRewardTk).toLocaleString()})`
                : `৳ ${Number(rp.fixedAmountTk || 1000).toLocaleString()}`}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Type: {rp.rewardType}</div>
          </div>
          <div className="bg-[#091120] border border-white/10 rounded-xl p-4">
            <div className="text-slate-400">{lang === "bn" ? "সর্বনিম্ন কাজের পরিমাণ" : "Min Qualifying Job"}</div>
            <div className="text-xl font-bold font-mono-tabular text-white mt-1">
              ৳ {Number(rp.minQualifyingJobValueTk || 8000).toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Confirmed completed labor</div>
          </div>
          <div className="bg-[#091120] border border-white/10 rounded-xl p-4">
            <div className="text-slate-400">{lang === "bn" ? "লিংক মেয়াদ (উইন্ডো)" : "Attribution Window"}</div>
            <div className="text-xl font-bold font-mono-tabular text-emerald-300 mt-1">
              {rp.attributionDays || 30} Days
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Single-tier, direct referral</div>
          </div>
          <div className="bg-[#091120] border border-white/10 rounded-xl p-4">
            <div className="text-slate-400">{lang === "bn" ? "মিস্ত্রির আয়ে প্রভাব" : "Technician Protection"}</div>
            <div className="text-base font-bold text-emerald-300 mt-1">
              {lang === "bn" ? "০% কর্তন" : "0% Deduction"}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Paid by company marketing budget</div>
          </div>
        </div>

        {/* Shareable Referral Box */}
        {currentUser?.referralCode ? (
          <div className="bg-[#091120]/90 border border-[#D9B66F]/45 rounded-xl p-5 space-y-3">
            <div className="text-xs font-bold text-[#D9B66F]">
              {lang === "bn" ? `আপনার ব্যক্তিগত রেফারেল কোড ও লিংক (${currentUser.name})` : `Your Personal Referral Link (${currentUser.name})`}
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 px-3.5 py-2.5 bg-[#0E182B] border border-white/15 rounded-lg text-xs font-mono-tabular text-white flex items-center justify-between gap-2 overflow-x-auto">
                <span>{myLink}</span>
                <span className="text-[#D9B66F] font-bold shrink-0">{currentUser.referralCode}</span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="px-4 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? "কপি হয়েছে!" : lang === "bn" ? "লিংক কপি করুন" : "Copy Referral Link"}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("/portal")}
              className="text-xs text-[#D9B66F] hover:underline font-semibold"
            >
              {lang === "bn" ? "আপনার রেফারেল ফানেল ও রিওয়ার্ড ওয়ালেট দেখুন →" : "Track referrals & reward wallet in Portal →"}
            </button>
          </div>
        ) : (
          <div className="bg-[#091120]/90 border border-white/10 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-slate-300 space-y-1">
              <div className="font-bold text-white text-sm">
                {lang === "bn" ? "আপনার নিজস্ব রেফারেল লিংক তৈরি করুন" : "Get Your Personal Referral Link in 30 Seconds"}
              </div>
              <p>
                {lang === "bn"
                  ? "বিনামূল্যে গ্রাহক অ্যাকাউন্ট খুলুন অথবা লগইন করে আপনার ইউনিক RTS-REF কোড ও ট্র্যাকিং ড্যাশবোর্ড পান।"
                  : "Create a free Customer account or sign in to get your unique RTS-REF code and live reward tracker."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("/portal")}
              className="px-5 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-xl shrink-0"
            >
              {lang === "bn" ? "অ্যাকাউন্ট খুলুন / লগইন" : "Sign Up / Login"}
            </button>
          </div>
        )}

        {/* How It Works */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs">
          {[
            {
              step: "ধাপ ০১",
              title: lang === "bn" ? "বিশ্বস্ত লিংক শেয়ার করুন" : "Share Your Link",
              desc: lang === "bn"
                ? "বাড়ি নির্মাণকারী বন্ধু বা আত্মীয়কে আপনার রেফারেল লিংক বা কোড দিন।"
                : "Share your referral link or code with homeowners or builders planning tile work.",
            },
            {
              step: "ধাপ ০২",
              title: lang === "bn" ? "যাচাইকৃত মিস্ত্রি দিয়ে কাজ সম্পন্ন" : "Job Confirmed & Completed",
              desc: lang === "bn"
                ? "গ্রাহক বুকিং দিয়ে কোটেশন অনুমোদন করবেন এবং কাজ সফলভাবে শেষ হবে।"
                : "The customer books a verified technician, approves the quote, and confirms completion.",
            },
            {
              step: "ধাপ ০৩",
              title: lang === "bn" ? "কৃতজ্ঞতা বোনাস গ্রহণ করুন" : "Receive Appreciation Bonus",
              desc: lang === "bn"
                ? "অ্যাডমিন অনুমোদনের পর নগদ, ওয়ালেট ক্রেডিট বা ডিসকাউন্ট হিসেবে বোনাস পান।"
                : "Once verified and approved, receive your reward directly in cash, wallet credit, or service discount.",
            },
          ].map((s) => (
            <div key={s.step} className="bg-[#091120] border border-white/10 rounded-xl p-4 space-y-1.5">
              <div className="text-[11px] font-bold text-[#D9B66F]">{s.step}</div>
              <div className="font-bold text-white text-sm">{s.title}</div>
              <p className="text-slate-300 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ==========================================
// 7. PUBLIC REVIEWS PAGE (/reviews)
// ==========================================
export function PublicReviewsPage({
  lang,
  reviews,
  onNavigate,
}: {
  lang: "bn" | "en";
  reviews: MarketplaceReview[];
  onNavigate: (path: string) => void;
}) {
  return (
    <section className="max-w-6xl mx-auto px-4 py-12 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-[#D9B66F]">
            {lang === "bn" ? "সম্পন্ন কাজের বাস্তব অভিজ্ঞতা" : "Verified Completed-Booking Reviews"}
          </span>
          <h1 className="text-3xl font-bold text-[#F5F0E9] mt-1">
            {lang === "bn" ? "গ্রাহকদের রিভিউ ও কাজের মান" : "Verified Customer Reviews"}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("/booking")}
          className="px-4 py-2 bg-[#C49336] text-[#090E1A] text-xs font-bold rounded-lg"
        >
          {lang === "bn" ? "নতুন কাজের বুকিং দিন" : "Book a Service"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {reviews.map((rev) => (
          <div key={rev.id} className="surface-multilayer border border-white/10 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1 text-amber-300 font-bold font-mono-tabular">
                <Star className="w-4 h-4 fill-amber-300" />
                <span>{rev.rating}.0 / 5</span>
              </div>
              <span className="text-[11px] text-emerald-300 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Verified Booking</span>
              </span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">“{rev.comment}”</p>
            <div className="pt-3 border-t border-white/10 text-[11px] text-slate-400 flex items-center justify-between">
              <span>
                <strong className="text-white">{rev.customerName}</strong> · {rev.category}
              </span>
              <span className="font-mono-tabular">{rev.createdAt}</span>
            </div>
            <div className="text-[11px] text-[#D9B66F]">
              {lang === "bn" ? "মিস্ত্রি: " : "Technician: "}
              {rev.technicianName}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ==========================================
// 8. PUBLIC POLICIES, ABOUT & FAQ PAGES
// ==========================================
export function PublicPolicyAndInfoPage({
  page,
  lang,
  commissionSummary,
  referralProgram,
  onNavigate,
}: {
  page: "about" | "faq" | "terms" | "privacy" | "commission-policy" | "referral-policy";
  lang: "bn" | "en";
  commissionSummary?: any;
  referralProgram?: any;
  onNavigate: (path: string) => void;
}) {
  const [openFaq, setOpenFaq] = useState<number>(0);

  const faqs = [
    {
      q: lang === "bn" ? "কিভাবে নিশ্চিত হবো মিস্ত্রি ভেরিফায়েড কিনা?" : "How can I verify if a technician is genuinely company-approved?",
      a: lang === "bn"
        ? "প্রতিটি অনুমোদিত মিস্ত্রির একটি RTS-TC-2026-XXXXXX ডিজিটাল মেম্বারশিপ কার্ড ও QR কোড থাকে। আমাদের /verify পেজে কার্ডের আইডি দিয়ে বা QR স্ক্যান করে সাথে সাথে যাচাই করতে পারবেন।"
        : "Every approved technician carries a digital Membership Card (RTS-TC-2026-XXXXXX) with a live QR code pointing to our /verify portal.",
    },
    {
      q: lang === "bn" ? "বাতিল বা অসম্পন্ন কাজে কি কোনো কমিশন বা রেফারেল বোনাস প্রযোজ্য?" : "Are commissions or referral bonuses applied on cancelled jobs?",
      a: lang === "bn"
        ? "না। শুধুমাত্র গ্রাহক ও মিস্ত্রির নিশ্চিতকৃত সম্পন্ন কাজের লেবার মূল্যের ওপর কোম্পানি সার্ভিস কমিশন এবং রেফারেল বোনাস প্রযোজ্য হয়। বাতিল কাজে কমিশন ০ টাকা।"
        : "No. Commissions and referral appreciation rewards are triggered ONLY upon verified job completion. Cancelled bookings generate zero commission.",
    },
    {
      q: lang === "bn" ? "রেফারেল বোনাস দিলে কি মিস্ত্রির মজুরি কমে যায়?" : "Does the customer referral bonus reduce technician earnings?",
      a: lang === "bn"
        ? "একেবারেই না। রেফারেল কৃতজ্ঞতা বোনাস সম্পূর্ণভাবে রশিদ টাইলস অ্যান্ড সলিউশনস-এর নিজস্ব বিপণন বাজেট থেকে দেওয়া হয়, মিস্ত্রির প্রাপ্য থেকে নয়।"
        : "No. Customer appreciation bonuses are funded strictly from our company marketing budget and are separate from technician labor settlements.",
    },
    {
      q: lang === "bn" ? "ডিজিটাল মেম্বারশিপ কার্ড কি সরকারি লাইসেন্স?" : "Is the digital Membership Card a government trade license?",
      a: lang === "bn"
        ? "না, এটি শুধুমাত্র রশিদ টাইলস অ্যান্ড সলিউশনস নেটওয়ার্কের অভ্যন্তরীণ ভেরিফায়েড সদস্যপদ কার্ড, যা প্রতিটি কার্ডেই স্পষ্টভাবে উল্লেখ থাকে।"
        : "No. Every card explicitly states that it confirms Verified Company Network Membership with Rashid Tiles & Solutions and is NOT a government-issued license.",
    },
  ];

  const titles: Record<string, { bn: string; en: string }> = {
    about: { bn: "রশিদ টাইলস অ্যান্ড সলিউশনস সম্পর্কে", en: "About Rashid Tiles & Solutions" },
    faq: { bn: "সচরাচর জিজ্ঞাসিত প্রশ্ন (FAQ)", en: "Frequently Asked Questions" },
    terms: { bn: "ব্যবহারের শর্তাবলি (Terms & Conditions)", en: "Terms & Conditions" },
    privacy: { bn: "গোপনীয়তা ও তথ্য সুরক্ষা নীতি (Privacy Policy)", en: "Privacy & Data Protection Policy" },
    "commission-policy": { bn: "কোম্পানি সার্ভিস কমিশন নীতিমালা", en: "Transparent Service Commission Policy" },
    "referral-policy": { bn: "গ্রাহক কৃতজ্ঞতা ও রেফারেল বোনাস নীতিমালা", en: "Referral Appreciation Reward Policy" },
  };

  return (
    <section className="max-w-4xl mx-auto px-4 py-12 space-y-6">
      <div className="surface-multilayer border border-[#D9B66F]/40 rounded-2xl p-6 md:p-8 space-y-6">
        <div className="border-b border-white/10 pb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-[#D9B66F]">www.rashidtiles.com</span>
            <h1 className="text-2xl md:text-3xl font-bold text-[#F5F0E9] mt-1">
              {lang === "bn" ? titles[page].bn : titles[page].en}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {(["about", "commission-policy", "referral-policy", "faq", "terms", "privacy"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => onNavigate(`/${k}`)}
                className={`px-3 py-1.5 rounded-lg border ${
                  page === k
                    ? "bg-[#C49336] text-[#090E1A] border-[#C49336] font-bold"
                    : "bg-[#091120] text-slate-300 border-white/10 hover:text-white"
                }`}
              >
                {k.replace("-", " ").toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {page === "about" && (
          <div className="space-y-4 text-xs md:text-sm text-slate-200 leading-relaxed">
            <p>
              {lang === "bn"
                ? "রশিদ টাইলস অ্যান্ড সলিউশনস ফরিদপুরের অম্বিকাপুর থেকে পরিচালিত বাংলাদেশের অন্যতম বিশ্বস্ত টাইলস, মার্বেল, গ্রানাইট এবং ফ্লোরিং সেবা প্রদানকারী প্রতিষ্ঠান ও ভেরিফায়েড মিস্ত্রি মার্কেটপ্লেস।"
                : "Rashid Tiles & Solutions connects homeowners, builders, and commercial property owners across Bangladesh with verified, skilled tile, marble, and granite craftsmen under transparent measurement and honest pricing."}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-[#091120] p-4 rounded-xl border border-white/10">
                <div className="font-bold text-[#D9B66F] mb-1">আমাদের লক্ষ্য</div>
                <p className="text-xs text-slate-300">
                  ভেরিফায়েড মিস্ত্রিদের জন্য মর্যাদাপূর্ণ কর্মসংস্থান ও গ্রাহকদের জন্য নির্ভুল লেজার-লেভেল টাইলস ফিনিশিং নিশ্চিত করা।
                </p>
              </div>
              <div className="bg-[#091120] p-4 rounded-xl border border-white/10">
                <div className="font-bold text-[#D9B66F] mb-1">সততা ও জবাবদিহিতা</div>
                <p className="text-xs text-slate-300">
                  প্রতিটি বুকিংয়ের কোটেশন, কমিশন এবং কৃতজ্ঞতা বোনাস লিখিত ও ডিজিটাল লেজারে স্বচ্ছভাবে সংরক্ষিত থাকে।
                </p>
              </div>
            </div>
          </div>
        )}

        {page === "faq" && (
          <div className="space-y-3">
            {faqs.map((f, i) => (
              <div key={i} className="bg-[#091120] border border-white/10 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? -1 : i)}
                  className="w-full px-4 py-3.5 text-left flex items-center justify-between text-xs md:text-sm font-bold text-white"
                >
                  <span>{f.q}</span>
                  {openFaq === i ? <ChevronUp className="w-4 h-4 text-[#D9B66F]" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </button>
                {openFaq === i && <div className="px-4 pb-4 text-xs text-slate-300 leading-relaxed">{f.a}</div>}
              </div>
            ))}
          </div>
        )}

        {page === "commission-policy" && (
          <div className="space-y-4 text-xs md:text-sm text-slate-200 leading-relaxed">
            <div className="p-4 rounded-xl bg-[#091120] border border-[#D9B66F]/35 space-y-2">
              <div className="font-bold text-[#D9B66F]">
                {lang === "bn" ? "স্বচ্ছ সার্ভিস কমিশন কাঠামো" : "Transparent Service Commission Structure"}
              </div>
              <p className="text-xs text-slate-300">
                {lang === "bn"
                  ? `বর্তমান মার্কেটপ্লেস স্ট্যান্ডার্ড কমিশন হার ${commissionSummary?.marketplacePercent ?? 10}% এবং ডাইরেক্ট প্রজেক্ট হার ${commissionSummary?.directProjectPercent ?? 12}%। এটি শুধুমাত্র সম্পন্নকৃত কাজের লেবার মূল্যের ওপর প্রযোজ্য (ম্যাটেরিয়াল বিলে সাধারণত প্রযোজ্য নয়)।`
                  : `Standard marketplace service commission is ${commissionSummary?.marketplacePercent ?? 10}% and direct project rate is ${commissionSummary?.directProjectPercent ?? 12}%, calculated strictly on confirmed completed labor (materials excluded by default).`}
              </p>
            </div>
            <ul className="list-disc pl-5 space-y-2 text-xs text-slate-300">
              <li>বাতিলকৃত বুকিংয়ে কোনো কমিশন ধার্য করা হয় না (৳০)।</li>
              <li>অভিযোগ বা ডিসপিউট চলমান থাকলে কমিশন Pending Review অবস্থায় স্থগিত থাকে।</li>
              <li>মিস্ত্রি ড্যাশবোর্ডে প্রতিটি কাজের মোট বিল, কোম্পানি কমিশন ও নিট প্রাপ্য আলাদাভাবে দেখা যায়।</li>
            </ul>
          </div>
        )}

        {page === "referral-policy" && (
          <div className="space-y-4 text-xs md:text-sm text-slate-200 leading-relaxed">
            <p>
              {lang === "bn"
                ? `রশিদ টাইলসের রেফারেল প্রোগ্রাম একটি সিঙ্গেল-টিয়ার 'কৃতজ্ঞতা ও রেফারেল বোনাস' কর্মসূচি। ন্যূনতম ৳${Number(referralProgram?.minQualifyingJobValueTk || 8000).toLocaleString()} টাকার কাজ সম্পন্ন হলে রেফারার ৳${Number(referralProgram?.fixedAmountTk || 1000).toLocaleString()} পর্যন্ত কৃতজ্ঞতা বোনাস পান।`
                : `Our referral program is a single-tier Customer Appreciation Thank-You Reward. Once a referred job of at least ৳${Number(referralProgram?.minQualifyingJobValueTk || 8000).toLocaleString()} completes, the referrer receives up to ৳${Number(referralProgram?.fixedAmountTk || 1000).toLocaleString()}.`}
            </p>
            <ul className="list-disc pl-5 space-y-2 text-xs text-slate-300">
              <li>নিজেকে নিজে রেফার করা (Self-Referral) সিস্টেমে ব্লক করা হয়েছে।</li>
              <li>একই বুকিংয়ে একাধিকবার বোনাস দাবি করা যাবে না।</li>
              <li>অ্যাট্রিবিউশন সময়সীমা: {referralProgram?.attributionDays || 30} দিন।</li>
            </ul>
          </div>
        )}

        {page === "privacy" && (
          <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
            <p>
              {lang === "bn"
                ? "মিস্ত্রিদের জাতীয় পরিচয়পত্র (NID) নম্বর হ্যাশড ও মাস্কড অবস্থায় সংরক্ষিত থাকে এবং পরিচয়পত্রের ছবি প্রাইভেট সার্ভারে সংরক্ষিত হয়। পাবলিক ডিরেক্টরি বা QR ভেরিফিকেশন পেজে কোনো ব্যক্তিগত এনআইডি বা ব্যক্তিগত বাসার ঠিকানা প্রকাশ করা হয় না।"
                : "Technician NID numbers are hashed and masked server-side, and NID document images are stored privately—never exposed in public directory APIs or QR verification responses."}
            </p>
          </div>
        )}

        {page === "terms" && (
          <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
            <p>
              {lang === "bn"
                ? "রশিদ টাইলস অ্যান্ড সলিউশনস মার্কেটপ্লেস ব্যবহারের মাধ্যমে গ্রাহক এবং নিবন্ধিত মিস্ত্রিরা স্বচ্ছ কোটেশন, নিরাপদ সাইট পরিচালনা এবং ভেরিফায়েড মেম্বারশিপ নীতিমালা মেনে চলতে সম্মত হন। ভুয়া বা প্রতারণামূলক বুকিং/রেফারেলের ক্ষেত্রে অ্যাকাউন্ট স্থগিত করার অধিকার কোম্পানি সংরক্ষণ করে।"
                : "By using Rashid Tiles & Solutions Marketplace, customers and technicians agree to transparent quotations, honest workmanship verification, and single-tier fair referral rules. Fraudulent accounts or fake claims result in suspension."}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
