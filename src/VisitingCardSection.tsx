import React, { useState, useEffect } from "react";
import QRCode from "qrcode";
import {
  Phone,
  Download,
  ExternalLink,
  Printer,
  Globe,
  MessageCircle,
  MapPin,
  Mail,
  QrCode,
} from "lucide-react";

export const TILE_WORK_SAMPLES = [
  {
    src: "/src/assets/images/bd_tile_installation_1796910161521.jpg",
    labelBn: "ফ্লোর টাইলস",
    labelEn: "Floor Tiles",
  },
  {
    src: "/src/assets/images/luxury_marble_flooring_1796910159214.jpg",
    labelBn: "মার্বেল ফ্লোর",
    labelEn: "Marble Work",
  },
  {
    src: "/src/assets/images/bd_granite_staircase_work_1796910571052.jpg",
    labelBn: "গ্রানাইট সিঁড়ি",
    labelEn: "Granite Stairs",
  },
  {
    src: "/src/assets/images/bd_washroom_luxury_1796919853605.jpg",
    labelBn: "ওয়াশরুম টাইলস",
    labelEn: "Washroom Tiles",
  },
];

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src) && !src.startsWith(window.location.origin)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  objectTop = false
) {
  const imgRatio = img.width / (img.height || 1);
  const boxRatio = w / (h || 1);
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = objectTop ? 0 : (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

interface VisitingCardSectionProps {
  owner: any;
  officialLogo: string;
  defaultOwnerPhoto: string;
  ownerProfileUrl: string;
  appBaseUrl: string;
  onDownloadVCard: () => void;
  onDownloadOwnerHtml: () => void;
  onNavigate: (path: string) => void;
}

export function VisitingCardSection({
  owner,
  officialLogo,
  defaultOwnerPhoto,
  ownerProfileUrl,
  appBaseUrl,
  onDownloadVCard,
  onDownloadOwnerHtml,
  onNavigate,
}: VisitingCardSectionProps) {
  const [profileQrUrl, setProfileQrUrl] = useState<string>("");
  const [whatsappQrUrl, setWhatsappQrUrl] = useState<string>("");
  const [activeQrTab, setActiveQrTab] = useState<"profile" | "whatsapp">("profile");
  const [exportingPng, setExportingPng] = useState(false);

  const whatsappNumber = String(owner.whatsapp || "8801721942124").replace(/[^0-9]/g, "");
  const whatsappLink = `https://wa.me/${whatsappNumber}`;

  useEffect(() => {
    QRCode.toDataURL(ownerProfileUrl, {
      width: 480,
      margin: 1,
      color: { dark: "#1B3B66", light: "#FFFFFF" },
    })
      .then(setProfileQrUrl)
      .catch(() => setProfileQrUrl(""));

    QRCode.toDataURL(whatsappLink, {
      width: 480,
      margin: 1,
      color: { dark: "#065F46", light: "#FFFFFF" },
    })
      .then(setWhatsappQrUrl)
      .catch(() => setWhatsappQrUrl(""));
  }, [ownerProfileUrl, whatsappLink]);

  // Exact Standard Visiting Card PNG Download: 3.5" x 2.0" at 300 DPI (1050 x 600 px)
  const downloadPerfectPngCard = async () => {
    setExportingPng(true);
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }

      const W = 1050;
      const H = 600;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Light Navy Blue multi-layer gradient backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, "#234975");
      bgGrad.addColorStop(0.55, "#346297");
      bgGrad.addColorStop(1, "#1D3E66");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Soft ambient highlight
      const glow = ctx.createRadialGradient(260, 120, 20, 260, 120, 480);
      glow.addColorStop(0, "rgba(147, 197, 253, 0.20)");
      glow.addColorStop(1, "rgba(30, 62, 102, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural tile-grid hairline pattern
      ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= W; gx += 75) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 0; gy <= H; gy += 75) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // Outer gold trim frame
      ctx.strokeStyle = "#E4C170";
      ctx.lineWidth = 4;
      drawRoundedRectPath(ctx, 14, 14, W - 28, H - 28, 22);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
      ctx.lineWidth = 1;
      drawRoundedRectPath(ctx, 22, 22, W - 44, H - 44, 16);
      ctx.stroke();

      // Load images in parallel
      const qrDataUrl =
        profileQrUrl ||
        (await QRCode.toDataURL(ownerProfileUrl, {
          width: 480,
          margin: 1,
          color: { dark: "#1B3B66", light: "#FFFFFF" },
        }));

      const [logoImg, ownerImg, qrImg, ...tileImgs] = await Promise.all([
        loadImageSafe(officialLogo),
        loadImageSafe(owner.photoUrl || defaultOwnerPhoto),
        loadImageSafe(qrDataUrl),
        ...TILE_WORK_SAMPLES.map((s) => loadImageSafe(s.src)),
      ]);

      // Top Header Band
      if (logoImg) {
        ctx.save();
        drawRoundedRectPath(ctx, 44, 38, 62, 62, 12);
        ctx.clip();
        ctx.fillStyle = "#162E4D";
        ctx.fillRect(44, 38, 62, 62);
        drawImageCover(ctx, logoImg, 44, 38, 62, 62);
        ctx.restore();

        ctx.strokeStyle = "#E4C170";
        ctx.lineWidth = 2;
        drawRoundedRectPath(ctx, 44, 38, 62, 62, 12);
        ctx.stroke();
      }

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 26px 'Hind Siliguri', 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(
        owner.companyBn || "রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস",
        122,
        64
      );

      ctx.fillStyle = "#F3D999";
      ctx.font = "600 15px 'Hind Siliguri', 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(
        "Rashid Tiles & Flooring Solutions  •  ডিজাইন • নির্মাণ • স্থায়িত্ব",
        122,
        90
      );

      // Header divider line
      ctx.strokeStyle = "rgba(228, 193, 112, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(44, 114);
      ctx.lineTo(W - 44, 114);
      ctx.stroke();

      // Left Zone: Owner Avatar + Identity & Contact
      if (ownerImg) {
        ctx.save();
        drawRoundedRectPath(ctx, 44, 134, 146, 174, 16);
        ctx.clip();
        ctx.fillStyle = "#1A365D";
        ctx.fillRect(44, 134, 146, 174);
        drawImageCover(ctx, ownerImg, 44, 134, 146, 174, true);
        ctx.restore();

        ctx.strokeStyle = "#E4C170";
        ctx.lineWidth = 2.5;
        drawRoundedRectPath(ctx, 44, 134, 146, 174, 16);
        ctx.stroke();
      }

      // Owner Name & Role
      const infoX = 212;
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 32px 'Hind Siliguri', sans-serif";
      ctx.fillText(owner.nameBn || "মোঃ রশিদ আহমেদ", infoX, 168);

      ctx.fillStyle = "#F5D78E";
      ctx.font = "600 18px 'Hind Siliguri', sans-serif";
      ctx.fillText(
        `${owner.designationBn || "প্রতিষ্ঠাতা ও স্বত্বাধিকারী"}  (${owner.nameEn || "Md. Rashid Ahmed"})`,
        infoX,
        196
      );

      // Contact rows
      ctx.fillStyle = "#F1F5F9";
      ctx.font = "600 18px 'JetBrains Mono', 'Hind Siliguri', sans-serif";
      ctx.fillText(`মোবাইল:  ${owner.phone || "+8801721942124"}`, infoX, 232);

      ctx.fillStyle = "#A7F3D0";
      ctx.font = "600 17px 'Hind Siliguri', 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(`WhatsApp:  +${whatsappNumber}`, infoX, 260);

      ctx.fillStyle = "#E2E8F0";
      ctx.font = "500 16px 'Plus Jakarta Sans', 'Hind Siliguri', sans-serif";
      ctx.fillText(`ইমেল:  ${owner.email || "info@rashidtiles.com"}`, infoX, 286);

      ctx.fillStyle = "#CBD5E1";
      ctx.font = "500 16px 'Hind Siliguri', sans-serif";
      ctx.fillText(
        `ঠিকানা:  ${owner.address || "অম্বিকাপুর, ফরিদপুর, বাংলাদেশ"}`,
        infoX,
        312
      );

      // Tile & Marble Work Gallery Strip (Standard Quality Showcase)
      ctx.fillStyle = "#F3D999";
      ctx.font = "600 15px 'Hind Siliguri', sans-serif";
      ctx.fillText("টাইলস, মার্বেল ও গ্রানাইট কাজের নমুনা:", 44, 344);

      const thumbW = 160;
      const thumbH = 112;
      const thumbGap = 16;
      const thumbY = 358;

      TILE_WORK_SAMPLES.forEach((sample, idx) => {
        const tx = 44 + idx * (thumbW + thumbGap);
        const tImg = tileImgs[idx];
        ctx.save();
        drawRoundedRectPath(ctx, tx, thumbY, thumbW, thumbH, 12);
        ctx.clip();
        ctx.fillStyle = "#19365A";
        ctx.fillRect(tx, thumbY, thumbW, thumbH);
        if (tImg) {
          drawImageCover(ctx, tImg, tx, thumbY, thumbW, thumbH);
        }
        // Subtle bottom scrim for caption legibility
        const scrim = ctx.createLinearGradient(0, thumbY + 62, 0, thumbY + thumbH);
        scrim.addColorStop(0, "rgba(15, 34, 58, 0)");
        scrim.addColorStop(1, "rgba(12, 28, 48, 0.88)");
        ctx.fillStyle = scrim;
        ctx.fillRect(tx, thumbY, thumbW, thumbH);
        ctx.restore();

        ctx.strokeStyle = "rgba(228, 193, 112, 0.55)";
        ctx.lineWidth = 1.5;
        drawRoundedRectPath(ctx, tx, thumbY, thumbW, thumbH, 12);
        ctx.stroke();

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "600 13px 'Hind Siliguri', sans-serif";
        ctx.fillText(sample.labelBn, tx + 10, thumbY + thumbH - 10);
      });

      // Right Zone: Scannable QR Code Panel
      const qrPanelX = 762;
      const qrPanelY = 134;
      const qrPanelW = 244;
      const qrPanelH = 336;

      ctx.fillStyle = "rgba(15, 36, 62, 0.45)";
      drawRoundedRectPath(ctx, qrPanelX, qrPanelY, qrPanelW, qrPanelH, 16);
      ctx.fill();
      ctx.strokeStyle = "rgba(228, 193, 112, 0.5)";
      ctx.lineWidth = 1.5;
      drawRoundedRectPath(ctx, qrPanelX, qrPanelY, qrPanelW, qrPanelH, 16);
      ctx.stroke();

      // White QR container
      const qrBoxSize = 196;
      const qrBoxX = qrPanelX + (qrPanelW - qrBoxSize) / 2;
      const qrBoxY = qrPanelY + 20;
      ctx.fillStyle = "#FFFFFF";
      drawRoundedRectPath(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 14);
      ctx.fill();
      ctx.strokeStyle = "#E4C170";
      ctx.lineWidth = 2.5;
      drawRoundedRectPath(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 14);
      ctx.stroke();

      if (qrImg) {
        ctx.drawImage(qrImg, qrBoxX + 10, qrBoxY + 10, qrBoxSize - 20, qrBoxSize - 20);
      }

      ctx.textAlign = "center";
      ctx.fillStyle = "#F5D78E";
      ctx.font = "700 16px 'Hind Siliguri', sans-serif";
      ctx.fillText("স্ক্যান করুন", qrPanelX + qrPanelW / 2, qrBoxY + qrBoxSize + 30);

      ctx.fillStyle = "#F1F5F9";
      ctx.font = "500 13px 'Hind Siliguri', sans-serif";
      ctx.fillText(
        "ওয়েবসাইট ভিজিট ও প্রোফাইল দেখতে",
        qrPanelX + qrPanelW / 2,
        qrBoxY + qrBoxSize + 54
      );
      ctx.fillStyle = "#A7F3D0";
      ctx.font = "600 13px 'Hind Siliguri', sans-serif";
      ctx.fillText(
        "WhatsApp কানেক্ট সহ",
        qrPanelX + qrPanelW / 2,
        qrBoxY + qrBoxSize + 76
      );
      ctx.textAlign = "left";

      // Bottom Footer Strip
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(44, 502);
      ctx.lineTo(W - 44, 502);
      ctx.stroke();

      ctx.fillStyle = "#F3D999";
      ctx.font = "600 15px 'Hind Siliguri', sans-serif";
      ctx.fillText(
        "বহুতল ভবনে সিরামিক টাইলস, মার্বেল ও গ্রানাইট কাজের বিশ্বস্ত সাবকন্ট্রাক্টর",
        44,
        536
      );

      ctx.fillStyle = "#E2E8F0";
      ctx.font = "500 14px 'JetBrains Mono', monospace";
      ctx.fillText(ownerProfileUrl.replace(/^https?:\/\//, ""), 44, 562);

      ctx.textAlign = "right";
      ctx.fillStyle = "#A7F3D0";
      ctx.font = "600 14px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText("3.5\" × 2.0\" Print Standard • WhatsApp Enabled", W - 44, 562);
      ctx.textAlign = "left";

      const pngUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = pngUrl;
      a.download = "rashid-tiles-visiting-card-3.5x2in.png";
      a.click();
    } finally {
      setExportingPng(false);
    }
  };

  // Exact 3.5in x 2in Printable HTML Visiting Card Download
  const downloadPrintableCardHtml = async () => {
    const qrSrc =
      profileQrUrl ||
      (await QRCode.toDataURL(ownerProfileUrl, {
        width: 360,
        margin: 1,
        color: { dark: "#1B3B66", light: "#FFFFFF" },
      }));

    const cardHtml = `<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${owner.nameBn || "মোঃ রশিদ আহমেদ"} — ভিজিটিং কার্ড (3.5" × 2")</title>
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap" rel="stylesheet">
  <style>
    @page { size: 3.5in 2in; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Hind Siliguri', 'Plus Jakarta Sans', sans-serif;
      background: #E2E8F0;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
      gap: 16px;
    }
    .visiting-card {
      width: 3.5in;
      height: 2in;
      background: linear-gradient(135deg, #234975 0%, #346297 55%, #1D3E66 100%);
      border: 1.5pt solid #E4C170;
      border-radius: 6pt;
      padding: 8pt 10pt;
      color: #FFFFFF;
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-shadow: 0 18px 40px rgba(15, 35, 62, 0.35);
    }
    .card-head {
      display: flex;
      align-items: center;
      gap: 6pt;
      border-bottom: 0.6pt solid rgba(228,193,112,0.4);
      padding-bottom: 4pt;
    }
    .logo {
      width: 18pt; height: 18pt; object-fit: contain; border-radius: 3pt;
      border: 0.8pt solid #E4C170; background: #162E4D;
    }
    .comp-bn { font-size: 8.5pt; font-weight: 700; line-height: 1.15; }
    .comp-sub { font-size: 5.5pt; color: #F5D78E; }
    .card-body {
      display: grid;
      grid-template-columns: 38pt 1fr 54pt;
      gap: 6pt;
      align-items: center;
      margin: 4pt 0;
    }
    .avatar {
      width: 38pt; height: 44pt; object-fit: cover; object-position: top;
      border-radius: 4pt; border: 1pt solid #E4C170; background: #1A365D;
    }
    .name { font-size: 10pt; font-weight: 700; line-height: 1.15; }
    .role { font-size: 6.5pt; color: #F5D78E; font-weight: 600; margin-bottom: 2pt; }
    .meta { font-size: 5.8pt; line-height: 1.35; color: #F1F5F9; }
    .qr-wrap {
      background: #FFFFFF; border: 1pt solid #E4C170; border-radius: 4pt;
      padding: 2pt; text-align: center;
    }
    .qr-wrap img { width: 46pt; height: 46pt; display: block; margin: 0 auto; }
    .qr-lbl { font-size: 4.5pt; color: #1B3B66; font-weight: 700; margin-top: 1pt; }
    .tiles-row {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 4pt;
      margin-top: 2pt;
    }
    .tile-thumb {
      height: 24pt; border-radius: 3pt; overflow: hidden;
      border: 0.6pt solid rgba(228,193,112,0.55); position: relative;
    }
    .tile-thumb img { width: 100%; height: 100%; object-fit: cover; }
    .card-foot {
      display: flex; justify-content: space-between; align-items: center;
      border-top: 0.5pt solid rgba(255,255,255,0.18);
      padding-top: 3pt; font-size: 5.2pt; color: #E2E8F0;
    }
    .actions { display: flex; gap: 10px; }
    .btn {
      background: #1E4470; color: #FFFFFF; border: 1px solid #C49336;
      padding: 8px 18px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer;
    }
    @media print {
      body { background: none; padding: 0; min-height: 0; }
      .actions { display: none; }
      .visiting-card { box-shadow: none; border-radius: 0; }
    }
  </style>
</head>
<body>
  <div class="visiting-card">
    <div class="card-head">
      <img src="${appBaseUrl}${officialLogo}" alt="Logo" class="logo" />
      <div>
        <div class="comp-bn">${owner.companyBn || "রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস"}</div>
        <div class="comp-sub">ডিজাইন • নির্মাণ • স্থায়িত্ব</div>
      </div>
    </div>
    <div class="card-body">
      <img src="${owner.photoUrl && owner.photoUrl.startsWith("data:") ? owner.photoUrl : `${appBaseUrl}${owner.photoUrl || defaultOwnerPhoto}`}" alt="Owner" class="avatar" />
      <div>
        <div class="name">${owner.nameBn || "মোঃ রশিদ আহমেদ"}</div>
        <div class="role">${owner.designationBn || "প্রতিষ্ঠাতা ও স্বত্বাধিকারী"}</div>
        <div class="meta">📞 ${owner.phone || "+8801721942124"} · WhatsApp: +${whatsappNumber}</div>
        <div class="meta">✉️ ${owner.email || "info@rashidtiles.com"}</div>
        <div class="meta">📍 ${owner.address || "অম্বিকাপুর, ফরিদপুর, বাংলাদেশ"}</div>
      </div>
      <div class="qr-wrap">
        <img src="${qrSrc}" alt="Website & Profile QR" />
        <div class="qr-lbl">ওয়েবসাইট ও প্রোফাইল</div>
      </div>
    </div>
    <div class="tiles-row">
      ${TILE_WORK_SAMPLES.map((s) => `<div class="tile-thumb"><img src="${appBaseUrl}${s.src}" alt="${s.labelBn}" /></div>`).join("")}
    </div>
    <div class="card-foot">
      <span>স্ক্যান করলে ওয়েবসাইট ও প্রোফাইল ওপেন হবে</span>
      <span>${ownerProfileUrl.replace(/^https?:\/\//, "")}</span>
    </div>
  </div>
  <div class="actions">
    <button class="btn" onclick="window.print()">প্রিন্ট বা PDF সেভ (অরিজিনাল 3.5" × 2" সাইজ)</button>
  </div>
</body>
</html>`;

    const blob = new Blob([cardHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rashid-tiles-visiting-card-print-3.5x2in.html";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="max-w-5xl mx-auto px-4 py-10 md:py-14 space-y-8">
      {/* 1. EXACT STANDARD 3.5" x 2" LIGHT NAVY BLUE VISITING CARD PREVIEW */}
      <div className="surface-multilayer border border-[#D9B66F]/40 rounded-2xl p-5 md:p-8 shadow-2xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-white">
              অফিশিয়াল ডিজিটাল ভিজিটিং কার্ড ও প্রোফাইল
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              অরিজিনাল স্ট্যান্ডার্ড প্রিন্ট সাইজ (৩.৫ × ২ ইঞ্চি / 1050×600px) · হালকা নেভি ব্লু থিম
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={downloadPerfectPngCard}
              disabled={exportingPng}
              className="px-4 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg shadow inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>
                {exportingPng
                  ? "কার্ড তৈরি হচ্ছে..."
                  : 'ভিজিটিং কার্ড ডাউনলোড (PNG · 3.5"×2")'}
              </span>
            </button>
            <button
              type="button"
              onClick={downloadPrintableCardHtml}
              className="px-4 py-2.5 bg-[#1F4B7A] hover:bg-[#295E96] text-white text-xs font-semibold rounded-lg border border-[#D9B66F]/45 inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-[#F3D999]" />
              <span>প্রিন্ট / PDF কার্ড</span>
            </button>
          </div>
        </div>

        {/* Live Light Navy Blue Card Canvas Preview (Exact 3.5 : 2 Ratio on Desktop) */}
        <div className="max-w-3xl mx-auto">
          <div
            className="relative rounded-2xl border-2 border-[#E4C170] shadow-[0_24px_60px_rgba(15,35,62,0.55)] overflow-hidden p-5 md:p-7 flex flex-col justify-between md:aspect-[7/4]"
            style={{
              background:
                "linear-gradient(135deg, #234975 0%, #346297 55%, #1D3E66 100%)",
            }}
          >
            {/* Subtle architectural tile grid lines */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)",
                backgroundSize: "48px 48px",
              }}
            />

            {/* Card Top Brand Header */}
            <div className="relative z-10 flex items-center justify-between gap-3 border-b border-[#E4C170]/35 pb-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={officialLogo}
                  alt={owner.companyBn}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 md:w-11 md:h-11 rounded-lg object-contain border border-[#E4C170] bg-[#162E4D] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm md:text-base font-bold text-white truncate">
                    {owner.companyBn || "রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস"}
                  </div>
                  <div className="text-[11px] text-[#F5D78E] truncate">
                    Rashid Tiles & Flooring Solutions · ডিজাইন • নির্মাণ • স্থায়িত্ব
                  </div>
                </div>
              </div>
              <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-[#F5D78E] whitespace-nowrap">
                3.5&quot; × 2.0&quot;
              </span>
            </div>

            {/* Card Middle Body: Portrait + Info + QR */}
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center my-3">
              <div className="sm:col-span-8 flex items-center gap-4">
                <img
                  src={owner.photoUrl || defaultOwnerPhoto}
                  alt={owner.nameBn}
                  referrerPolicy="no-referrer"
                  className="w-20 h-24 md:w-24 md:h-28 rounded-xl object-cover object-top border-2 border-[#E4C170] bg-[#1A365D] shadow-lg shrink-0"
                />
                <div className="min-w-0 space-y-1">
                  <h2 className="text-lg md:text-xl font-bold text-white leading-tight">
                    {owner.nameBn}
                  </h2>
                  <p className="text-xs font-semibold text-[#F5D78E]">
                    {owner.designationBn} · {owner.nameEn}
                  </p>
                  <div className="pt-1 space-y-0.5 text-xs text-slate-100">
                    <div className="font-mono tabular-nums font-semibold">
                      মোবাইল: {owner.phone}
                    </div>
                    <div className="text-emerald-200 font-semibold">
                      WhatsApp: +{whatsappNumber}
                    </div>
                    <div className="text-slate-200 truncate">{owner.email}</div>
                    <div className="text-slate-200 truncate">{owner.address}</div>
                  </div>
                </div>
              </div>

              {/* Scannable Website + Profile QR Box */}
              <div className="sm:col-span-4 flex flex-col items-center justify-center bg-[#142D4C]/55 border border-[#E4C170]/45 rounded-xl p-2.5">
                <div className="bg-white p-1.5 rounded-lg border-2 border-[#E4C170] shadow">
                  {profileQrUrl ? (
                    <img
                      src={profileQrUrl}
                      alt="Website and Profile QR Code"
                      className="w-24 h-24 md:w-28 md:h-28 block"
                    />
                  ) : (
                    <div className="w-24 h-24 flex items-center justify-center">
                      <QrCode className="w-8 h-8 text-[#1B3B66]" />
                    </div>
                  )}
                </div>
                <div className="text-[10px] font-semibold text-[#F5D78E] mt-1.5 text-center">
                  স্ক্যান করে ওয়েবসাইট ও প্রোফাইল দেখুন
                </div>
              </div>
            </div>

            {/* Standard Tile & Marble Work Photo Strip Inside Card */}
            <div className="relative z-10 space-y-1.5">
              <div className="grid grid-cols-4 gap-2">
                {TILE_WORK_SAMPLES.map((sample) => (
                  <div
                    key={sample.src}
                    className="relative h-12 md:h-14 rounded-lg overflow-hidden border border-[#E4C170]/55 bg-[#19365A]"
                  >
                    <img
                      src={sample.src}
                      alt={sample.labelBn}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0C1C30]/90 to-transparent px-1.5 py-0.5">
                      <span className="text-[9px] font-semibold text-white block truncate">
                        {sample.labelBn}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/15 text-[10px] text-slate-200">
                <span>সিরামিক টাইলস, মার্বেল ও গ্রানাইট ফ্লোরিং বিশেষজ্ঞ</span>
                <span className="font-mono tabular-nums text-[#F5D78E] truncate max-w-[230px]">
                  {ownerProfileUrl.replace(/^https?:\/\//, "")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. FULL PROFILE + INTERACTIVE QR + WHATSAPP + WEBSITE ACTIONS */}
      <div className="surface-multilayer border border-[#D9B66F]/35 rounded-2xl p-6 md:p-8 shadow-2xl">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Left: Bio, Direct Links & Quick Website Entry */}
          <div className="md:col-span-7 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-white">{owner.nameBn} — সম্পূর্ণ পরিচিতি</h2>
              <p className="text-sm text-slate-200 leading-relaxed mt-2">{owner.bioBn}</p>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between bg-[#091120]/80 border border-white/10 px-4 py-2.5 rounded-lg">
                <span className="text-slate-400 text-xs flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#D9B66F]" />
                  <span>সরাসরি কল / মোবাইল</span>
                </span>
                <a
                  href={`tel:${owner.phone}`}
                  className="font-mono tabular-nums font-semibold text-[#D9B66F] hover:underline"
                >
                  {owner.phone}
                </a>
              </div>
              <div className="flex items-center justify-between bg-[#091120]/80 border border-white/10 px-4 py-2.5 rounded-lg">
                <span className="text-slate-400 text-xs flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#D9B66F]" />
                  <span>ইমেল</span>
                </span>
                <a href={`mailto:${owner.email}`} className="font-medium text-white hover:text-[#D9B66F]">
                  {owner.email}
                </a>
              </div>
              <div className="flex items-center justify-between bg-[#091120]/80 border border-white/10 px-4 py-2.5 rounded-lg">
                <span className="text-slate-400 text-xs flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#D9B66F]" />
                  <span>কার্যালয়</span>
                </span>
                <span className="text-slate-200 text-xs md:text-sm text-right">{owner.address}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <a
                href={`tel:${owner.phone}`}
                className="px-4 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>সরাসরি কল করুন</span>
              </a>
              <a
                href={whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp মেসেজ</span>
              </a>
              <button
                type="button"
                onClick={() => onNavigate("/")}
                className="px-4 py-2.5 bg-[#234975] hover:bg-[#2F5E94] text-white text-xs font-bold rounded-lg border border-[#E4C170]/45 inline-flex items-center gap-1.5"
              >
                <Globe className="w-3.5 h-3.5 text-[#F5D78E]" />
                <span>মূল ওয়েবসাইটে প্রবেশ করুন</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("/catalog")}
                className="px-4 py-2.5 bg-[#102B4E] hover:bg-[#173B6B] text-white text-xs font-semibold rounded-lg border border-white/15 inline-flex items-center gap-1.5"
              >
                <span>টাইলস ক্যাটালগ দেখুন</span>
              </button>
              <button
                type="button"
                onClick={onDownloadVCard}
                className="px-4 py-2.5 bg-[#102B4E] hover:bg-[#173B6B] text-white text-xs font-semibold rounded-lg border border-white/15 inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#D9B66F]" />
                <span>কন্টাক্ট সেভ (.vcf)</span>
              </button>
            </div>
          </div>

          {/* Right: Interactive Dual QR Switcher (Website/Profile vs Direct WhatsApp) */}
          <div className="md:col-span-5 bg-[#183860]/75 border border-[#E4C170]/40 rounded-xl p-5 text-center space-y-4">
            <div className="flex items-center gap-1 p-1 bg-[#0E2440] rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => setActiveQrTab("profile")}
                className={`flex-1 py-1.5 px-2.5 text-xs font-semibold rounded-md transition-colors ${
                  activeQrTab === "profile"
                    ? "bg-[#C49336] text-[#090E1A]"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                ওয়েবসাইট ও প্রোফাইল QR
              </button>
              <button
                type="button"
                onClick={() => setActiveQrTab("whatsapp")}
                className={`flex-1 py-1.5 px-2.5 text-xs font-semibold rounded-md transition-colors ${
                  activeQrTab === "whatsapp"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                সরাসরি WhatsApp QR
              </button>
            </div>

            <div className="inline-block p-3 bg-white rounded-xl border-2 border-[#E4C170] shadow-xl">
              {activeQrTab === "profile" ? (
                profileQrUrl ? (
                  <img
                    src={profileQrUrl}
                    alt="Website and Profile QR"
                    className="w-44 h-44 block"
                  />
                ) : null
              ) : whatsappQrUrl ? (
                <img
                  src={whatsappQrUrl}
                  alt="WhatsApp Direct QR"
                  className="w-44 h-44 block"
                />
              ) : null}
            </div>

            <div className="text-xs text-[#F5D78E] font-medium">
              {activeQrTab === "profile"
                ? "স্ক্যান করলে সরাসরি ওয়েবসাইট ও মালিকের প্রোফাইল খুলবে"
                : "স্ক্যান করলে সরাসরি WhatsApp-এ চ্যাট শুরু হবে"}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-300 break-all">
              {activeQrTab === "profile" ? ownerProfileUrl : whatsappLink}
            </div>

            <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2">
              <a
                href="/owner.html"
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-2.5 bg-[#0E2440] hover:bg-[#173B6B] text-[#F5F0E9] text-xs font-semibold rounded-lg border border-[#D9B66F]/35 flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#D9B66F]" />
                <span>HTML প্রোফাইল</span>
              </a>
              <button
                type="button"
                onClick={onDownloadOwnerHtml}
                className="py-2 px-2.5 bg-[#0E2440] hover:bg-[#173B6B] text-slate-200 text-xs font-semibold rounded-lg border border-white/15 flex items-center justify-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#D9B66F]" />
                <span>সেভ HTML</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
