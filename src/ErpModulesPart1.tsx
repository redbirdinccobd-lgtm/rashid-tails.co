import React, { useState, useEffect, useRef } from "react";
import {
  Building2,
  Users,
  CalendarCheck,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sparkles,
  Plus,
  QrCode,
  Search,
  Layers,
  Package,
  ShoppingCart,
  FolderOpen,
  DollarSign,
  ShieldCheck,
  ImagePlus,
  Edit3,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  ListChecks,
  Wallet,
  Send,
} from "lucide-react";
import type { ScreenContext, UiDirective } from "./workspaceTypes";

export interface ErpModuleProps {
  adminDb: any;
  authToken: string;
  currentUser: any;
  refreshData: () => Promise<void>;
  onNavigateTab: (tab: string) => void;
  onOpenPdf: (
    section: string,
    title?: string,
    note?: string,
    extra?: { kpis?: Array<{ label: string; value: string }>; columns?: string[]; rows?: string[][] }
  ) => void;
  onActivateVoice: () => void;
  onSelectEmpForId?: (emp: any) => void;
  uiDirective?: UiDirective | null;
  onScreenContextChange?: (patch: Partial<ScreenContext>) => void;
}

const getTodayStr = () => new Date().toISOString().split("T")[0];

async function uploadSitePhoto(file: File, authToken: string, prefix: string): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch("/api/admin/upload-media", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
          body: JSON.stringify({ dataUrl: String(reader.result || ""), fileName: prefix }),
        });
        const data = await res.json();
        resolve(res.ok && data.url ? data.url : null);
      } catch {
        resolve(null);
      }
    };
    reader.readAsDataURL(file);
  });
}

// ==========================================
// 1. INTELLIGENT MAIN DASHBOARD OVERVIEW
// ==========================================
export function DashboardOverviewPanel({
  adminDb,
  authToken,
  currentUser,
  onNavigateTab,
  onOpenPdf,
  onActivateVoice,
}: ErpModuleProps) {
  const [insightsText, setInsightsText] = useState<string>("");
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState("");
  const [dispatchingAlerts, setDispatchingAlerts] = useState(false);
  const [dispatchAlertsMsg, setDispatchAlertsMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const today = getTodayStr();
  const projects = adminDb.projects || [];
  const employees = adminDb.employees || [];
  const attendance = adminDb.attendance || [];
  const quotations = adminDb.quotations || [];
  const transactions = adminDb.transactions || [];
  const invoices = adminDb.invoices || [];
  const materials = adminDb.materials || [];
  const purchaseOrders = adminDb.purchaseOrders || [];
  const documents = (adminDb.documents || []).filter((d: any) => !d.archived);
  const tasks = adminDb.tasks || [];
  const auditLogs = adminDb.auditLogs || [];
  const canSeeFinance = ["Owner", "Manager", "Accountant"].includes(currentUser?.role);

  const activeProjects = projects.filter((p: any) => p.status !== "Completed" && p.status !== "Delayed").length;
  const completedProjects = projects.filter((p: any) => p.status === "Completed").length;
  const delayedProjects = projects.filter((p: any) => p.status === "Delayed").length;
  const todayAttendance = attendance.filter((a: any) => a.date === today && a.status !== "Absent").length;

  const lowStockItems = materials.filter((m: any) => Number(m.stockQty) <= Number(m.minStockThreshold));
  const pendingPOs = purchaseOrders.filter((po: any) => po.status === "Ordered" || po.status === "Draft");
  const overdueTasks = tasks.filter((t: any) => t.status !== "Done" && t.dueDate && t.dueDate < today);
  const dueTodayTasks = tasks.filter((t: any) => t.status !== "Done" && t.dueDate === today);

  const totalIncome = transactions
    .filter((t: any) => t.type === "Income")
    .reduce((acc: number, t: any) => acc + (Number(t.amount) || 0), 0);
  const totalExpense = transactions
    .filter((t: any) => t.type === "Expense")
    .reduce((acc: number, t: any) => acc + (Number(t.amount) || 0), 0);
  const totalBudget = projects.reduce((acc: number, p: any) => acc + (Number(p.contractAmount) || 0), 0);
  const totalReceivable = invoices.reduce(
    (acc: number, i: any) => acc + Math.max(0, (Number(i.amount) || 0) - (Number(i.paidAmount) || 0)),
    0
  );

  const maxCashBar = Math.max(1, totalIncome, totalExpense, totalBudget);

  const generateAiOperationalInsights = async () => {
    setInsightsLoading(true);
    setInsightsError("");
    try {
      const res = await fetch("/api/ai-chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          prompt: `আজকের তারিখ ${today}। আমাদের প্রকৃত ডেটাবেস বিশ্লেষণ করে ৩-৪ পয়েন্টে সংক্ষিপ্ত বাংলা অপারেশনাল ব্রিফ দিন: প্রজেক্ট অগ্রগতি, বকেয়া বা খরচ সতর্কতা, কম স্টক বা মেয়াদোত্তীর্ণ টাস্ক থাকলে কী পদক্ষেপ নেওয়া উচিত তা স্পষ্ট করে বলুন।`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInsightsError(data.error || "AI বিশ্লেষণ তৈরি করা যায়নি।");
      } else {
        setInsightsText(data.reply || "");
      }
    } catch {
      setInsightsError("নেটওয়ার্ক ত্রুটির কারণে AI ইনসাইটস লোড হয়নি।");
    } finally {
      setInsightsLoading(false);
    }
  };

  const handleDispatchPriorityAlerts = async () => {
    setDispatchingAlerts(true);
    setDispatchAlertsMsg(null);
    try {
      const summaryItems: string[] = [];
      lowStockItems.forEach((m: any) => {
        summaryItems.push(`স্টক সংকট: ${m.name} (${m.stockQty} ${m.unit}, ন্যূনতম সীমা: ${m.minStockThreshold})`);
      });
      overdueTasks.forEach((t: any) => {
        summaryItems.push(`সময় অতিক্রান্ত টাস্ক: ${t.title} (প্রজেক্ট: ${t.projectId}, ডেট: ${t.dueDate})`);
      });
      const note = summaryItems.length > 0 
        ? summaryItems.join(" | ") 
        : "সকল প্রজেক্ট ও ইনভেন্টরি স্বাভাবিক অবস্থায় রয়েছে।";

      const res = await fetch("/api/dispatch/telegram-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          section: "priority_alerts",
          title: "অগ্রাধিকার সতর্কতা (Priority Alerts Report)",
          summaryNote: note,
          channel: "both"
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setDispatchAlertsMsg({
          type: "error",
          text: data.error || "অ্যালার্ট পাঠাতে সমস্যা হয়েছে।"
        });
      } else {
        setDispatchAlertsMsg({
          type: "success",
          text: `সফলভাবে টেলিগ্রাম ও ইমেইলে (${data.dispatch?.recipientEmail || "rdiswk3@gmail.com"}) সতর্কতাগুলো পাঠানো হয়েছে!`
        });
        setTimeout(() => setDispatchAlertsMsg(null), 6000);
      }
    } catch {
      setDispatchAlertsMsg({
        type: "error",
        text: "নেটওয়ার্ক ত্রুটি, অনুগ্রহ করে আবার চেষ্টা করুন।"
      });
    } finally {
      setDispatchingAlerts(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Welcome & Quick Action Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">অপারেশনস কমান্ড ড্যাশবোর্ড</h2>
          <p className="text-xs text-[#A7B2C7] mt-0.5">
            {currentUser?.name} ({currentUser?.role}) · সকল সাইট, স্টক, অর্থ ও কর্মীর রিয়েল-টাইম অবস্থা
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab("projects")}
            className="min-h-[44px] px-3.5 py-2 bg-[#121B30] hover:bg-[#192644] border border-[#D6AE55]/40 text-xs font-semibold text-[#F4F6FA] rounded-xl inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-[#D6AE55]" />
            <span>প্রজেক্ট ও ফ্লোর</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenPdf("overview")}
            className="min-h-[44px] px-3.5 py-2 bg-[#D6AE55] hover:bg-[#E2C070] text-[#080E1C] text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
          >
            <FileText className="w-4 h-4" />
            <span>রিপোর্ট এক্সপোর্ট</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Grid (Android Thumb-Friendly 2x4 -> 4x2) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab("projects")}
          className="text-left erp-glass-card rounded-2xl p-4 hover:border-[#D6AE55]/50 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#A7B2C7]">
            <span>প্রজেক্টসমূহ</span>
            <Building2 className="w-4 h-4 text-[#D6AE55]" />
          </div>
          <div className="text-2xl font-bold text-[#D6AE55] font-mono-tabular mt-1.5">{projects.length}টি</div>
          <div className="text-[11px] text-[#A7B2C7] mt-1">
            চলমান {activeProjects} · সম্পন্ন {completedProjects}{delayedProjects > 0 ? ` · বিলম্ব ${delayedProjects}` : ""}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("employees")}
          className="text-left erp-glass-card rounded-2xl p-4 hover:border-[#D6AE55]/50 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#A7B2C7]">
            <span>কর্মী ও হাজিরা</span>
            <Users className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold text-white font-mono-tabular mt-1.5">{employees.length} জন</div>
          <div className="text-[11px] text-emerald-400 mt-1">আজ উপস্থিত: {todayAttendance} জন</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("accounts")}
          className="text-left erp-glass-card rounded-2xl p-4 hover:border-[#D6AE55]/50 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#A7B2C7]">
            <span>{canSeeFinance ? "বকেয়া পাওনা (Receivable)" : "কোটেশনসমূহ"}</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-white font-mono-tabular mt-1.5">
            {canSeeFinance ? `৳ ${totalReceivable.toLocaleString()}` : `${quotations.length}টি`}
          </div>
          <div className="text-[11px] text-[#A7B2C7] mt-1">
            {canSeeFinance ? `আয় ৳${totalIncome.toLocaleString()} · ব্যয় ৳${totalExpense.toLocaleString()}` : "আর্থিক বিস্তারিত সীমাবদ্ধ"}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("inventory")}
          className="text-left erp-glass-card rounded-2xl p-4 hover:border-[#D6AE55]/50 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#A7B2C7]">
            <span>স্টক সতর্কতা ও টাস্ক</span>
            <Package className={`w-4 h-4 ${lowStockItems.length > 0 ? "text-amber-400" : "text-emerald-400"}`} />
          </div>
          <div className="text-2xl font-bold font-mono-tabular mt-1.5 text-white">
            <span className={lowStockItems.length > 0 ? "text-amber-400" : "text-emerald-400"}>{lowStockItems.length}</span>
            <span className="text-sm text-[#A7B2C7] font-normal"> লো-স্টক</span>
          </div>
          <div className="text-[11px] text-[#A7B2C7] mt-1">
            ওভারডিউ টাস্ক: {overdueTasks.length} · PO: {pendingPOs.length} · ডক: {documents.length}
          </div>
        </button>
      </div>

      {/* Marketplace, Commission & Referral Quick Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab("mp_technicians")}
          className="text-left erp-glass-card rounded-2xl p-4 hover:border-[#D6AE55]/55 transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <div className="text-[11px] text-[#A7B2C7]">ভেরিফায়েড মিস্ত্রি নেটওয়ার্ক</div>
            <div className="text-lg font-bold text-white font-mono-tabular mt-0.5">
              {(adminDb.technicians || []).filter((t: any) => t.verificationStatus === "Approved").length} ভেরিফায়েড
            </div>
            <div className="text-[11px] text-amber-300 mt-0.5">
              যাচাই অপেক্ষায়: {(adminDb.technicians || []).filter((t: any) => t.verificationStatus === "Pending Verification").length} জন
            </div>
          </div>
          <ShieldCheck className="w-5 h-5 text-[#D6AE55] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("mp_bookings")}
          className="text-left erp-glass-card rounded-2xl p-4 hover:border-[#D6AE55]/55 transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <div className="text-[11px] text-[#A7B2C7]">মার্কেটপ্লেস বুকিং ও কমিশন</div>
            <div className="text-lg font-bold text-white font-mono-tabular mt-0.5">
              {(adminDb.marketplaceBookings || []).length}টি বুকিং
            </div>
            <div className="text-[11px] text-emerald-300 mt-0.5 font-mono-tabular">
              কমিশন: ৳{(adminDb.commissions || []).filter((c: any) => c.status !== "Voided").reduce((s: number, c: any) => s + (Number(c.companyCommissionTk) || 0), 0).toLocaleString()}
            </div>
          </div>
          <DollarSign className="w-5 h-5 text-emerald-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("mp_referrals")}
          className="text-left erp-glass-card rounded-2xl p-4 hover:border-[#D6AE55]/55 transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <div className="text-[11px] text-[#A7B2C7]">গ্রাহক রেফারেল ও রিওয়ার্ড</div>
            <div className="text-lg font-bold text-white font-mono-tabular mt-0.5">
              {(adminDb.referrals || []).length}টি রেফারেল
            </div>
            <div className="text-[11px] text-sky-300 mt-0.5">
              অপেক্ষমাণ পে-আউট: {(adminDb.referrals || []).filter((r: any) => ["Reward Pending", "Reward Approved"].includes(r.status)).length}টি
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-[#D6AE55] shrink-0" />
        </button>
      </div>

      {/* Priority Alerts + AI Operational Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="erp-glass-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#D6AE55]" />
              <span>অগ্রাধিকার সতর্কতা (Priority Alerts)</span>
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={dispatchingAlerts}
                onClick={handleDispatchPriorityAlerts}
                className="px-2.5 py-1 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white text-[11px] font-bold rounded-lg inline-flex items-center gap-1.5 shadow disabled:opacity-50 transition-all"
                title="টেলিগ্রাম ও ইমেইল (rdiswk3@gmail.com)-এ এই সতর্কতাগুলো পাঠিয়ে দিন"
              >
                <Send className={`w-3 h-3 ${dispatchingAlerts ? "animate-pulse" : ""}`} />
                <span>{dispatchingAlerts ? "পাঠানো হচ্ছে..." : "📲 টেলিগ্রাম ও ইমেইলে অ্যালার্ট পাঠান"}</span>
              </button>
              <span className="text-[11px] text-[#A7B2C7] font-mono-tabular">{today}</span>
            </div>
          </div>
          {dispatchAlertsMsg && (
            <div
              className={`p-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 shadow-sm ${
                dispatchAlertsMsg.type === "success"
                  ? "bg-emerald-950/70 border border-emerald-500/40 text-emerald-200"
                  : "bg-red-950/70 border border-red-500/40 text-red-200"
              }`}
            >
              <span>{dispatchAlertsMsg.text}</span>
              <button
                type="button"
                onClick={() => setDispatchAlertsMsg(null)}
                className="text-xs opacity-70 hover:opacity-100 font-bold"
              >
                ✕
              </button>
            </div>
          )}
          <div className="space-y-2 text-xs">
            {lowStockItems.length === 0 && overdueTasks.length === 0 && dueTodayTasks.length === 0 && pendingPOs.length === 0 && (
              <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>সকল প্রজেক্ট ও স্টক স্বাভাবিক অবস্থায় আছে।</span>
              </div>
            )}
            {lowStockItems.map((m: any) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onNavigateTab("inventory")}
                className="w-full text-left p-3 rounded-xl bg-amber-950/35 border border-amber-500/35 flex items-center justify-between gap-2 hover:bg-amber-950/50"
              >
                <div>
                  <div className="font-semibold text-amber-200">স্টক কমে গেছে: {m.name}</div>
                  <div className="text-[11px] text-amber-300/80">বর্তমান: {m.stockQty} {m.unit} (ন্যূনতম: {m.minStockThreshold})</div>
                </div>
                <ArrowRight className="w-4 h-4 text-amber-300 shrink-0" />
              </button>
            ))}
            {overdueTasks.map((t: any) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onNavigateTab("tasks")}
                className="w-full text-left p-3 rounded-xl bg-red-950/35 border border-red-500/35 flex items-center justify-between gap-2 hover:bg-red-950/50"
              >
                <div>
                  <div className="font-semibold text-red-200">সময় অতিক্রান্ত টাস্ক: {t.title}</div>
                  <div className="text-[11px] text-red-300/80">{t.projectId} · নির্ধারিত তারিখ: {t.dueDate}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-red-300 shrink-0" />
              </button>
            ))}
            {dueTodayTasks.map((t: any) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onNavigateTab("tasks")}
                className="w-full text-left p-3 rounded-xl bg-[#0B1224] border border-[#D6AE55]/30 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="font-semibold text-white">আজকের কাজের সময়সীমা: {t.title}</div>
                  <div className="text-[11px] text-[#A7B2C7]">{t.projectId} · দায়িত্বে: {t.assignedToName}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#D6AE55] shrink-0" />
              </button>
            ))}
            {pendingPOs.slice(0, 2).map((po: any) => (
              <button
                key={po.id}
                type="button"
                onClick={() => onNavigateTab("procurement")}
                className="w-full text-left p-3 rounded-xl bg-[#0B1224] border border-white/10 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="font-semibold text-white">অর্ডার অপেক্ষমান ({po.id}): {po.materialName}</div>
                  <div className="text-[11px] text-[#A7B2C7]">{po.supplierName} · {po.qty} একক</div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#D6AE55] shrink-0" />
              </button>
            ))}
          </div>
        </div>

        {/* AI Insights Card */}
        <div className="erp-glass-card rounded-2xl p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#D6AE55] flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                <span>AI অপারেশনাল ইনসাইটস</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab("ai")}
                className="text-[11px] text-sky-300 hover:underline font-semibold"
              >
                AI কন্ট্রোল সেন্টার খুলুন
              </button>
            </div>
            {insightsError && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">{insightsError}</div>
            )}
            {insightsText ? (
              <div className="p-3.5 rounded-xl bg-[#080E1C]/90 border border-white/10 text-xs text-[#F4F6FA] leading-relaxed whitespace-pre-wrap max-h-48 overflow-y-auto">
                {insightsText}
              </div>
            ) : (
              <p className="text-xs text-[#A7B2C7] leading-relaxed">
                বর্তমান প্রজেক্ট ফ্লোর অগ্রগতি, স্টক লেভেল, বকেয়া চালান এবং চলমান কাজের ওপর ভিত্তি করে তাৎক্ষণিক AI পরামর্শ ও করণীয় তৈরি করুন।
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              disabled={insightsLoading}
              onClick={generateAiOperationalInsights}
              className="min-h-[44px] px-4 py-2 bg-[#D6AE55] hover:bg-[#E2C070] disabled:opacity-60 text-[#080E1C] text-xs font-bold rounded-xl inline-flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>{insightsLoading ? "ডেটা বিশ্লেষণ হচ্ছে..." : "লাইভ AI ব্রিফ তৈরি করুন"}</span>
            </button>
            <button
              type="button"
              onClick={onActivateVoice}
              className="min-h-[44px] px-4 py-2 bg-[#121B30] hover:bg-[#192644] border border-sky-400/40 text-white text-xs font-semibold rounded-xl"
            >
              ইরাকে জিজ্ঞাসা করুন
            </button>
          </div>
        </div>
      </div>

      {/* Visual Progress Charts: Project Completion + Cash Flow */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="erp-glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">প্রজেক্ট ফ্লোর অগ্রগতি চার্ট</h3>
            <button type="button" onClick={() => onNavigateTab("projects")} className="text-[11px] text-[#D6AE55] font-semibold">
              সব দেখুন
            </button>
          </div>
          <div className="space-y-3">
            {projects.map((p: any) => {
              const floors = p.floors || [];
              const totalArea = floors.reduce((a: number, f: any) => a + (Number(f.area) || 0), 0) || Number(p.contractedArea) || 1;
              const doneArea = floors.reduce((a: number, f: any) => a + (Number(f.completedArea) || 0), 0);
              const pct = Math.min(100, Math.round((doneArea / totalArea) * 100));
              return (
                <div key={p.id} className="bg-[#080E1C]/80 border border-white/10 rounded-xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-white truncate">{p.id} · {p.name}</span>
                    <span className="font-mono-tabular font-bold text-[#D6AE55] shrink-0">{pct}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-[#121B30] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#D6AE55] to-emerald-400 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-[#A7B2C7] font-mono-tabular">
                    <span>{doneArea.toLocaleString()} / {totalArea.toLocaleString()} sq ft</span>
                    <span>{p.floorsCount} ফ্লোর · {p.status}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="erp-glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">আর্থিক ও কার্যক্রম সংক্ষিপ্ত চিত্র</h3>
            {canSeeFinance && (
              <button type="button" onClick={() => onNavigateTab("accounts")} className="text-[11px] text-[#D6AE55] font-semibold">
                লেজার খুলুন
              </button>
            )}
          </div>
          {canSeeFinance ? (
            <div className="space-y-3 text-xs">
              {[
                { label: "মোট প্রজেক্ট চুক্তি (Contract Budget)", val: totalBudget, color: "bg-[#D6AE55]" },
                { label: "মোট জমা / আয় (Total Income)", val: totalIncome, color: "bg-emerald-500" },
                { label: "মোট সাইট ও ক্রয় ব্যয় (Total Expense)", val: totalExpense, color: "bg-rose-500" },
                { label: "ক্লায়েন্ট বকেয়া (Receivable Due)", val: totalReceivable, color: "bg-amber-400" },
              ].map((bar) => (
                <div key={bar.label} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#A7B2C7]">{bar.label}</span>
                    <span className="font-mono-tabular font-bold text-white">৳ {bar.val.toLocaleString()}</span>
                  </div>
                  <div className="w-full h-2.5 bg-[#080E1C] rounded-full overflow-hidden">
                    <div
                      className={`h-full ${bar.color} rounded-full`}
                      style={{ width: `${Math.min(100, Math.max(4, Math.round((bar.val / maxCashBar) * 100)))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#080E1C] border border-white/10 text-xs text-[#A7B2C7]">
              আর্থিক বাজেট ও লেজার তথ্য শুধুমাত্র Owner, Manager এবং Accountant-এর জন্য অনুমোদিত।
            </div>
          )}

          {/* Recent Activity Feed */}
          <div className="pt-3 border-t border-white/10 space-y-2">
            <div className="text-xs font-bold text-[#D6AE55]">সাম্প্রতিক কার্যক্রম (Recent Activity)</div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {(auditLogs.length > 0 ? auditLogs.slice(0, 5) : (adminDb.dailyReports || []).slice(0, 4)).map((item: any) => (
                <div key={item.id} className="text-[11px] bg-[#080E1C]/80 px-3 py-2 rounded-lg border border-white/5 flex justify-between gap-2">
                  <span className="text-slate-200 truncate">
                    {item.action ? `${item.user}: ${item.action} — ${item.details}` : `${item.projectId} F${item.floorNum}: ${item.progressNotes}`}
                  </span>
                  <span className="text-[#A7B2C7] font-mono-tabular shrink-0">{item.timestamp || item.date}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 2. PROJECT & FLOOR-WISE MANAGEMENT
// ==========================================
export function ProjectsAndFloorsPanel({
  adminDb,
  authToken,
  currentUser,
  refreshData,
  onNavigateTab,
  uiDirective,
  onScreenContextChange,
}: ErpModuleProps) {
  const canCreateProject = ["Owner", "Manager"].includes(currentUser?.role);
  const canUpdateFloor = ["Owner", "Manager", "Project Supervisor"].includes(currentUser?.role);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [address, setAddress] = useState("Faridpur, Bangladesh");
  const [floorsCount, setFloorsCount] = useState(4);
  const [contractedArea, setContractedArea] = useState(8000);
  const [contractAmount, setContractAmount] = useState(1800000);
  const [createFolder, setCreateFolder] = useState(true);
  const [savingProj, setSavingProj] = useState(false);

  const [expandedProj, setExpandedProj] = useState<string>(adminDb.projects?.[0]?.id || "");
  const [editingFloorKey, setEditingFloorKey] = useState<string>("");
  const [floorAreaDone, setFloorAreaDone] = useState<number>(0);
  const [floorTiles, setFloorTiles] = useState("Pending");
  const [floorMarble, setFloorMarble] = useState("Pending");
  const [floorGranite, setFloorGranite] = useState("Pending");
  const [floorQuality, setFloorQuality] = useState("Pending");
  const [floorNotes, setFloorNotes] = useState("");
  const [savingFloor, setSavingFloor] = useState(false);
  const [focusedFloorKey, setFocusedFloorKey] = useState<string>("");
  const [aiPrepNotice, setAiPrepNotice] = useState<string>("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const floorRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const projects = adminDb.projects || [];

  useEffect(() => {
    const floorNumMatch = editingFloorKey.includes(":") ? Number(editingFloorKey.split(":")[1]) : undefined;
    onScreenContextChange?.({
      selectedProjectId: expandedProj || undefined,
      selectedFloorNum: floorNumMatch,
    });
  }, [expandedProj, editingFloorKey, onScreenContextChange]);

  useEffect(() => {
    if (!uiDirective) return;
    if (uiDirective.targetTab && uiDirective.targetTab !== "projects" && !uiDirective.expandProjectId && !uiDirective.openFloorEditor) {
      return;
    }

    if (uiDirective.expandProjectId) {
      setExpandedProj(uiDirective.expandProjectId);
    }

    if (uiDirective.openFloorEditor) {
      const draft = uiDirective.openFloorEditor;
      setExpandedProj(draft.projectId);
      const key = `${draft.projectId}:${draft.floorNum}`;
      setEditingFloorKey(key);
      setFocusedFloorKey(key);
      if (draft.completedArea !== undefined) setFloorAreaDone(Number(draft.completedArea) || 0);
      if (draft.tilesStatus) setFloorTiles(draft.tilesStatus);
      if (draft.marbleStatus) setFloorMarble(draft.marbleStatus);
      if (draft.graniteStatus) setFloorGranite(draft.graniteStatus);
      if (draft.qualityStatus) setFloorQuality(draft.qualityStatus);
      if (draft.notes !== undefined) setFloorNotes(draft.notes);
      setAiPrepNotice(uiDirective.bannerText || `AI দ্বারা ${draft.projectId} · Floor ${draft.floorNum} ফর্ম প্রস্তুত হয়েছে।`);
      setTimeout(() => {
        floorRefs.current[key]?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 120);
    } else if (uiDirective.focusEntityId && uiDirective.focusEntityId.includes(":F")) {
      const [pId, fStr] = uiDirective.focusEntityId.split(":F");
      const key = `${pId}:${Number(fStr)}`;
      setExpandedProj(pId);
      setFocusedFloorKey(key);
      setAiPrepNotice(uiDirective.bannerText || "");
      setTimeout(() => {
        floorRefs.current[key]?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 120);
    }
  }, [uiDirective]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProj(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          name,
          clientName,
          clientPhone,
          address,
          floorsCount,
          contractedArea,
          contractAmount,
          createDocumentFolder: createFolder,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "প্রজেক্ট তৈরি করা যায়নি।" });
      } else {
        setFeedback({ type: "ok", text: `নতুন প্রজেক্ট ${data.project.id} সফলভাবে তৈরি হয়েছে!` });
        setName("");
        setClientName("");
        setClientPhone("");
        setShowCreate(false);
        setExpandedProj(data.project.id);
        await refreshData();
      }
    } catch {
      setFeedback({ type: "err", text: "সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে।" });
    } finally {
      setSavingProj(false);
    }
  };

  const startEditFloor = (projId: string, fl: any) => {
    const key = `${projId}:${fl.floorNum}`;
    setEditingFloorKey(key);
    setFocusedFloorKey(key);
    setAiPrepNotice("");
    setFloorAreaDone(Number(fl.completedArea) || 0);
    setFloorTiles(fl.tilesStatus || "Pending");
    setFloorMarble(fl.marbleStatus || "Pending");
    setFloorGranite(fl.graniteStatus || "Pending");
    setFloorQuality(fl.qualityStatus || "Pending");
    setFloorNotes(fl.notes || "");
    setFeedback(null);
  };

  const saveFloorUpdate = async (projId: string, fl: any) => {
    if (floorAreaDone > Number(fl.area || 0)) {
      setFeedback({ type: "err", text: `সম্পন্ন এলাকা ফ্লোরের মোট এলাকা (${fl.area} sq ft)-এর বেশি হতে পারবে না।` });
      return;
    }
    setSavingFloor(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/projects/${encodeURIComponent(projId)}/floors/${fl.floorNum}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          completedArea: floorAreaDone,
          tilesStatus: floorTiles,
          marbleStatus: floorMarble,
          graniteStatus: floorGranite,
          qualityStatus: floorQuality,
          notes: floorNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "ফ্লোর আপডেট ব্যর্থ হয়েছে।" });
      } else {
        setFeedback({ type: "ok", text: `${projId} ফ্লোর ${fl.floorNum} আপডেট সংরক্ষিত হয়েছে।` });
        setEditingFloorKey("");
        setAiPrepNotice("");
        await refreshData();
      }
    } catch {
      setFeedback({ type: "err", text: "সার্ভার সংযোগে ত্রুটি।" });
    } finally {
      setSavingFloor(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">প্রজেক্ট ও ফ্লোর-ভিত্তিক ট্র্যাকিং</h2>
          <p className="text-xs text-[#A7B2C7]">ফ্লোর অনুযায়ী টাইলস, মার্বেল, গ্রানাইট অগ্রগতি ও কোয়ালিটি নিয়ন্ত্রণ</p>
        </div>
        {canCreateProject && (
          <button
            type="button"
            onClick={() => setShowCreate((s) => !s)}
            className="min-h-[44px] px-4 py-2 bg-[#D6AE55] hover:bg-[#E2C070] text-[#080E1C] text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{showCreate ? "ফর্ম বন্ধ করুন" : "নতুন প্রজেক্ট যোগ করুন"}</span>
          </button>
        )}
      </div>

      {aiPrepNotice && (
        <div className="p-3.5 rounded-xl text-xs font-semibold bg-[#121B30] border border-[#D6AE55]/70 text-[#D6AE55] flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{aiPrepNotice}</span>
          </span>
          <button type="button" onClick={() => setAiPrepNotice("")} className="text-[11px] text-slate-300 hover:text-white shrink-0">
            বন্ধ করুন
          </button>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-medium border ${
            feedback.type === "ok"
              ? "bg-emerald-950/70 border-emerald-500/40 text-emerald-200"
              : "bg-red-950/70 border-red-500/40 text-red-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {showCreate && canCreateProject && (
        <form onSubmit={handleCreateProject} className="erp-glass-card rounded-2xl p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#D6AE55]">নতুন নির্মাণ প্রজেক্ট নিবন্ধন</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[#A7B2C7] mb-1">প্রজেক্টের নাম *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="যেমন: পদ্মা গ্র্যান্ড রেসিডেন্স"
                className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
              />
            </div>
            <div>
              <label className="block text-[#A7B2C7] mb-1">ক্লায়েন্টের নাম *</label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="জনাব করিম সাহেব"
                className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
              />
            </div>
            <div>
              <label className="block text-[#A7B2C7] mb-1">ক্লায়েন্ট মোবাইল</label>
              <input
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+88017..."
                className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[#A7B2C7] mb-1">ঠিকানা / সাইট লোকেশন</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
              />
            </div>
            <div>
              <label className="block text-[#A7B2C7] mb-1">ফ্লোর সংখ্যা</label>
              <input
                type="number"
                min={1}
                max={40}
                value={floorsCount}
                onChange={(e) => setFloorsCount(Math.max(1, Number(e.target.value) || 1))}
                className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[#A7B2C7] mb-1">চুক্তিকৃত ক্ষেত্রফল (Sq Ft)</label>
              <input
                type="number"
                min={100}
                value={contractedArea}
                onChange={(e) => setContractedArea(Math.max(100, Number(e.target.value) || 100))}
                className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-[#A7B2C7] mb-1">চুক্তিমূল্য (BDT ৳)</label>
              <input
                type="number"
                min={0}
                value={contractAmount}
                onChange={(e) => setContractAmount(Math.max(0, Number(e.target.value) || 0))}
                className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-2 pt-4">
              <input
                id="auto-doc-folder"
                type="checkbox"
                checked={createFolder}
                onChange={(e) => setCreateFolder(e.target.checked)}
                className="w-4 h-4 accent-[#D6AE55]"
              />
              <label htmlFor="auto-doc-folder" className="text-slate-200 cursor-pointer">
                স্বয়ংক্রিয়ভাবে ডকুমেন্ট ভল্টে প্রজেক্ট মাস্টার ফোল্ডার তৈরি করুন
              </label>
            </div>
          </div>
          <button
            type="submit"
            disabled={savingProj}
            className="min-h-[44px] px-5 py-2.5 bg-[#D6AE55] hover:bg-[#E2C070] text-[#080E1C] font-bold rounded-xl"
          >
            {savingProj ? "সংরক্ষণ হচ্ছে..." : "প্রজেক্ট সংরক্ষণ করুন"}
          </button>
        </form>
      )}

      {/* Project List */}
      <div className="space-y-4">
        {projects.map((p: any) => {
          const floors = p.floors || [];
          const totalArea = floors.reduce((a: number, f: any) => a + (Number(f.area) || 0), 0) || Number(p.contractedArea) || 1;
          const doneArea = floors.reduce((a: number, f: any) => a + (Number(f.completedArea) || 0), 0);
          const pct = Math.min(100, Math.round((doneArea / totalArea) * 100));
          const isOpen = expandedProj === p.id;

          return (
            <div key={p.id} className="erp-glass-card rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono-tabular font-bold text-[#D6AE55]">{p.id}</span>
                    <span className="text-[#A7B2C7]">·</span>
                    <span className="text-emerald-300 font-semibold">{p.status}</span>
                  </div>
                  <h3 className="text-lg font-bold text-white">{p.name}</h3>
                  <p className="text-xs text-[#A7B2C7]">
                    {p.address} · ক্লায়েন্ট: {p.clientName} ({p.clientPhone || "N/A"})
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right font-mono-tabular">
                    <div className="text-sm font-bold text-[#D6AE55]">৳ {Number(p.contractAmount || 0).toLocaleString()}</div>
                    <div className="text-xs text-[#A7B2C7]">{pct}% ({doneArea.toLocaleString()}/{totalArea.toLocaleString()} sq ft)</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedProj(isOpen ? "" : p.id)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#080E1C] border border-white/10 text-white"
                    aria-label="Toggle floor details"
                  >
                    {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div className="w-full h-2 bg-[#080E1C] rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-[#D6AE55] to-emerald-400" style={{ width: `${pct}%` }} />
              </div>

              {isOpen && (
                <div className="space-y-3 pt-2 border-t border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#D6AE55]">ফ্লোর-ভিত্তিক অগ্রগতি ({floors.length}টি ফ্লোর)</span>
                    <button
                      type="button"
                      onClick={() => onNavigateTab("documents")}
                      className="text-sky-300 hover:underline inline-flex items-center gap-1"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>ডকুমেন্ট ফোল্ডার দেখুন</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {floors.map((f: any) => {
                      const fKey = `${p.id}:${f.floorNum}`;
                      const isEditing = editingFloorKey === fKey;
                      const isFocused = focusedFloorKey === fKey;
                      const fPct = f.area > 0 ? Math.min(100, Math.round((Number(f.completedArea || 0) / Number(f.area)) * 100)) : 0;

                      return (
                        <div
                          key={f.floorNum}
                          ref={(el) => {
                            floorRefs.current[fKey] = el;
                          }}
                          className={`bg-[#080E1C]/90 p-4 rounded-xl border text-xs space-y-2.5 transition-all ${
                            isFocused
                              ? "border-[#D6AE55] ring-2 ring-[#D6AE55]/50 shadow-[0_0_24px_rgba(214,174,85,0.22)]"
                              : "border-white/10"
                          }`}
                        >
                          <div className="flex justify-between items-center font-bold text-white">
                            <span>{f.floorName || `Floor ${f.floorNum}`}</span>
                            <span className="font-mono-tabular text-[#D6AE55]">
                              {f.completedArea}/{f.area} sq ft ({fPct}%)
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-[#121B30] rounded-full overflow-hidden">
                            <div className="h-full bg-[#D6AE55]" style={{ width: `${fPct}%` }} />
                          </div>
                          <div className="text-[11px] text-[#A7B2C7] space-y-0.5">
                            <div>টাইলস: <span className="text-white">{f.tilesStatus}</span> · মার্বেল: <span className="text-white">{f.marbleStatus}</span></div>
                            <div>গ্রানাইট: <span className="text-white">{f.graniteStatus}</span> · QC: <span className="text-emerald-300">{f.qualityStatus || "Pending"}</span></div>
                            {f.notes && <div className="text-slate-300 italic pt-1">নোট: {f.notes}</div>}
                          </div>

                          {canUpdateFloor && !isEditing && (
                            <button
                              type="button"
                              onClick={() => startEditFloor(p.id, f)}
                              className="w-full min-h-[40px] py-1.5 bg-[#121B30] hover:bg-[#192644] border border-[#D6AE55]/30 text-[#D6AE55] font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>অগ্রগতি আপডেট</span>
                            </button>
                          )}

                          {isEditing && (
                            <div className="pt-2 border-t border-white/10 space-y-2">
                              <div>
                                <label className="block text-[11px] text-[#A7B2C7] mb-0.5">সম্পন্ন এলাকা (সর্বোচ্চ {f.area} sq ft)</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={f.area}
                                  value={floorAreaDone}
                                  onChange={(e) => setFloorAreaDone(Math.max(0, Number(e.target.value) || 0))}
                                  className="w-full min-h-[40px] px-2.5 py-1.5 bg-[#121B30] border border-white/15 rounded-lg text-white font-mono-tabular"
                                />
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                {[
                                  { label: "টাইলস", val: floorTiles, set: setFloorTiles },
                                  { label: "মার্বেল", val: floorMarble, set: setFloorMarble },
                                  { label: "গ্রানাইট", val: floorGranite, set: setFloorGranite },
                                  { label: "কোয়ালিটি", val: floorQuality, set: setFloorQuality },
                                ].map((sel) => (
                                  <div key={sel.label}>
                                    <label className="block text-[10px] text-[#A7B2C7]">{sel.label}</label>
                                    <select
                                      value={sel.val}
                                      onChange={(e) => sel.set(e.target.value)}
                                      className="w-full min-h-[38px] px-2 py-1 bg-[#121B30] border border-white/15 rounded-lg text-[11px] text-white"
                                    >
                                      <option value="Pending">Pending</option>
                                      <option value="In Progress">In Progress</option>
                                      <option value="Completed">Completed</option>
                                      <option value="Passed">Passed</option>
                                    </select>
                                  </div>
                                ))}
                              </div>
                              <input
                                type="text"
                                value={floorNotes}
                                onChange={(e) => setFloorNotes(e.target.value)}
                                placeholder="ফ্লোরের কাজ সম্পর্কিত নোট..."
                                className="w-full min-h-[38px] px-2.5 py-1.5 bg-[#121B30] border border-white/15 rounded-lg text-white"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={savingFloor}
                                  onClick={() => saveFloorUpdate(p.id, f)}
                                  className="flex-1 min-h-[40px] bg-[#D6AE55] text-[#080E1C] font-bold rounded-lg"
                                >
                                  {savingFloor ? "সেভ হচ্ছে..." : "সেভ"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingFloorKey("")}
                                  className="px-3 min-h-[40px] bg-[#121B30] text-slate-300 rounded-lg border border-white/10"
                                >
                                  বাতিল
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ==========================================
// 3. HR, EMPLOYEES, ATTENDANCE, LEAVE & PAYROLL
// ==========================================
export function HrEmployeesPanel({
  adminDb,
  authToken,
  currentUser,
  refreshData,
  onSelectEmpForId,
  initialSubTab = "directory",
  uiDirective,
}: ErpModuleProps & { initialSubTab?: "directory" | "attendance" | "leave" | "payroll" }) {
  const canManageHr = ["Owner", "Manager"].includes(currentUser?.role);
  const canPrepPayroll = ["Owner", "Manager", "Accountant"].includes(currentUser?.role);
  const isOwner = currentUser?.role === "Owner";

  const [subTab, setSubTab] = useState<"directory" | "attendance" | "leave" | "payroll">(initialSubTab);
  const [search, setSearch] = useState("");
  useEffect(() => {
    if (uiDirective?.targetTab === "employees" && uiDirective.searchQuery !== undefined && uiDirective.searchQuery !== null) {
      setSubTab("directory");
      setSearch(uiDirective.searchQuery);
    }
  }, [uiDirective]);
  const [showEmpForm, setShowEmpForm] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [empName, setEmpName] = useState("");
  const [empPhone, setEmpPhone] = useState("");
  const [empDesignation, setEmpDesignation] = useState("Tiles Mason");
  const [empDept, setEmpDept] = useState("Finishing & Tiling");
  const [empSalaryType, setEmpSalaryType] = useState<"Daily" | "Monthly">("Daily");
  const [empSalaryAmount, setEmpSalaryAmount] = useState(950);
  const [empShift, setEmpShift] = useState("Day (8 AM - 5 PM)");
  const [empProject, setEmpProject] = useState(adminDb.projects?.[0]?.id || "PRJ-001");
  const [empPhotoUrl, setEmpPhotoUrl] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Attendance state
  const [attEmpId, setAttEmpId] = useState(adminDb.employees?.[0]?.id || "");
  const [attProjId, setAttProjId] = useState(adminDb.projects?.[0]?.id || "PRJ-001");
  const [attStatus, setAttStatus] = useState<"Present" | "Half-Day" | "Absent">("Present");
  const [attOvertime, setAttOvertime] = useState(0);

  // Leave state
  const [leaveEmpId, setLeaveEmpId] = useState(adminDb.employees?.[0]?.id || "");
  const [leaveType, setLeaveType] = useState("Casual");
  const [leaveStart, setLeaveStart] = useState(getTodayStr());
  const [leaveEnd, setLeaveEnd] = useState(getTodayStr());
  const [leaveReason, setLeaveReason] = useState("");

  // Payroll state
  const [payEmpId, setPayEmpId] = useState(adminDb.employees?.[0]?.id || "");
  const [payMonth, setPayMonth] = useState("December 2026");
  const [payBonus, setPayBonus] = useState(0);
  const [payDeductions, setPayDeductions] = useState(0);

  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const employees = adminDb.employees || [];
  const filteredEmps = employees.filter((e: any) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(e.name).toLowerCase().includes(q) ||
      String(e.id).toLowerCase().includes(q) ||
      String(e.designation).toLowerCase().includes(q) ||
      String(e.phone).toLowerCase().includes(q)
    );
  });

  const handleEmpPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    const url = await uploadSitePhoto(file, authToken, "employee");
    if (url) setEmpPhotoUrl(url);
    setUploadingPhoto(false);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          name: empName,
          phone: empPhone,
          designation: empDesignation,
          department: empDept,
          salaryType: empSalaryType,
          salaryAmount: empSalaryAmount,
          shift: empShift,
          assignedProject: empProject,
          photoUrl: empPhotoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "কর্মী তথ্য সেভ করা যায়নি।" });
      } else {
        setMsg({ type: "ok", text: `কর্মী ${data.employee.name} (${data.employee.id}) সংরক্ষিত হয়েছে!` });
        setShowEmpForm(false);
        setEditingId("");
        setEmpName("");
        setEmpPhone("");
        setEmpPhotoUrl("");
        await refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleMarkAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          employeeId: attEmpId || employees[0]?.id,
          projectId: attProjId,
          status: attStatus,
          overtimeHours: attOvertime,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "হাজিরা সেভ করা যায়নি।" });
      } else {
        setMsg({ type: "ok", text: `${data.attendance.employeeName} — ${data.attendance.status} নথিভুক্ত হয়েছে।` });
        await refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRequestLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          employeeId: leaveEmpId || employees[0]?.id,
          type: leaveType,
          startDate: leaveStart,
          endDate: leaveEnd,
          reason: leaveReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "ছুটির আবেদন জমা হয়নি।" });
      } else {
        setMsg({ type: "ok", text: `ছুটির আবেদন ${data.leave.id} জমা হয়েছে।` });
        setLeaveReason("");
        await refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveDecision = async (id: string, status: "Approved" | "Rejected") => {
    const res = await fetch(`/api/admin/leave/${encodeURIComponent(id)}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setMsg({ type: "ok", text: `ছুটি ${id} -> ${status}` });
      await refreshData();
    }
  };

  const handlePreparePayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const emp = employees.find((x: any) => x.id === payEmpId) || employees[0];
      if (!emp) return;
      const res = await fetch("/api/admin/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          employeeId: emp.id,
          month: payMonth,
          baseSalary: emp.salaryType === "Daily" ? Number(emp.salaryAmount) * 26 : Number(emp.salaryAmount),
          bonus: payBonus,
          deductions: payDeductions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "পে-রোল প্রস্তুত হয়নি।" });
      } else {
        setMsg({ type: "ok", text: `${data.payroll.employeeName}-এর পে-রোল প্রস্তুত (মালিকের অনুমোদনের অপেক্ষায়)।` });
        setPayBonus(0);
        setPayDeductions(0);
        await refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleApprovePayroll = async (id: string) => {
    const res = await fetch(`/api/admin/payroll/${encodeURIComponent(id)}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: "err", text: data.error || "অনুমোদন করা যায়নি।" });
    } else {
      setMsg({ type: "ok", text: `পে-রোল ${id} Owner কর্তৃক চূড়ান্ত অনুমোদিত!` });
      await refreshData();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">কর্মী, হাজিরা, ছুটি ও পে-রোল (HR)</h2>
          <p className="text-xs text-[#A7B2C7]">স্ক্যানেবল ডিজিটাল আইডি কার্ড, শিফট ও ওভারটাইম ব্যবস্থাপনা</p>
        </div>
        <div className="flex flex-wrap gap-1.5 bg-[#080E1C] p-1 rounded-xl border border-white/10">
          {[
            { id: "directory", label: "কর্মী তালিকা" },
            { id: "attendance", label: "হাজিরা" },
            { id: "leave", label: "ছুটি" },
            { id: "payroll", label: "পে-রোল" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as any)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                subTab === t.id ? "bg-[#D6AE55] text-[#080E1C]" : "text-[#A7B2C7] hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div
          className={`p-3 rounded-xl text-xs font-medium border ${
            msg.type === "ok"
              ? "bg-emerald-950/70 border-emerald-500/40 text-emerald-200"
              : "bg-red-950/70 border-red-500/40 text-red-200"
          }`}
        >
          {msg.text}
        </div>
      )}

      {subTab === "directory" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#A7B2C7] absolute left-3 top-3.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="নাম, আইডি বা পদবি দিয়ে খুঁজুন..."
                className="w-full min-h-[44px] pl-9 pr-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-xs text-white"
              />
            </div>
            {canManageHr && (
              <button
                type="button"
                onClick={() => {
                  setEditingId("");
                  setEmpName("");
                  setEmpPhone("");
                  setShowEmpForm((s) => !s);
                }}
                className="min-h-[44px] px-4 py-2 bg-[#D6AE55] text-[#080E1C] text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{showEmpForm ? "বন্ধ করুন" : "নতুন কর্মী যোগ"}</span>
              </button>
            )}
          </div>

          {showEmpForm && canManageHr && (
            <form onSubmit={handleSaveEmployee} className="erp-glass-card rounded-2xl p-5 space-y-4 text-xs">
              <h3 className="text-sm font-bold text-[#D6AE55]">{editingId ? `কর্মী এডিট (${editingId})` : "নতুন কর্মী যুক্ত করুন"}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  placeholder="কর্মীর পূর্ণ নাম *"
                  className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
                />
                <input
                  type="tel"
                  required
                  value={empPhone}
                  onChange={(e) => setEmpPhone(e.target.value)}
                  placeholder="মোবাইল নম্বর *"
                  className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
                />
                <input
                  type="text"
                  value={empDesignation}
                  onChange={(e) => setEmpDesignation(e.target.value)}
                  placeholder="পদবি (Tiles Mason / Supervisor)"
                  className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
                />
                <input
                  type="text"
                  value={empDept}
                  onChange={(e) => setEmpDept(e.target.value)}
                  placeholder="বিভাগ (Finishing & Tiling)"
                  className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
                />
                <select
                  value={empSalaryType}
                  onChange={(e) => setEmpSalaryType(e.target.value as any)}
                  className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
                >
                  <option value="Daily">দৈনিক মজুরি (Daily)</option>
                  <option value="Monthly">মাসিক বেতন (Monthly)</option>
                </select>
                <input
                  type="number"
                  min={0}
                  value={empSalaryAmount}
                  onChange={(e) => setEmpSalaryAmount(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="বেতনের পরিমাণ (৳)"
                  className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
                />
                <input
                  type="text"
                  value={empShift}
                  onChange={(e) => setEmpShift(e.target.value)}
                  placeholder="শিফট সময়"
                  className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
                />
                <select
                  value={empProject}
                  onChange={(e) => setEmpProject(e.target.value)}
                  className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
                >
                  {(adminDb.projects || []).map((p: any) => (
                    <option key={p.id} value={p.id}>{p.id} · {p.name}</option>
                  ))}
                </select>
                <div className="flex items-center gap-2">
                  <label className="min-h-[44px] px-3 py-2 bg-[#121B30] border border-[#D6AE55]/40 text-white rounded-xl cursor-pointer inline-flex items-center gap-1.5">
                    <ImagePlus className="w-4 h-4 text-[#D6AE55]" />
                    <span>{uploadingPhoto ? "আপলোড..." : "ছবি দিন"}</span>
                    <input type="file" accept="image/*" onChange={handleEmpPhoto} className="hidden" />
                  </label>
                  {empPhotoUrl && <img src={empPhotoUrl} alt="" className="w-10 h-10 rounded-lg object-cover border border-[#D6AE55]" />}
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] px-5 py-2.5 bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl"
              >
                {busy ? "সংরক্ষণ হচ্ছে..." : "কর্মী সংরক্ষণ করুন"}
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredEmps.map((emp: any) => (
              <div key={emp.id} className="erp-glass-card rounded-2xl p-4 flex flex-col justify-between gap-3 text-xs">
                <div className="flex items-start gap-3">
                  {emp.photoUrl ? (
                    <img src={emp.photoUrl} alt={emp.name} className="w-12 h-12 rounded-xl object-cover border border-[#D6AE55]/50 shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-[#080E1C] border border-[#D6AE55]/40 flex items-center justify-center font-bold text-[#D6AE55] shrink-0">
                      {emp.name?.slice(0, 2)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-mono-tabular text-[#D6AE55]">{emp.id} · {emp.status}</div>
                    <div className="text-sm font-bold text-white truncate">{emp.name}</div>
                    <div className="text-[#A7B2C7]">{emp.designation} · {emp.assignedProject}</div>
                    <div className="text-[11px] text-slate-300 font-mono-tabular mt-0.5">{emp.phone}</div>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <div className="font-mono-tabular text-[#D6AE55] font-bold">
                    {emp.salaryAmount ? `৳ ${Number(emp.salaryAmount).toLocaleString()} (${emp.salaryType})` : "বেতন সীমাবদ্ধ"}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {canManageHr && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(emp.id);
                          setEmpName(emp.name);
                          setEmpPhone(emp.phone);
                          setEmpDesignation(emp.designation);
                          setEmpDept(emp.department || "Finishing & Tiling");
                          setEmpSalaryType(emp.salaryType || "Daily");
                          setEmpSalaryAmount(Number(emp.salaryAmount) || 900);
                          setEmpShift(emp.shift || "Day (8 AM - 5 PM)");
                          setEmpProject(emp.assignedProject || "PRJ-001");
                          setEmpPhotoUrl(emp.photoUrl || "");
                          setShowEmpForm(true);
                        }}
                        className="min-h-[38px] px-2.5 bg-[#080E1C] border border-white/15 rounded-lg text-slate-200"
                      >
                        এডিট
                      </button>
                    )}
                    {onSelectEmpForId && (
                      <button
                        type="button"
                        onClick={() => onSelectEmpForId(emp)}
                        className="min-h-[38px] px-2.5 bg-[#D6AE55] text-[#080E1C] font-bold rounded-lg inline-flex items-center gap-1"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>ID</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === "attendance" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleMarkAttendance} className="erp-glass-card rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#D6AE55]">দৈনিক হাজিরা ও ওভারটাইম এন্ট্রি</h3>
            <select
              value={attEmpId}
              onChange={(e) => setAttEmpId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
            >
              {employees.map((e: any) => (
                <option key={e.id} value={e.id}>{e.id} · {e.name} ({e.designation})</option>
              ))}
            </select>
            <select
              value={attProjId}
              onChange={(e) => setAttProjId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
            >
              {(adminDb.projects || []).map((p: any) => (
                <option key={p.id} value={p.id}>{p.id} · {p.name}</option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              {(["Present", "Half-Day", "Absent"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setAttStatus(st)}
                  className={`min-h-[44px] rounded-xl font-bold border ${
                    attStatus === st ? "bg-[#D6AE55] text-[#080E1C] border-[#D6AE55]" : "bg-[#080E1C] text-slate-300 border-white/15"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-[#A7B2C7] mb-1">ওভারটাইম (ঘণ্টা)</label>
              <input
                type="number"
                min={0}
                max={12}
                value={attOvertime}
                onChange={(e) => setAttOvertime(Math.max(0, Number(e.target.value) || 0))}
                className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
              />
            </div>
            <button type="submit" disabled={busy} className="w-full min-h-[44px] bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">
              হাজিরা নথিভুক্ত করুন
            </button>
          </form>

          <div className="erp-glass-card rounded-2xl p-5 space-y-2.5 max-h-[420px] overflow-y-auto">
            <h3 className="text-sm font-bold text-white">সাম্প্রতিক হাজিরা লগ ({(adminDb.attendance || []).length})</h3>
            {(adminDb.attendance || []).map((a: any) => (
              <div key={a.id} className="flex justify-between items-center text-xs bg-[#080E1C] p-3 rounded-xl border border-white/5">
                <div>
                  <div className="font-semibold text-white">{a.employeeName} ({a.employeeId})</div>
                  <div className="text-[11px] text-[#A7B2C7]">
                    {a.projectId} · {a.date} {a.overtimeHours > 0 ? `· OT ${a.overtimeHours}h` : ""}
                  </div>
                </div>
                <span className={`font-bold ${a.status === "Present" ? "text-emerald-400" : a.status === "Half-Day" ? "text-amber-400" : "text-red-400"}`}>
                  {a.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === "leave" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleRequestLeave} className="erp-glass-card rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#D6AE55]">ছুটির আবেদন জমা</h3>
            <select
              value={leaveEmpId}
              onChange={(e) => setLeaveEmpId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
            >
              {employees.map((e: any) => (
                <option key={e.id} value={e.id}>{e.id} · {e.name}</option>
              ))}
            </select>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
            >
              <option value="Casual">নৈমিত্তিক ছুটি (Casual)</option>
              <option value="Sick">অসুস্থতাজনিত ছুটি (Sick)</option>
              <option value="Emergency">জরুরি পারিবারিক ছুটি</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={leaveStart} onChange={(e) => setLeaveStart(e.target.value)} className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
              <input type="date" value={leaveEnd} onChange={(e) => setLeaveEnd(e.target.value)} className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
            </div>
            <input
              type="text"
              required
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              placeholder="ছুটির কারণ লিখুন..."
              className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
            />
            <button type="submit" disabled={busy} className="w-full min-h-[44px] bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">
              ছুটির আবেদন পাঠান
            </button>
          </form>

          <div className="erp-glass-card rounded-2xl p-5 space-y-2.5 max-h-[420px] overflow-y-auto text-xs">
            <h3 className="text-sm font-bold text-white">ছুটির তালিকা ({(adminDb.leaveRequests || []).length})</h3>
            {(adminDb.leaveRequests || []).map((l: any) => (
              <div key={l.id} className="bg-[#080E1C] p-3.5 rounded-xl border border-white/10 space-y-2">
                <div className="flex justify-between font-bold text-white">
                  <span>{l.employeeName} · {l.type}</span>
                  <span className={l.status === "Approved" ? "text-emerald-400" : l.status === "Rejected" ? "text-red-400" : "text-amber-300"}>
                    {l.status}
                  </span>
                </div>
                <div className="text-[#A7B2C7]">{l.startDate} → {l.endDate} · {l.reason}</div>
                {canManageHr && l.status === "Pending" && (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => handleLeaveDecision(l.id, "Approved")} className="min-h-[36px] px-3 bg-emerald-700 text-white font-bold rounded-lg">
                      অনুমোদন
                    </button>
                    <button type="button" onClick={() => handleLeaveDecision(l.id, "Rejected")} className="min-h-[36px] px-3 bg-red-900 text-red-100 font-bold rounded-lg">
                      বাতিল
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === "payroll" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {canPrepPayroll && (
            <form onSubmit={handlePreparePayroll} className="erp-glass-card rounded-2xl p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#D6AE55]">মাসিক পে-রোল প্রস্তুত</h3>
              <select
                value={payEmpId}
                onChange={(e) => setPayEmpId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
              >
                {employees.map((e: any) => (
                  <option key={e.id} value={e.id}>{e.id} · {e.name} (৳{e.salaryAmount} {e.salaryType})</option>
                ))}
              </select>
              <input
                type="text"
                value={payMonth}
                onChange={(e) => setPayMonth(e.target.value)}
                placeholder="মাস (যেমন: December 2026)"
                className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[#A7B2C7] mb-1">বোনাস / ওভারটাইম (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={payBonus}
                    onChange={(e) => setPayBonus(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[#A7B2C7] mb-1">অগ্রিম / কর্তন (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={payDeductions}
                    onChange={(e) => setPayDeductions(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
                  />
                </div>
              </div>
              <button type="submit" disabled={busy} className="w-full min-h-[44px] bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">
                পে-রোল তৈরি করুন
              </button>
            </form>
          )}

          <div className="erp-glass-card rounded-2xl p-5 space-y-2.5 max-h-[420px] overflow-y-auto text-xs">
            <h3 className="text-sm font-bold text-white">পে-রোল স্টেটাস (Owner চূড়ান্ত অনুমোদন)</h3>
            {(adminDb.payroll || []).length === 0 ? (
              <p className="text-[#A7B2C7]">এই রোলের জন্য বেতন তথ্য সীমাবদ্ধ বা এখনো তৈরি হয়নি।</p>
            ) : (
              (adminDb.payroll || []).map((p: any) => (
                <div key={p.id} className="flex flex-wrap justify-between items-center gap-2 bg-[#080E1C] p-3.5 rounded-xl border border-white/10">
                  <div>
                    <div className="font-bold text-white">{p.employeeName} · {p.month}</div>
                    <div className="text-[#A7B2C7]">
                      Base ৳{Number(p.baseSalary).toLocaleString()} + Bonus ৳{Number(p.bonus || 0).toLocaleString()} - Ded ৳{Number(p.deductions || 0).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-[#D6AE55] font-bold">৳ {Number(p.netSalary).toLocaleString()}</span>
                    {p.status === "Approved" ? (
                      <span className="text-emerald-400 font-bold">Approved</span>
                    ) : isOwner ? (
                      <button
                        type="button"
                        onClick={() => handleApprovePayroll(p.id)}
                        className="min-h-[36px] px-3 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg"
                      >
                        Approve
                      </button>
                    ) : (
                      <span className="text-amber-300">Pending Owner</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 4. DAILY SITE REPORTS & WORKFLOW TASKS
// ==========================================
export function DailyReportsPanel({
  adminDb,
  authToken,
  currentUser,
  refreshData,
  uiDirective,
}: ErpModuleProps) {
  const canLog = ["Owner", "Manager", "Project Supervisor"].includes(currentUser?.role);
  const [projectId, setProjectId] = useState(adminDb.projects?.[0]?.id || "PRJ-001");
  const [floorNum, setFloorNum] = useState(1);
  const [workersCount, setWorkersCount] = useState(8);
  const [completedSqFt, setCompletedSqFt] = useState(320);
  const [materialsUsed, setMaterialsUsed] = useState("Porcelain Tiles, Adhesive, Spacer");
  const [progressNotes, setProgressNotes] = useState("");
  const [expenses, setExpenses] = useState(0);
  const [photoUrl, setPhotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (uiDirective?.prefillForm?.module === "reports") {
      const f = uiDirective.prefillForm.fields || {};
      if (f.projectId) setProjectId(String(f.projectId));
      if (f.floorNum) setFloorNum(Number(f.floorNum) || 1);
      if (f.completedSqFt !== undefined) setCompletedSqFt(Number(f.completedSqFt) || 0);
      if (f.workersCount !== undefined) setWorkersCount(Number(f.workersCount) || 1);
      if (f.progressNotes) setProgressNotes(String(f.progressNotes));
      setMsg({ type: "ok", text: uiDirective.bannerText || "AI দ্বারা দৈনিক রিপোর্ট ফর্ম প্রস্তুত করা হয়েছে — যাচাই করে সেভ করুন।" });
    }
  }, [uiDirective]);

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const url = await uploadSitePhoto(file, authToken, "site_report");
    if (url) setPhotoUrl(url);
    setUploading(false);
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          projectId,
          floorNum,
          workersCount,
          completedSqFt,
          materialsUsed,
          progressNotes,
          expenses,
          photoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "রিপোর্ট সংরক্ষণ হয়নি।" });
      } else {
        setMsg({ type: "ok", text: `দৈনিক সাইট রিপোর্ট ${data.report.id} সফলভাবে সংরক্ষিত হয়েছে!` });
        setProgressNotes("");
        setPhotoUrl("");
        await refreshData();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white">দৈনিক সাইট ওয়ার্ক রিপোর্ট</h2>
        <p className="text-xs text-[#A7B2C7]">ফ্লোর-ভিত্তিক সম্পন্ন কাজ, জনবল, উপকরণ ও সাইট ছবি সংরক্ষণ</p>
      </div>

      {msg && (
        <div
          className={`p-3 rounded-xl text-xs font-medium border ${
            msg.type === "ok"
              ? "bg-emerald-950/70 border-emerald-500/40 text-emerald-200"
              : "bg-red-950/70 border-red-500/40 text-red-200"
          }`}
        >
          {msg.text}
        </div>
      )}

      {canLog && (
        <form onSubmit={submitReport} className="erp-glass-card rounded-2xl p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#D6AE55]">নতুন সাইট রিপোর্ট লিখুন</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
            >
              {(adminDb.projects || []).map((p: any) => (
                <option key={p.id} value={p.id}>{p.id} · {p.name}</option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={floorNum}
              onChange={(e) => setFloorNum(Math.max(1, Number(e.target.value) || 1))}
              placeholder="ফ্লোর নং"
              className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
            />
            <input
              type="number"
              min={0}
              value={completedSqFt}
              onChange={(e) => setCompletedSqFt(Math.max(0, Number(e.target.value) || 0))}
              placeholder="সম্পন্ন কাজ (sq ft)"
              className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
            />
            <input
              type="number"
              min={1}
              value={workersCount}
              onChange={(e) => setWorkersCount(Math.max(1, Number(e.target.value) || 1))}
              placeholder="কর্মী সংখ্যা"
              className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={materialsUsed}
              onChange={(e) => setMaterialsUsed(e.target.value)}
              placeholder="ব্যবহৃত মালামাল..."
              className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
            />
            <input
              type="number"
              min={0}
              value={expenses}
              onChange={(e) => setExpenses(Math.max(0, Number(e.target.value) || 0))}
              placeholder="সাইট খরচ (৳)"
              className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
            />
          </div>
          <textarea
            rows={2}
            required
            value={progressNotes}
            onChange={(e) => setProgressNotes(e.target.value)}
            placeholder="আজকের কাজের বিস্তারিত বিবরণ লিখুন..."
            className="w-full px-3 py-2.5 bg-[#080E1C] border border-white/15 rounded-xl text-white"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label className="min-h-[44px] px-3.5 py-2 bg-[#121B30] border border-[#D6AE55]/40 text-white rounded-xl cursor-pointer inline-flex items-center gap-1.5">
                <ImagePlus className="w-4 h-4 text-[#D6AE55]" />
                <span>{uploading ? "আপলোড হচ্ছে..." : "সাইট ছবি তুলুন / আপলোড"}</span>
                <input type="file" accept="image/*" capture="environment" onChange={handlePhoto} className="hidden" />
              </label>
              {photoUrl && <img src={photoUrl} alt="Site preview" className="w-12 h-10 object-cover rounded-lg border border-[#D6AE55]" />}
            </div>
            <button type="submit" disabled={saving || uploading} className="min-h-[44px] px-5 py-2.5 bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">
              {saving ? "জমা হচ্ছে..." : "রিপোর্ট সংরক্ষণ করুন"}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {(adminDb.dailyReports || []).map((r: any) => (
          <div key={r.id} className="erp-glass-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-4 justify-between text-xs">
            <div className="space-y-1.5 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-white">
                <span>{r.id} · {r.projectId} · Floor {r.floorNum} ({r.date})</span>
                <span className="text-[#D6AE55] font-mono-tabular">{r.completedSqFt} sq ft · {r.status}</span>
              </div>
              <p className="text-slate-200 leading-relaxed">{r.progressNotes}</p>
              <p className="text-[#A7B2C7]">
                উপকরণ: {r.materialsUsed} · জনবল: {r.workersCount} জন · সুপারভাইজার: {r.supervisor}
                {Number(r.expenses) > 0 ? ` · খরচ: ৳${Number(r.expenses).toLocaleString()}` : ""}
              </p>
            </div>
            {r.photoUrl && (
              <img src={r.photoUrl} alt={r.id} className="w-full sm:w-28 h-28 sm:h-20 object-cover rounded-xl border border-white/15 shrink-0" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function TasksWorkflowPanel({
  adminDb,
  authToken,
  currentUser,
  refreshData,
  uiDirective,
}: ErpModuleProps) {
  const canCreate = ["Owner", "Manager", "Project Supervisor"].includes(currentUser?.role);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState(adminDb.projects?.[0]?.id || "PRJ-001");
  const [floorNum, setFloorNum] = useState(1);
  const [assignedToId, setAssignedToId] = useState(adminDb.employees?.[0]?.id || "");
  const [priority, setPriority] = useState<"Low" | "Medium" | "High" | "Urgent">("High");
  const [dueDate, setDueDate] = useState(getTodayStr());
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (uiDirective?.prefillForm?.module === "tasks") {
      const f = uiDirective.prefillForm.fields || {};
      if (f.projectId) setProjectId(String(f.projectId));
      if (f.floorNum) setFloorNum(Number(f.floorNum) || 1);
      if (f.title) setTitle(String(f.title));
      if (f.description) setDescription(String(f.description));
      if (["Low", "Medium", "High", "Urgent"].includes(String(f.priority))) setPriority(f.priority);
      setMsg({ type: "ok", text: uiDirective.bannerText || "AI দ্বারা নতুন টাস্ক ফর্ম প্রস্তুত করা হয়েছে — যাচাই করে তৈরি করুন।" });
    }
  }, [uiDirective]);

  const today = getTodayStr();
  const tasks = (adminDb.tasks || []).filter((t: any) => filterStatus === "All" || t.status === filterStatus);

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ title, description, projectId, floorNum, assignedToId, priority, dueDate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "টাস্ক তৈরি হয়নি।" });
      } else {
        setMsg({ type: "ok", text: `নতুন টাস্ক ${data.task.id} যুক্ত হয়েছে!` });
        setTitle("");
        setDescription("");
        await refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = async (taskId: string, status: string) => {
    const res = await fetch(`/api/admin/tasks/${encodeURIComponent(taskId)}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await refreshData();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">টাস্ক, শিডিউল ও ওয়ার্কফ্লো</h2>
          <p className="text-xs text-[#A7B2C7]">সাইট কর্মীদের দৈনিক লক্ষ্য, সময়সীমা ও ওভারডিউ সতর্কতা</p>
        </div>
        <div className="flex flex-wrap gap-1.5 bg-[#080E1C] p-1 rounded-xl border border-white/10">
          {["All", "Todo", "In Progress", "Review", "Done"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold ${
                filterStatus === st ? "bg-[#D6AE55] text-[#080E1C]" : "text-[#A7B2C7] hover:text-white"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className={`p-3 rounded-xl text-xs border ${msg.type === "ok" ? "bg-emerald-950/70 border-emerald-500/40 text-emerald-200" : "bg-red-950/70 border-red-500/40 text-red-200"}`}>
          {msg.text}
        </div>
      )}

      {canCreate && (
        <form onSubmit={createTask} className="erp-glass-card rounded-2xl p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-[#D6AE55]">নতুন টাস্ক অ্যাসাইন করুন</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="টাস্কের শিরোনাম (যেমন: Floor 3 Epoxy Grouting)"
              className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
            />
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
            >
              {(adminDb.projects || []).map((p: any) => (
                <option key={p.id} value={p.id}>{p.id} · {p.name}</option>
              ))}
            </select>
            <select
              value={assignedToId}
              onChange={(e) => setAssignedToId(e.target.value)}
              className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
            >
              {(adminDb.employees || []).map((e: any) => (
                <option key={e.id} value={e.id}>{e.id} · {e.name}</option>
              ))}
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
            >
              <option value="Low">Low Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="High">High Priority</option>
              <option value="Urgent">Urgent</option>
            </select>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
            />
            <input
              type="number"
              min={1}
              value={floorNum}
              onChange={(e) => setFloorNum(Math.max(1, Number(e.target.value) || 1))}
              placeholder="ফ্লোর নং"
              className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="সংক্ষিপ্ত নির্দেশনা..."
              className="flex-1 min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white"
            />
            <button type="submit" disabled={busy} className="min-h-[44px] px-5 py-2 bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">
              টাস্ক তৈরি করুন
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {tasks.map((t: any) => {
          const isOverdue = t.status !== "Done" && t.dueDate && t.dueDate < today;
          return (
            <div key={t.id} className={`erp-glass-card rounded-2xl p-4 space-y-3 text-xs ${isOverdue ? "border-red-500/50" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular font-bold text-[#D6AE55]">{t.id}</span>
                    <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                      t.priority === "Urgent" ? "bg-red-950 text-red-200 border border-red-500/40"
                        : t.priority === "High" ? "bg-amber-950 text-amber-200 border border-amber-500/40"
                        : "bg-[#080E1C] text-[#A7B2C7]"
                    }`}>
                      {t.priority}
                    </span>
                    {isOverdue && <span className="text-[10px] font-bold text-red-400">OVERDUE</span>}
                  </div>
                  <h4 className="text-sm font-bold text-white mt-1">{t.title}</h4>
                  {t.description && <p className="text-[#A7B2C7] mt-0.5">{t.description}</p>}
                </div>
                <span className="text-[11px] font-mono-tabular text-[#A7B2C7] shrink-0">{t.dueDate}</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <span className="text-[#A7B2C7]">{t.projectId} F{t.floorNum} · {t.assignedToName}</span>
                <select
                  value={t.status}
                  onChange={(e) => updateStatus(t.id, e.target.value)}
                  className="min-h-[38px] px-2.5 py-1 bg-[#080E1C] border border-[#D6AE55]/40 rounded-lg text-xs font-bold text-[#D6AE55]"
                >
                  <option value="Todo">Todo</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Review">Review</option>
                  <option value="Done">Done</option>
                </select>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
