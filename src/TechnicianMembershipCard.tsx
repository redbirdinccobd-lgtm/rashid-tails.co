import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import html2canvas from "html2canvas";
import { Download, Printer, ShieldCheck, AlertTriangle, CheckCircle2, QrCode, ExternalLink } from "lucide-react";
import type { TechnicianProfile } from "./marketplaceTypes";

const OFFICIAL_LOGO = "/assets/aistudio/a_clean_modern_glossy_corporate_logo_branding_im_0bb95c00.png";

export function TechnicianMembershipCard({
  technician,
  lang = "bn",
  baseUrl,
  onNavigate,
  showActions = true,
}: {
  technician: TechnicianProfile;
  lang?: "bn" | "en";
  baseUrl?: string;
  onNavigate?: (path: string) => void;
  showActions?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [downloading, setDownloading] = useState(false);

  const origin = (
    baseUrl ||
    (typeof window !== "undefined" ? window.location.origin : "https://www.rashidtiles.com")
  ).replace(/\/+$/, "");

  const isApproved =
    technician.verificationStatus === "Approved" &&
    technician.cardStatus === "Active" &&
    Boolean(technician.membershipId);

  const verifyPath = `/verify/${technician.membershipId || technician.id}`;
  const verifyUrl = `${origin}${verifyPath}`;

  useEffect(() => {
    QRCode.toDataURL(verifyUrl, {
      width: 240,
      margin: 1,
      color: { dark: "#080E1C", light: "#FFFFFF" },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [verifyUrl]);

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(cardRef.current, {
        scale: 2.5,
        backgroundColor: "#080E1C",
        useCORS: true,
      });
      const link = document.createElement("a");
      link.download = `${technician.membershipId || technician.id}-rashid-tiles-card.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div
        ref={cardRef}
        className="print-only-sheet relative max-w-xl mx-auto rounded-2xl overflow-hidden border-2 border-[#D9B66F] shadow-[0_24px_60px_rgba(0,0,0,0.65)] text-[#F5F0E9]"
        style={{
          background:
            "radial-gradient(circle at 12% 15%, rgba(217,182,111,0.18), transparent 45%), linear-gradient(135deg, #080E1C 0%, #102B4E 55%, #0A1324 100%)",
        }}
      >
        {/* Subtle Brand Logo Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.06]"
        >
          <img src={OFFICIAL_LOGO} alt="" className="w-72 h-72 object-contain select-none" />
        </div>

        {/* Top Corporate Header */}
        <div className="relative z-10 px-5 py-4 border-b border-[#D9B66F]/35 bg-[#070B14]/75 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={OFFICIAL_LOGO}
              alt="Rashid Tiles & Solutions"
              className="w-11 h-11 object-contain rounded-lg border border-[#D9B66F]/60 bg-[#0A1324] p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold text-white truncate">
                RASHID TILES &amp; SOLUTIONS
              </div>
              <div className="text-[11px] text-[#D9B66F] truncate">
                {lang === "bn"
                  ? "অনুমোদিত টাইলস টেকনিশিয়ান মেম্বারশিপ কার্ড"
                  : "Verified Tile Technician Membership Card"}
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            {isApproved ? (
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>VERIFIED</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{technician.cardStatus.toUpperCase()}</span>
              </div>
            )}
            <div className="text-[10px] text-slate-300 font-mono-tabular">www.rashidtiles.com</div>
          </div>
        </div>

        {/* Card Body */}
        <div className="relative z-10 p-5 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-8 flex items-start gap-4">
            <img
              src={technician.photoUrl}
              alt={technician.fullName}
              className="w-24 h-28 rounded-xl object-cover object-top border-2 border-[#D9B66F] bg-[#091120] shrink-0 shadow-lg"
            />
            <div className="min-w-0 space-y-1.5">
              <div>
                <h3 className="text-lg font-bold text-white leading-tight truncate">
                  {lang === "bn" ? technician.fullNameBn || technician.fullName : technician.fullName}
                </h3>
                {technician.fullNameBn && technician.fullNameBn !== technician.fullName && (
                  <div className="text-xs text-slate-300 truncate">{technician.fullName}</div>
                )}
              </div>

              <div className="text-xs font-mono-tabular font-bold text-[#D9B66F]">
                ID: {isApproved ? technician.membershipId : "PENDING APPROVAL"}
              </div>

              <div className="text-xs text-slate-200 leading-relaxed">
                <div>
                  <span className="text-slate-400">{lang === "bn" ? "দক্ষতা: " : "Trade: "}</span>
                  <span className="font-semibold">{technician.categories.slice(0, 3).join(" · ")}</span>
                </div>
                <div>
                  <span className="text-slate-400">{lang === "bn" ? "অঞ্চল: " : "Location: "}</span>
                  <span>
                    {technician.upazila}, {technician.district}
                  </span>
                </div>
                <div className="font-mono-tabular text-[11px] text-slate-300">
                  {lang === "bn" ? "নিবন্ধন: " : "Reg: "}
                  {technician.registeredDate}
                  {technician.membershipIssuedAt ? ` · Issue: ${technician.membershipIssuedAt}` : ""}
                  {technician.membershipExpiryAt ? ` · Exp: ${technician.membershipExpiryAt}` : ""}
                </div>
              </div>
            </div>
          </div>

          <div className="sm:col-span-4 flex flex-col items-center justify-center">
            <div className="bg-white p-2 rounded-xl border-2 border-[#D9B66F] shadow-md">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="Membership Verification QR" className="w-24 h-24 object-contain" />
              ) : (
                <div className="w-24 h-24 flex items-center justify-center text-[#080E1C]">
                  <QrCode className="w-10 h-10" />
                </div>
              )}
            </div>
            <div className="text-[10px] text-[#D9B66F] font-semibold mt-1.5 text-center">
              {lang === "bn" ? "QR স্ক্যান করে যাচাই করুন" : "Scan QR to Verify"}
            </div>
          </div>
        </div>

        {/* Legal Network Disclaimer Footer */}
        <div className="relative z-10 px-5 py-3 bg-[#070B14]/85 border-t border-white/10 text-[10px] text-slate-300 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            {lang === "bn"
              ? "এই কার্ডটি রশিদ টাইলস অ্যান্ড সলিউশনস-এর ভেরিফায়েড কোম্পানি নেটওয়ার্ক সদস্যপদ নিশ্চিত করে। এটি কোনো সরকারি লাইসেন্স নয়।"
              : "Verified Company Network Membership issued by Rashid Tiles & Solutions. NOT a government-issued trade license."}
          </span>
          <span className="font-mono-tabular text-[#D9B66F] shrink-0">
            Status: {technician.verificationStatus}
          </span>
        </div>
      </div>

      {showActions && (
        <div className="no-print flex flex-wrap items-center justify-center gap-2.5">
          {isApproved ? (
            <>
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadPng}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 shadow"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloading ? "তৈরি হচ্ছে..." : lang === "bn" ? "কার্ড ডাউনলোড (PNG)" : "Download Card (PNG)"}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 bg-[#102B4E] hover:bg-[#173B6B] border border-[#D9B66F]/40 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5 text-[#D9B66F]" />
                <span>{lang === "bn" ? "প্রিন্ট / PDF সেভ" : "Print / Save as PDF"}</span>
              </button>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate(verifyPath)}
                  className="px-4 py-2 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{lang === "bn" ? "পাবলিক ভেরিফিকেশন পেজ" : "Public Verify Page"}</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </>
          ) : (
            <div className="px-4 py-2.5 bg-amber-950/60 border border-amber-500/40 rounded-lg text-xs text-amber-200 text-center max-w-lg">
              {lang === "bn"
                ? "অ্যাডমিন আপনার এনআইডি ও কাজের অভিজ্ঞতা যাচাই করে অনুমোদন দিলে এই কার্ডটি সক্রিয় হবে এবং PNG/PDF ডাউনলোড করতে পারবেন।"
                : "Your membership card will activate with downloadable PNG/PDF and QR verification once approved by Rashid Tiles Admin."}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
