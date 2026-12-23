import React, { useState } from "react";
import {
  Send,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  RotateCcw,
  Sparkles,
  ArrowLeft,
  History,
} from "lucide-react";
import { LiveWaveIcon } from "./LiveVoiceOrbHUD";
import type { ExecutionStepItem, PendingConfirmation, ScreenContext } from "./workspaceTypes";

export interface CompactWorkspaceHistoryItem {
  id: string;
  role: "user" | "assistant";
  text: string;
  actions?: string[];
  targetTab?: string | null;
}

interface CompactAiWorkspaceProps {
  open: boolean;
  onToggleOpen: () => void;
  screenContext: ScreenContext;
  steps: ExecutionStepItem[];
  history: CompactWorkspaceHistoryItem[];
  busy: boolean;
  errorText: string;
  pendingConfirm: PendingConfirmation | null;
  onSendCommand: (text: string) => Promise<void>;
  onConfirmAction: () => Promise<void>;
  onCancelConfirm: () => void;
  onActivateLiveVoice: () => void;
  voiceLiveActive: boolean;
  onNavigateTab: (tab: string) => void;
  onResetWorkspace: () => void;
}

export const CompactAiWorkspace: React.FC<CompactAiWorkspaceProps> = ({
  open,
  onToggleOpen,
  screenContext,
  steps,
  history,
  busy,
  errorText,
  pendingConfirm,
  onSendCommand,
  onConfirmAction,
  onCancelConfirm,
  onActivateLiveVoice,
  voiceLiveActive,
  onNavigateTab,
  onResetWorkspace,
}) => {
  const [input, setInput] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = input.trim();
    if (!clean || busy) return;
    setInput("");
    await onSendCommand(clean);
  };

  const contextLabelParts = [screenContext.activeTab];
  if (screenContext.selectedProjectId) contextLabelParts.push(screenContext.selectedProjectId);
  if (screenContext.selectedFloorNum) contextLabelParts.push(`Floor ${screenContext.selectedFloorNum}`);
  const contextLabel = contextLabelParts.join(" · ");

  const latestReply = [...history].reverse().find((h) => h.role === "assistant");

  const quickChips =
    screenContext.activeTab === "projects"
      ? [
          "এই প্রজেক্টের Floor 2-এর Marble Progress আপডেট করো",
          "টাইলস ও স্টক ঘাটতি চেক করো",
        ]
      : [
          "PRJ-001 Floor 2 Marble Progress খোলো",
          "ডকুমেন্ট ভল্টে প্রজেক্ট ফোল্ডার খুঁজো",
          "এই স্ক্রিনের PDF রিপোর্ট দেখাও",
        ];

  if (!open) {
    return (
      <div className="no-print fixed bottom-[72px] sm:bottom-20 lg:bottom-6 right-3 left-auto sm:right-6 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleOpen}
          className="min-h-[44px] sm:min-h-[48px] px-3 sm:px-3.5 py-2 rounded-2xl bg-[#0B1224]/95 hover:bg-[#121B30] backdrop-blur-xl border border-[#D6AE55]/60 text-white text-xs font-bold inline-flex items-center gap-1.5 sm:gap-2 shadow-[0_12px_36px_rgba(0,0,0,0.65)] transition-transform active:scale-95"
        >
          <Sparkles className="w-4 h-4 text-[#D6AE55]" />
          <span className="hidden sm:inline">AI ওয়ার্কস্পেস</span>
          <span className="inline sm:hidden">AI</span>
          <ChevronUp className="w-4 h-4 text-[#A7B2C7]" />
        </button>

        <button
          type="button"
          onClick={onActivateLiveVoice}
          aria-label="Open Ira Live Voice Mode"
          className="min-h-[44px] sm:min-h-[48px] pl-2 pr-3.5 sm:pl-2.5 sm:pr-4 py-2 rounded-2xl bg-gradient-to-r from-[#0C2444] via-[#0E3F5C] to-[#1B2B4B] hover:from-[#12325C] hover:to-[#243B64] text-white font-bold text-xs flex items-center gap-2 shadow-[0_14px_40px_rgba(56,189,248,0.35)] border border-[#D6AE55]/70 transition-transform active:scale-95"
        >
          <div className="relative w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-tr from-[#38BDF8] via-[#10B981] to-[#D6AE55] p-[2px] flex items-center justify-center shrink-0">
            <div className="w-full h-full rounded-full bg-[#070E1C] flex items-center justify-center text-[#D6AE55]">
              <LiveWaveIcon active={voiceLiveActive} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div className="text-left leading-tight">
            <div className="text-[11px] font-bold text-white">ইরা</div>
            <div className="text-[9px] text-[#D6AE55]">লাইভ ভয়েস</div>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className="no-print fixed bottom-16 lg:bottom-5 left-2.5 right-2.5 sm:left-auto sm:right-6 sm:w-[440px] z-40 bg-[#080E1C]/96 backdrop-blur-2xl border border-[#D6AE55]/55 rounded-2xl shadow-[0_24px_75px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col max-h-[65vh]">
      {/* Compact Header with Live Screen Context */}
      <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#0C1D3A] to-[#121B30] border-b border-white/10 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#D6AE55] shrink-0" />
            <span className="text-xs font-bold text-white truncate">লাইভ AI ওয়ার্কস্পেস</span>
          </div>
          <div className="text-[10px] font-mono-tabular text-[#D6AE55] truncate mt-0.5">
            স্ক্রিন: {contextLabel}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowHistory((h) => !h)}
            title="Action History"
            className={`min-h-[36px] min-w-[36px] px-2 rounded-xl border text-[11px] inline-flex items-center gap-1 ${
              showHistory ? "bg-[#D6AE55] text-[#080E1C] border-[#D6AE55] font-bold" : "bg-[#080E1C] text-slate-300 border-white/15"
            }`}
          >
            <History className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onActivateLiveVoice}
            title="ইরা লাইভ ভয়েস"
            className="min-h-[36px] px-2.5 rounded-xl bg-gradient-to-r from-sky-700 to-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 border border-sky-300/40"
          >
            <LiveWaveIcon active={voiceLiveActive} className="w-3.5 h-3.5 text-[#D6AE55]" />
            <span>ভয়েস</span>
          </button>
          <button
            type="button"
            onClick={onToggleOpen}
            aria-label="Minimize Workspace"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-[#080E1C] border border-white/15 text-slate-300 hover:text-white"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body: Live Stepper + Latest Reply OR Action History */}
      <div className="p-3 overflow-y-auto space-y-2.5 text-xs">
        {showHistory ? (
          <div className="space-y-2 max-h-48 overflow-y-auto">
            <div className="flex items-center justify-between text-[11px] text-[#A7B2C7]">
              <span>সাম্প্রতিক কথোপকথন ও অ্যাকশন</span>
              <button type="button" onClick={() => setShowHistory(false)} className="text-[#D6AE55] font-semibold inline-flex items-center gap-1">
                <ArrowLeft className="w-3 h-3" /> ফিরে যান
              </button>
            </div>
            {history.slice(-6).map((item) => (
              <div
                key={item.id}
                className={`p-2.5 rounded-xl ${
                  item.role === "user"
                    ? "bg-[#D6AE55]/20 border border-[#D6AE55]/40 text-white"
                    : "bg-[#121B30] border border-white/10 text-slate-200"
                }`}
              >
                <div className="font-semibold text-[10px] text-[#D6AE55] mb-0.5">
                  {item.role === "user" ? "আপনি" : "ইরা"}
                </div>
                <div className="leading-relaxed">{item.text}</div>
                {item.actions && item.actions.length > 0 && (
                  <div className="mt-1 text-[10px] text-emerald-300">{item.actions.join(" · ")}</div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* Live Execution Steps Timeline */}
            {steps.length > 0 && (
              <div className="bg-[#0B1224] border border-white/10 rounded-xl p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold text-[#D6AE55]">
                  <span>লাইভ অ্যাকশন ধাপসমূহ</span>
                  <button type="button" onClick={onResetWorkspace} className="text-[#A7B2C7] hover:text-white inline-flex items-center gap-0.5">
                    <RotateCcw className="w-3 h-3" /> রিসেট
                  </button>
                </div>
                {steps.map((st) => (
                  <div key={st.id} className="flex items-center gap-2 text-[11px]">
                    {st.status === "done" && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    {st.status === "active" && <Clock className="w-3.5 h-3.5 text-sky-400 animate-spin shrink-0" />}
                    {st.status === "awaiting_confirm" && <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                    {st.status === "error" && <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                    {st.status === "pending" && <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                    <span className={st.status === "error" ? "text-rose-300" : st.status === "awaiting_confirm" ? "text-amber-200 font-semibold" : "text-slate-200"}>
                      {st.label}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Confirmation Card for Sensitive Actions */}
            {pendingConfirm && (
              <div className="p-3 rounded-xl bg-amber-950/70 border border-amber-500/60 space-y-2">
                <div className="flex items-center gap-1.5 text-amber-200 font-bold text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>নিরাপত্তা অনুমোদন প্রয়োজন</span>
                </div>
                <p className="text-[11px] text-amber-100 leading-relaxed">{pendingConfirm.summary}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onConfirmAction}
                    className="flex-1 min-h-[38px] px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-[11px]"
                  >
                    অনুমোদন ও সম্পন্ন করুন
                  </button>
                  <button
                    type="button"
                    onClick={onCancelConfirm}
                    className="min-h-[38px] px-3 bg-[#080E1C] border border-white/15 text-slate-300 rounded-lg text-[11px]"
                  >
                    বাতিল
                  </button>
                </div>
              </div>
            )}

            {/* Error Recovery Banner */}
            {errorText && (
              <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-200 text-[11px] flex items-center justify-between gap-2">
                <span>{errorText}</span>
                <button type="button" onClick={onResetWorkspace} className="px-2 py-1 bg-rose-900 rounded text-[10px] font-bold shrink-0">
                  ঠিক করুন
                </button>
              </div>
            )}

            {/* Latest Agent Bubble */}
            {latestReply && !pendingConfirm && (
              <div className="bg-[#121B30] border border-white/10 rounded-xl p-2.5 space-y-1.5">
                <div className="text-[11px] text-slate-100 leading-relaxed">{latestReply.text}</div>
                {latestReply.targetTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab(latestReply.targetTab!)}
                    className="text-[10px] px-2 py-0.5 bg-[#080E1C] border border-[#D6AE55]/40 text-[#D6AE55] rounded font-semibold"
                  >
                    খোলা স্ক্রিন: {latestReply.targetTab}
                  </button>
                )}
              </div>
            )}

            {/* Quick Contextual Bengali Chips */}
            <div className="flex flex-wrap gap-1.5">
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={busy}
                  onClick={() => void onSendCommand(chip)}
                  className="px-2.5 py-1 rounded-lg bg-[#121B30] hover:bg-[#192644] border border-white/10 text-[10px] text-slate-200 text-left"
                >
                  {chip}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Android Thumb-Friendly Input Footer (Zero Mic Icons — uses LiveWaveIcon) */}
      <form onSubmit={handleSubmit} className="p-2.5 border-t border-white/10 bg-[#060B16] flex items-center gap-2">
        <button
          type="button"
          onClick={onActivateLiveVoice}
          aria-label="Start Live Voice"
          className="min-h-[42px] min-w-[42px] rounded-xl bg-gradient-to-tr from-[#38BDF8] via-[#10B981] to-[#D6AE55] p-[2px] shrink-0"
        >
          <div className="w-full h-full rounded-[10px] bg-[#070E1C] flex items-center justify-center text-[#D6AE55]">
            <LiveWaveIcon active={voiceLiveActive} className="w-4 h-4" />
          </div>
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="ইরাকে নির্দেশ লিখুন..."
          className="flex-1 min-h-[42px] px-3 py-2 bg-[#0D1628] border border-white/15 rounded-xl text-xs text-white focus:border-[#D6AE55] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || busy}
          aria-label="Send AI command"
          className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-[#D6AE55] hover:bg-[#E2C070] disabled:opacity-40 text-[#080E1C] font-bold shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
