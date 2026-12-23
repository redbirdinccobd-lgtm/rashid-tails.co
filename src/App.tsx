import React, { useState, useEffect, useCallback, useRef } from "react";
import QRCode from "qrcode";
import {
  Building2,
  Calculator,
  Users,
  CalendarCheck,
  FileText,
  DollarSign,
  Bot,
  ShieldCheck,
  Phone,
  MapPin,
  Mail,
  CheckCircle2,
  Printer,
  ChevronRight,
  ChevronLeft,
  X,
  Globe,
  Layers,
  QrCode,
  FileSpreadsheet,
  Play,
  Pause,
  Link2,
  Copy,
  Check,
  CloudUpload,
  KeyRound,
  ArrowUpRight,
  UserCircle2,
  Download,
  ExternalLink,
  Upload,
  Plus,
  Trash2,
  RotateCcw,
  Ruler,
  Sparkles,
  ImagePlus,
  ZoomIn,
  LayoutGrid,
  Edit3,
  Cloud,
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  ListChecks,
  ClipboardCheck,
  FolderOpen,
  ArrowLeft,
  Send,
  Eye,
  EyeOff,
  Lock,
  Award,
  Briefcase,
  Gift
} from "lucide-react";
import {
  auth,
  onAuthStateChanged,
  signInWithGoogle,
  signOutFirebase,
  saveQuotationAndCustomerToCloud,
  fetchMyCloudQuotations,
  syncAdminRecordsToCloud,
  isFirebaseAdminUser,
  ADMIN_EMAIL,
  type FirebaseUser,
} from "./firebase";
import html2canvas from "html2canvas";
import { VisitingCardSection } from "./VisitingCardSection";
import { CustomerAiMonitor } from "./CustomerAiMonitor";
import { LiveVoiceOrbHUD, LiveWaveIcon, type VoiceMessageItem, type LiveUiAction } from "./LiveVoiceOrbHUD";
import { CompactAiWorkspace, type CompactWorkspaceHistoryItem } from "./CompactAiWorkspace";
import type {
  ExecutionStepItem,
  PendingConfirmation,
  ScreenContext,
  UiDirective,
} from "./workspaceTypes";
import {
  DashboardOverviewPanel,
  ProjectsAndFloorsPanel,
  HrEmployeesPanel,
  DailyReportsPanel,
  TasksWorkflowPanel,
} from "./ErpModulesPart1";
import {
  InventoryAndProcurementPanel,
  FinanceAccountsPanel,
  DocumentsCenterPanel,
  ClientsCrmPanel,
  QualityInspectionPanel,
  AiControlCenterPanel,
} from "./ErpModulesPart2";
import {
  MarketplaceHomePillars,
  FindTechnicianDirectoryPage,
  TechnicianRegistrationPage,
  MembershipVerificationPage,
  CustomerBookingPage,
  ReferralRewardsPage,
  PublicReviewsPage,
  PublicPolicyAndInfoPage,
} from "./MarketplacePublicPages";
import { MarketplaceUserPortal } from "./UserPortals";
import { AdminMarketplacePanel } from "./AdminMarketplacePanel";

const OFFICIAL_LOGO = "/assets/aistudio/a_clean_modern_glossy_corporate_logo_branding_im_0bb95c00.png";
const DEFAULT_OWNER_PHOTO = "/assets/aistudio/file_000000009100821180f0187881aef125_356de7fc.png";
const CLIENT_APP_BASE_URL = (
  typeof window !== "undefined" && window.location?.origin
    ? window.location.origin
    : (import.meta.env.VITE_APP_BASE_URL || "https://ais-pre-lxu2d3mahgvg2tn575fses-258896307359.asia-southeast1.run.app")
).replace(/\/+$/, "");

const REEL_SCENES = [
  {
    src: "/src/assets/images/bd_tile_installation_1796910161521.jpg",
    titleBn: "০১. বাংলাদেশের বহুতল ভবনে সিরামিক টাইলস স্থাপন",
    titleEn: "01. Ceramic Floor Tile Installation in Bangladesh",
    captionBn: "লেজার লেভেল ও স্পেসার দিয়ে বহুতল ভবনের ফ্লোরে দক্ষ কারিগরদের নিখুঁত সিরামিক টাইলস ফিটিং।"
  },
  {
    src: "/src/assets/images/bd_floor_grouting_work_1796910569804.jpg",
    titleBn: "০২. ইপক্সি গ্রাউটিং ও জয়েন্ট ফিনিশিং",
    titleEn: "02. Precision Floor Grouting & Leveling",
    captionBn: "নতুন লাগানো গ্লসি পোরসিলিন টাইলসে দীর্ঘস্থায়ী ইপক্সি গ্রাউট ও সমতল ফিনিশিংয়ের কাজ।"
  },
  {
    src: "/src/assets/images/bd_granite_staircase_work_1796910571052.jpg",
    titleBn: "০৩. সিঁড়িতে গ্রানাইট স্ল্যাব ও রাইজার ফিটিং",
    titleEn: "03. Granite Staircase Cladding Work",
    captionBn: "বহুতল ভবনের সিঁড়িতে পালিশ করা কালো ও সোনালি গ্রানাইট ধাপ ও নজিং স্থাপন।"
  },
  {
    src: "/src/assets/images/luxury_marble_flooring_1796910159214.jpg",
    titleBn: "০৪. লাক্সারি মার্বেল ও গ্রানাইট লবি ফিনিশিং",
    titleEn: "04. Luxury Marble & Granite Lobby",
    captionBn: "মিরর-পলিশ ইম্পোর্টেড মার্বেল ও গ্রানাইট বর্ডার ইনলেসহ রিসেপশন ফ্লোরিং।"
  },
  {
    src: "/src/assets/images/ceramic_wall_bathroom_1796910160681.jpg",
    titleBn: "০৫. কিচেন ও বাথরুম ওয়াল টাইলস ফিনিশিং",
    titleEn: "05. Kitchen & Bathroom Wall Finishing",
    captionBn: "নিখুঁত গ্রাউট লাইন এবং ডার্ক গ্রানাইট কাউন্টারটপসহ আধুনিক অভ্যন্তরীণ কাজ।"
  }
];

function getInitialRoute() {
  return window.location.pathname || "/";
}

function QrCodeImage({ value, size = 160 }: { value: string; size?: number }) {
  const [dataUrl, setDataUrl] = useState<string>("");
  useEffect(() => {
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: { dark: "#091426", light: "#FFFFFF" }
    })
      .then(setDataUrl)
      .catch(() => setDataUrl(""));
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div style={{ width: size, height: size }} className="bg-white rounded-lg flex items-center justify-center">
        <QrCode className="w-10 h-10 text-[#091426]" />
      </div>
    );
  }
  return <img src={dataUrl} alt="Scannable QR Code" style={{ width: size, height: size }} className="rounded-lg bg-white p-1.5" />;
}

export default function App() {
  const [pathname, setPathname] = useState<string>(getInitialRoute);
  const [lang, setLang] = useState<"bn" | "en">("bn");
  const [publicData, setPublicData] = useState<any>({ projects: [], rates: [], shortLinks: [], ownerProfile: null });
  const [marketplaceData, setMarketplaceData] = useState<any>({
    technicians: [],
    reviews: [],
    stats: { verifiedTechnicians: 0, completedMarketplaceJobs: 0, totalReviews: 0, districtsCovered: 0 },
    referralProgram: null,
    commissionSummary: null,
  });
  const [loadingPublic, setLoadingPublic] = useState(true);
  const [isCustomAdminRoute, setIsCustomAdminRoute] = useState(false);

  const [preselectedBookingTechId, setPreselectedBookingTechId] = useState<string>(() => {
    try {
      return new URLSearchParams(window.location.search).get("tech") || "";
    } catch {
      return "";
    }
  });
  const [activeReferralCode, setActiveReferralCode] = useState<string>(() => {
    try {
      const saved = localStorage.getItem("rt_referral_attribution");
      if (!saved) return "";
      const parsed = JSON.parse(saved);
      if (parsed?.code && (!parsed.expiresAt || parsed.expiresAt > Date.now())) {
        return String(parsed.code);
      }
      return "";
    } catch {
      return "";
    }
  });

  const [sharedQuote, setSharedQuote] = useState<any>(null);
  const [sharedProject, setSharedProject] = useState<any>(null);
  const [sharedLoading, setSharedLoading] = useState(false);

  const [authToken, setAuthToken] = useState<string>(() => sessionStorage.getItem("rt_erp_token") || "");
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [adminDb, setAdminDb] = useState<any>(null);
  const [authChecking, setAuthChecking] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setFirebaseAuthReady(true);
    });
    return unsub;
  }, []);

  const navigate = useCallback((nextPath: string) => {
    const [cleanPath, queryStr] = nextPath.split("?");
    if (queryStr) {
      const techParam = new URLSearchParams(queryStr).get("tech");
      if (techParam) setPreselectedBookingTechId(techParam);
    }
    if (window.location.pathname + window.location.search !== nextPath) {
      window.history.pushState({}, "", nextPath);
    }
    setPathname(cleanPath || "/");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const onPop = () => {
      setPathname(window.location.pathname || "/");
      const t = new URLSearchParams(window.location.search).get("tech");
      if (t) setPreselectedBookingTechId(t);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const refreshPublic = useCallback(() => {
    fetch("/api/public")
      .then(r => r.json())
      .then(data => {
        setPublicData(data);
        setLoadingPublic(false);
      })
      .catch(() => setLoadingPublic(false));

    fetch("/api/marketplace/public")
      .then(r => (r.ok ? r.json() : null))
      .then(mp => {
        if (mp) setMarketplaceData(mp);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshPublic();
  }, [refreshPublic]);

  // Track /ref/:code clicks cleanly & persist attribution window
  useEffect(() => {
    if (pathname.startsWith("/ref/")) {
      const code = pathname.replace("/ref/", "").split("/")[0].trim().toUpperCase();
      if (code) {
        fetch("/api/marketplace/referrals/track-click", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ referralCode: code }),
        })
          .then(r => (r.ok ? r.json() : null))
          .then(d => {
            if (d?.valid) {
              const days = Number(d.attributionDays) || 30;
              const payload = {
                code,
                referrerFirstName: d.referrerFirstName || "",
                expiresAt: Date.now() + days * 24 * 60 * 60 * 1000,
              };
              try {
                localStorage.setItem("rt_referral_attribution", JSON.stringify(payload));
              } catch {}
              setActiveReferralCode(code);
            }
          })
          .catch(() => {});
      }
    }
  }, [pathname]);

  // Restore session user on public pages (e.g. Customer or Technician logged into /portal)
  useEffect(() => {
    if (authToken && !currentUser && !isCustomAdminRoute) {
      fetch("/api/auth/me", { headers: { Authorization: `Bearer ${authToken}` } })
        .then(r => (r.ok ? r.json() : null))
        .then(d => {
          if (d?.user) setCurrentUser(d.user);
        })
        .catch(() => {});
    }
  }, [authToken, currentUser, isCustomAdminRoute]);

  useEffect(() => {
    const baseUrl = (publicData?.appBaseUrl || CLIENT_APP_BASE_URL).replace(/\/+$/, "");
    const cleanPath = pathname === "/" ? "/" : `/${pathname.replace(/^\/+|\/+$/g, "")}`;
    const canonicalUrl = `${baseUrl}${cleanPath}`;

    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalEl) {
      canonicalEl = document.createElement("link");
      canonicalEl.rel = "canonical";
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.href = canonicalUrl;

    let ogUrlEl = document.querySelector('meta[property="og:url"]') as HTMLMetaElement | null;
    if (!ogUrlEl) {
      ogUrlEl = document.createElement("meta");
      ogUrlEl.setAttribute("property", "og:url");
      document.head.appendChild(ogUrlEl);
    }
    ogUrlEl.content = canonicalUrl;
  }, [pathname, publicData?.appBaseUrl]);

  // Check if current path matches Owner's custom hidden admin route
  useEffect(() => {
    const slug = pathname.replace(/^\/+|\/+$/g, "").split("/")[0].toLowerCase();
    const publicSlugs = [
      "services",
      "catalog",
      "projects",
      "quote",
      "contact",
      "rashid",
      "owner",
      "card",
      "q",
      "p",
      "s",
      "technicians",
      "technician-register",
      "verify",
      "booking",
      "referral",
      "ref",
      "portal",
      "reviews",
      "about",
      "faq",
      "terms",
      "privacy",
      "commission-policy",
      "referral-policy",
    ];
    if (!slug || publicSlugs.includes(slug)) {
      setIsCustomAdminRoute(false);
      return;
    }
    if (["erp", "admin", "rt-admin"].includes(slug)) {
      setIsCustomAdminRoute(true);
      return;
    }
    fetch(`/api/check-admin-route?slug=${encodeURIComponent(slug)}`)
      .then(r => r.json())
      .then(d => setIsCustomAdminRoute(Boolean(d.isPrivateRoute)))
      .catch(() => setIsCustomAdminRoute(false));
  }, [pathname]);

  // Resolve custom short link /s/:slug
  useEffect(() => {
    if (pathname.startsWith("/s/") && publicData.shortLinks?.length > 0) {
      const slug = pathname.replace("/s/", "").split("/")[0];
      const match = publicData.shortLinks.find((s: any) => s.slug === slug);
      if (match && match.target) {
        navigate(match.target);
      }
    }
  }, [pathname, publicData.shortLinks, navigate]);

  // Load shared quotation or project for short URLs
  useEffect(() => {
    if (pathname.startsWith("/q/")) {
      const qid = pathname.replace("/q/", "").split("/")[0];
      setSharedLoading(true);
      fetch(`/api/public/quote/${encodeURIComponent(qid)}`)
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          setSharedQuote(data);
          setSharedLoading(false);
        })
        .catch(() => setSharedLoading(false));
    } else {
      setSharedQuote(null);
    }

    if (pathname.startsWith("/p/")) {
      const pid = pathname.replace("/p/", "").split("/")[0];
      setSharedLoading(true);
      fetch(`/api/public/project/${encodeURIComponent(pid)}`)
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          setSharedProject(data);
          setSharedLoading(false);
        })
        .catch(() => setSharedLoading(false));
    } else {
      setSharedProject(null);
    }
  }, [pathname]);

  const fetchAdminData = useCallback(async (token: string) => {
    setAuthChecking(true);
    try {
      const meRes = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!meRes.ok) {
        sessionStorage.removeItem("rt_erp_token");
        setAuthToken("");
        setCurrentUser(null);
        setAdminDb(null);
        setAuthChecking(false);
        return;
      }
      const meData = await meRes.json();
      setCurrentUser(meData.user);

      if (["Customer", "Technician"].includes(meData.user?.role)) {
        setAdminDb(null);
        setAuthChecking(false);
        return;
      }

      const dbRes = await fetch("/api/admin/db", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (dbRes.ok) {
        const dbData = await dbRes.json();
        setAdminDb(dbData);
      }
    } catch {
      setCurrentUser(null);
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    if (isCustomAdminRoute && authToken && !currentUser) {
      fetchAdminData(authToken);
    }
  }, [isCustomAdminRoute, authToken, currentUser, fetchAdminData]);

  if (isCustomAdminRoute) {
    return (
      <PrivateAdminPortal
        authToken={authToken}
        setAuthToken={setAuthToken}
        currentUser={currentUser}
        setCurrentUser={setCurrentUser}
        adminDb={adminDb}
        setAdminDb={setAdminDb}
        authChecking={authChecking}
        fetchAdminData={fetchAdminData}
        refreshPublic={refreshPublic}
        navigate={navigate}
        firebaseUser={firebaseUser}
        firebaseAuthReady={firebaseAuthReady}
      />
    );
  }

  return (
    <PublicBusinessSite
      lang={lang}
      setLang={setLang}
      pathname={pathname}
      navigate={navigate}
      publicData={publicData}
      marketplaceData={marketplaceData}
      refreshPublic={refreshPublic}
      loadingPublic={loadingPublic}
      sharedQuote={sharedQuote}
      sharedProject={sharedProject}
      sharedLoading={sharedLoading}
      firebaseUser={firebaseUser}
      firebaseAuthReady={firebaseAuthReady}
      authToken={authToken}
      setAuthToken={setAuthToken}
      currentUser={currentUser}
      setCurrentUser={setCurrentUser}
      activeReferralCode={activeReferralCode}
      preselectedBookingTechId={preselectedBookingTechId}
      setPreselectedBookingTechId={setPreselectedBookingTechId}
    />
  );
}

// ==========================================
// PUBLIC BUSINESS WEBSITE (NO ADMIN LINKS!)
// ==========================================
function PublicBusinessSite({
  lang,
  setLang,
  pathname,
  navigate,
  publicData,
  marketplaceData,
  refreshPublic,
  loadingPublic,
  sharedQuote,
  sharedProject,
  sharedLoading,
  firebaseUser,
  firebaseAuthReady,
  authToken,
  setAuthToken,
  currentUser,
  setCurrentUser,
  activeReferralCode,
  preselectedBookingTechId,
  setPreselectedBookingTechId,
}: any) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [catalogCategory, setCatalogCategory] = useState<string>("All");
  const [lightboxItem, setLightboxItem] = useState<any>(null);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);
  const [calcPdfData, setCalcPdfData] = useState<any>(null);
  const [calcPreset, setCalcPreset] = useState<{ workType?: string; materialRate?: number } | null>(null);
  const [cloudQuotations, setCloudQuotations] = useState<any[]>([]);
  const [cloudAuthBusy, setCloudAuthBusy] = useState(false);
  const [cloudQuoteMsg, setCloudQuoteMsg] = useState("");
  const bgWatermarkRef = useRef<HTMLDivElement | null>(null);
  const heroWatermarkRef = useRef<HTMLDivElement | null>(null);

  const siteContent = publicData.siteContent || {};
  const activeScenes = (siteContent.reelScenes && siteContent.reelScenes.length > 0 ? siteContent.reelScenes : REEL_SCENES) as typeof REEL_SCENES;
  const catalogItems = (publicData.catalog || []) as Array<any>;

  useEffect(() => {
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReduced) return;

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let scrollOffset = window.scrollY || 0;

    const updateTransforms = () => {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      const scrollParallax = Math.min(scrollOffset * 0.12, 90);

      if (bgWatermarkRef.current) {
        bgWatermarkRef.current.style.transform = `translate3d(${currentX.toFixed(2)}px, ${(currentY - scrollParallax).toFixed(2)}px, 0)`;
      }
      if (heroWatermarkRef.current) {
        heroWatermarkRef.current.style.transform = `translate3d(${(currentX * 0.65).toFixed(2)}px, ${(currentY * 0.65 + scrollParallax * 0.35).toFixed(2)}px, 0)`;
      }

      if (Math.abs(targetX - currentX) > 0.05 || Math.abs(targetY - currentY) > 0.05) {
        rafId = window.requestAnimationFrame(updateTransforms);
      } else {
        rafId = 0;
      }
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateTransforms);
      }
    };

    const onScroll = () => {
      scrollOffset = window.scrollY || 0;
      scheduleUpdate();
    };

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      targetX = nx * 18;
      targetY = ny * 14;
      scheduleUpdate();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    scheduleUpdate();

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const [quotationForm, setQuotationForm] = useState({
    customerName: "",
    phone: "",
    buildingName: "",
    location: "Ambikapur, Faridpur",
    buildingType: "Residential",
    floors: 3,
    category: "Floor Tiles Installation",
    area: 2500,
    materials: "Porcelain 600x600",
    customRatePerSqFt: "",
    requirements: ""
  });
  const [submittingQuote, setSubmittingQuote] = useState(false);
  const [quoteResult, setQuoteResult] = useState<any>(null);
  const [quoteError, setQuoteError] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const handleCopyWebsiteLink = () => {
    const url = CLIENT_APP_BASE_URL || (typeof window !== "undefined" ? window.location.origin : "");
    navigator.clipboard?.writeText?.(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  useEffect(() => {
    if (!isPlaying) return;
    const stepMs = 100;
    const durationMs = 5200;
    const timer = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          setSceneIdx(s => (s + 1) % activeScenes.length);
          return 0;
        }
        return prev + (stepMs / durationMs) * 100;
      });
    }, stepMs);
    return () => clearInterval(timer);
  }, [isPlaying, activeScenes.length]);

  const handleSceneSelect = (idx: number) => {
    setSceneIdx(idx % activeScenes.length);
    setProgress(0);
  };

  const loadCloudQuotes = useCallback(async (u: FirebaseUser | null) => {
    if (!u || !u.emailVerified) {
      setCloudQuotations([]);
      return;
    }
    try {
      const list = await fetchMyCloudQuotations(u);
      setCloudQuotations(list);
    } catch {
      // Handled via handleFirestoreError in firebase.ts
    }
  }, []);

  useEffect(() => {
    if (!firebaseAuthReady) return;
    loadCloudQuotes(firebaseUser);
  }, [firebaseAuthReady, firebaseUser, loadCloudQuotes]);

  const handleClientGoogleSignIn = async () => {
    setCloudAuthBusy(true);
    setCloudQuoteMsg("");
    try {
      const user = await signInWithGoogle();
      setQuotationForm(prev => ({
        ...prev,
        customerName: prev.customerName || user.displayName || "",
      }));
      await loadCloudQuotes(user);
      setCloudQuoteMsg(
        lang === "bn"
          ? "Google অ্যাকাউন্ট সংযুক্ত হয়েছে — আপনার কোটেশন ক্লাউডে সংরক্ষিত থাকবে।"
          : "Google account connected — your quotations will sync to Cloud Firestore."
      );
    } catch (err: any) {
      setCloudQuoteMsg(err?.message || "Google sign-in failed");
    } finally {
      setCloudAuthBusy(false);
    }
  };

  const handleSaveCurrentQuoteToCloud = async (targetQuote: any) => {
    if (!targetQuote) return;
    setCloudAuthBusy(true);
    setCloudQuoteMsg("");
    try {
      const user = firebaseUser || (await signInWithGoogle());
      await saveQuotationAndCustomerToCloud(user, targetQuote);
      await loadCloudQuotes(user);
      setCloudQuoteMsg(
        lang === "bn"
          ? `কোটেশন (${targetQuote.id}) নিরাপদে ক্লাউড ফায়ারস্টোরে সংরক্ষিত হয়েছে!`
          : `Quotation (${targetQuote.id}) saved to Cloud Firestore!`
      );
    } catch (err: any) {
      setCloudQuoteMsg(err?.message || "Could not save quotation to cloud.");
    } finally {
      setCloudAuthBusy(false);
    }
  };

  const submitQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuoteError("");
    setCloudQuoteMsg("");
    setSubmittingQuote(true);
    try {
      const res = await fetch("/api/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(quotationForm)
      });
      const data = await res.json();
      if (!res.ok) {
        setQuoteError(data.error || "Failed to submit");
      } else {
        setQuoteResult(data);
        if (firebaseUser?.emailVerified) {
          try {
            await saveQuotationAndCustomerToCloud(firebaseUser, data);
            await loadCloudQuotes(firebaseUser);
            setCloudQuoteMsg(
              lang === "bn"
                ? "কোটেশনটি আপনার Google ক্লাউড অ্যাকাউন্টেও সংরক্ষিত হয়েছে।"
                : "Quotation also synced to your Google Cloud account."
            );
          } catch {
            // Do not block public submission if cloud write encounters an issue
          }
        }
        setQuotationForm({
          customerName: "",
          phone: "",
          buildingName: "",
          location: "Ambikapur, Faridpur",
          buildingType: "Residential",
          floors: 3,
          category: "Floor Tiles Installation",
          area: 2500,
          materials: "Porcelain 600x600",
          customRatePerSqFt: "",
          requirements: ""
        });
      }
    } catch {
      setQuoteError(lang === "bn" ? "নেটওয়ার্ক সমস্যা হয়েছে, আবার চেষ্টা করুন।" : "Network error, please try again.");
    } finally {
      setSubmittingQuote(false);
    }
  };

  const downloadOwnerHtml = async () => {
    try {
      const res = await fetch("/owner.html");
      const html = await res.text();
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "rashid-ahmed-profile.html";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      window.open("/owner.html", "_blank");
    }
  };

  const downloadVCard = () => {
    const owner = publicData.ownerProfile || {};
    const vcf = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `FN:${owner.nameEn || "Md. Rashid Ahmed"}`,
      `ORG:${owner.companyEn || "Rashid Tiles & Flooring Solutions"}`,
      `TITLE:${owner.designationEn || "Founder & Proprietor"}`,
      `TEL;TYPE=CELL:${owner.phone || "+8801721942124"}`,
      `EMAIL:${owner.email || "info@rashidtiles.com"}`,
      `ADR;TYPE=WORK:;;Ambikapur;Faridpur;;Bangladesh`,
      "END:VCARD"
    ].join("\n");
    const blob = new Blob([vcf], { type: "text/vcard;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rashid-tiles-contact.vcf";
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeSection =
    pathname === "/services"
      ? "services"
      : pathname === "/catalog"
      ? "catalog"
      : pathname === "/projects"
      ? "projects"
      : pathname === "/quote"
      ? "quote"
      : pathname === "/contact"
      ? "contact"
      : pathname === "/technicians"
      ? "technicians"
      : pathname === "/technician-register"
      ? "technician-register"
      : pathname === "/verify" || pathname.startsWith("/verify/")
      ? "verify"
      : pathname === "/booking"
      ? "booking"
      : pathname === "/referral" || pathname.startsWith("/ref/")
      ? "referral"
      : pathname === "/portal"
      ? "portal"
      : pathname === "/reviews"
      ? "reviews"
      : ["/about", "/faq", "/terms", "/privacy", "/commission-policy", "/referral-policy"].includes(pathname)
      ? "policy"
      : ["/rashid", "/owner", "/card"].includes(pathname)
      ? "owner-profile"
      : pathname.startsWith("/q/")
      ? "shared-quote"
      : pathname.startsWith("/p/")
      ? "shared-project"
      : "home";

  const owner = publicData.ownerProfile || {
    nameBn: "মোঃ রশিদ আহমেদ",
    nameEn: "Md. Rashid Ahmed",
    designationBn: "প্রতিষ্ঠাতা ও স্বত্বাধিকারী",
    companyBn: "রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস",
    phone: "+8801721942124",
    whatsapp: "8801721942124",
    email: "info@rashidtiles.com",
    address: "অম্বিকাপুর, ফরিদপুর, বাংলাদেশ",
    bioBn: "বহুতল আবাসিক ও বাণিজ্যিক ভবনে সিরামিক টাইলস, মার্বেল ও গ্রানাইট ফিনিশিং কাজে দীর্ঘদিনের অভিজ্ঞতা ও শতভাগ স্বচ্ছ সাবকন্ট্রাক্ট সেবা।",
    photoUrl: DEFAULT_OWNER_PHOTO,
    profileSlug: "rashid"
  };

  const appBaseUrl = (publicData?.appBaseUrl || CLIENT_APP_BASE_URL).replace(/\/+$/, "");
  const ownerProfileUrl = `${appBaseUrl}/${owner.profileSlug || "rashid"}`;

  return (
    <div className="min-h-screen flex flex-col bg-multilayer-luxury text-[#F5F0E9] relative overflow-x-hidden">
      {/* Prominent Architectural Background Logo Watermark with Pulse & Floating Parallax */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden z-0"
      >
        <div ref={bgWatermarkRef} className="relative flex items-center justify-center will-change-transform">
          <div className="animate-watermark-float relative flex items-center justify-center">
            <div className="absolute w-[440px] h-[440px] md:w-[680px] md:h-[680px] rounded-full bg-radial from-[#C49336]/16 via-[#102B4E]/18 to-transparent blur-2xl animate-pulse" />
            <img
              src={OFFICIAL_LOGO}
              alt=""
              className="w-[460px] md:w-[700px] max-w-[88vw] object-contain select-none drop-shadow-[0_0_50px_rgba(196,147,54,0.28)] animate-watermark-pulse"
              style={{
                maskImage: "radial-gradient(circle, rgba(0,0,0,1) 42%, rgba(0,0,0,0.08) 78%)",
                WebkitMaskImage: "radial-gradient(circle, rgba(0,0,0,1) 42%, rgba(0,0,0,0.08) 78%)"
              }}
            />
          </div>
        </div>
      </div>

      {/* 3-Zone Top Navigation Bar (Multi-layered Navy + Wine trim, Zero Admin Links) */}
      <header className="no-print sticky top-0 z-40 bg-[#0A1324]/92 backdrop-blur-md border-b border-[#D9B66F]/25 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-6">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-3 text-left shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B66F] rounded-lg"
          >
            <img
              src={OFFICIAL_LOGO}
              alt="রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস"
              className="w-10 h-10 object-contain rounded-lg border border-[#D9B66F]/60 bg-[#140A12] shadow-[0_0_16px_rgba(196,147,54,0.25)]"
            />
            <span className="text-sm md:text-base font-bold text-[#F5F0E9] whitespace-nowrap shrink-0 tracking-tight">
              {lang === "bn" ? "রশিদ টাইলস অ্যান্ড ফ্লোরিং" : "Rashid Tiles & Flooring"}
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-200">
            {[
              { path: "/", bn: "হোম", en: "Home" },
              { path: "/technicians", bn: "মিস্ত্রি খুঁজুন", en: "Find Technician" },
              { path: "/catalog", bn: "ডিজাইন ক্যাটালগ", en: "Catalog" },
              { path: "/referral", bn: "রেফার ও বোনাস", en: "Refer & Earn" },
              { path: "/portal", bn: currentUser ? "আমার পোর্টাল" : "পোর্টাল / লগইন", en: currentUser ? "My Portal" : "Portal" }
            ].map(link => (
              <button
                key={link.path}
                onClick={() => navigate(link.path)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  pathname === link.path || (link.path === "/referral" && pathname.startsWith("/ref/"))
                    ? "text-[#D9B66F] border-[#C49336]"
                    : "border-transparent hover:text-white hover:border-[#D9B66F]/40"
                }`}
              >
                {lang === "bn" ? link.bn : link.en}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => navigate("/technician-register")}
              className="hidden lg:inline-flex px-3 py-2 bg-[#102B4E] hover:bg-[#173B6B] border border-[#D9B66F]/40 text-[#D9B66F] text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {lang === "bn" ? "মিস্ত্রি নিবন্ধন" : "Join as Mason"}
            </button>
            <button
              onClick={() => navigate("/booking")}
              className="px-4 py-2 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs md:text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-md"
            >
              {lang === "bn" ? "কাজের বুকিং দিন" : "Book Service"}
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="md:hidden flex items-center justify-between px-4 py-2 border-t border-white/10 overflow-x-auto gap-4 text-xs font-medium text-slate-300">
          {[
            { path: "/", bn: "হোম", en: "Home" },
            { path: "/technicians", bn: "মিস্ত্রি খুঁজুন", en: "Technicians" },
            { path: "/technician-register", bn: "মিস্ত্রি নিবন্ধন", en: "Register" },
            { path: "/booking", bn: "বুকিং", en: "Book" },
            { path: "/referral", bn: "রেফার ও বোনাস", en: "Referral" },
            { path: "/verify", bn: "আইডি যাচাই", en: "Verify ID" },
            { path: "/portal", bn: "পোর্টাল", en: "Portal" },
            { path: "/catalog", bn: "ক্যাটালগ", en: "Catalog" },
            { path: "/services", bn: "ক্যালকুলেটর", en: "Calculator" },
            { path: "/rashid", bn: "মালিকের কার্ড", en: "Owner" },
            { path: "/contact", bn: "যোগাযোগ", en: "Contact" }
          ].map(link => (
            <button
              key={link.path}
              onClick={() => navigate(link.path)}
              className={`whitespace-nowrap shrink-0 pb-0.5 ${
                pathname === link.path ? "text-[#D9B66F] font-bold" : "text-slate-300"
              }`}
            >
              {lang === "bn" ? link.bn : link.en}
            </button>
          ))}
        </div>
      </header>

      <main className={`flex-1 relative z-10 ${calcPdfData ? "no-print" : ""}`}>
        {/* OWNER DIGITAL PROFILE & STANDARD VISITING CARD (/rashid, /owner, /card) */}
        {activeSection === "owner-profile" && (
          <VisitingCardSection
            owner={owner}
            officialLogo={OFFICIAL_LOGO}
            defaultOwnerPhoto={DEFAULT_OWNER_PHOTO}
            ownerProfileUrl={ownerProfileUrl}
            appBaseUrl={appBaseUrl}
            onDownloadVCard={downloadVCard}
            onDownloadOwnerHtml={downloadOwnerHtml}
            onNavigate={navigate}
          />
        )}

        {/* SHORT URL VIEWER: QUOTATION (/q/:id) */}
        {activeSection === "shared-quote" && (
          <div className="max-w-3xl mx-auto px-4 py-14">
            <div className="surface-multilayer border border-[#D9B66F]/35 rounded-xl p-6 md:p-8 shadow-2xl">
              {sharedLoading ? (
                <p className="text-sm text-slate-300">Loading quotation...</p>
              ) : sharedQuote ? (
                <div className="space-y-6">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <div className="flex items-center gap-3">
                      <img src={OFFICIAL_LOGO} alt="Logo" className="w-12 h-12 object-contain rounded border border-[#C49336]/50" />
                      <div>
                        <h2 className="text-xl font-bold text-[#F5F0E9]">রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস</h2>
                        <p className="text-xs text-[#D9B66F]">অম্বিকাপুর, ফরিদপুর · কোটেশন আইডি: {sharedQuote.id}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => window.print()}
                      className="px-3 py-1.5 bg-[#102B4E] hover:bg-[#173B6B] text-xs font-semibold rounded-lg border border-[#D9B66F]/30 flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5 text-[#D9B66F]" />
                      <span>প্রিন্ট / PDF</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-xs text-slate-400 block">গ্রাহকের নাম</span>
                      <span className="font-semibold text-white">{sharedQuote.customerName}</span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-400 block">বিল্ডিং / প্রজেক্ট</span>
                      <span className="font-semibold text-white">{sharedQuote.buildingName}</span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-400 block">কাজের ধরণ ও ক্ষেত্রফল</span>
                      <span className="font-semibold text-white">{sharedQuote.category} · {sharedQuote.area} sq ft</span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-400 block">আনুমানিক মোট মূল্য</span>
                      <span className="font-bold text-lg text-[#D9B66F] tabular-nums">৳ {Number(sharedQuote.totalAmount).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-slate-300 mb-4">Quotation not found.</p>
                  <button onClick={() => navigate("/")} className="px-4 py-2 bg-[#C49336] text-[#090E1A] rounded-lg text-xs font-bold">
                    Back Home
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SHORT URL VIEWER: PROJECT (/p/:id) */}
        {activeSection === "shared-project" && (
          <div className="max-w-4xl mx-auto px-4 py-14">
            <div className="surface-multilayer border border-[#D9B66F]/35 rounded-xl p-6 md:p-8 shadow-2xl">
              {sharedLoading ? (
                <p className="text-sm text-slate-300">Loading project...</p>
              ) : sharedProject ? (
                <div className="space-y-6">
                  <div className="border-b border-white/10 pb-4">
                    <div className="text-xs text-[#D9B66F] mb-1">{sharedProject.id} · {sharedProject.status}</div>
                    <h2 className="text-2xl font-bold text-white">{sharedProject.name}</h2>
                    <p className="text-xs text-slate-400 mt-1">{sharedProject.address} · {sharedProject.contractedArea} sq ft</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {(sharedProject.floors || []).map((f: any) => (
                      <div key={f.floorNum} className="bg-[#091120] p-4 rounded-lg border border-white/10">
                        <div className="flex justify-between text-sm font-bold text-white mb-2">
                          <span>Floor {f.floorNum}</span>
                          <span className="text-[#D9B66F] tabular-nums">{f.completedArea}/{f.area} sq ft</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mb-3">
                          <div
                            className="h-full bg-[#C49336]"
                            style={{ width: `${Math.min(100, Math.round((f.completedArea / (f.area || 1)) * 100))}%` }}
                          />
                        </div>
                        <div className="text-xs text-slate-300 space-y-1">
                          <div className="flex justify-between"><span>Tiles:</span><span>{f.tilesStatus}</span></div>
                          <div className="flex justify-between"><span>Marble:</span><span>{f.marbleStatus}</span></div>
                          <div className="flex justify-between"><span>Granite:</span><span>{f.graniteStatus}</span></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-slate-300 mb-4">Project not found.</p>
                  <button onClick={() => navigate("/")} className="px-4 py-2 bg-[#C49336] text-[#090E1A] rounded-lg text-xs font-bold">
                    Back Home
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* HOME PAGE: COVER VIDEO FIRST + LOGO + BANGLADESHI WORK GALLERY */}
        {activeSection === "home" && (
          <div>
            {/* FIRST COVER SECTION: FULL-WIDTH ARCHITECTURAL VISUAL VIDEO + LOGO LOCKUP */}
            <section className="relative border-b border-[#D9B66F]/30">
              <div className="max-w-7xl mx-auto px-4 md:px-6 pt-8 pb-12 space-y-8">
                {/* 1. Primary Video Cover Player (First Thing on Entry) */}
                <div className="relative w-full h-[430px] sm:h-[490px] lg:h-[560px] rounded-2xl overflow-hidden border border-[#D9B66F]/45 shadow-[0_25px_70px_rgba(0,0,0,0.65)] bg-[#070B14]">
                  {activeScenes.map((scene, idx) => (
                    <div
                      key={`${scene.src}-${idx}`}
                      className={`absolute inset-0 transition-opacity duration-1000 ${
                        idx === sceneIdx % activeScenes.length ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
                      }`}
                    >
                      <img
                        src={scene.src}
                        alt={lang === "bn" ? scene.titleBn : scene.titleEn}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover ${isPlaying && idx === sceneIdx % activeScenes.length ? "animate-ken-burns-video" : ""}`}
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(95deg, rgba(8,14,28,0.88) 0%, rgba(53,13,25,0.52) 48%, rgba(8,14,28,0.38) 100%), linear-gradient(180deg, rgba(8,14,28,0.35) 0%, rgba(8,14,28,0.15) 45%, rgba(8,14,28,0.92) 100%)"
                        }}
                      />
                    </div>
                  ))}

                  {/* Subtle Floating Parallax & Pulsing Hero Brand Watermark Layer */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden z-20"
                  >
                    <div ref={heroWatermarkRef} className="will-change-transform">
                      <img
                        src={OFFICIAL_LOGO}
                        alt=""
                        className="w-[300px] md:w-[440px] object-contain opacity-[0.14] mix-blend-screen select-none animate-watermark-float drop-shadow-[0_0_35px_rgba(217,182,111,0.3)]"
                      />
                    </div>
                  </div>

                  {/* Laser Alignment Scanline */}
                  {isPlaying && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 h-px bg-gradient-to-r from-transparent via-[#D9B66F]/65 to-transparent z-20 animate-laser-measure pointer-events-none"
                    />
                  )}

                  {/* Top Video Controls Bar */}
                  <div className="absolute top-4 inset-x-4 md:top-6 md:inset-x-6 z-30 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 bg-[#091120]/80 backdrop-blur-md px-3.5 py-2 rounded-xl border border-[#D9B66F]/40">
                      <img
                        src={OFFICIAL_LOGO}
                        alt="রশিদ টাইলস লোগো"
                        className="w-9 h-9 object-contain rounded-md border border-[#C49336]/60 bg-[#140A12]"
                      />
                      <div className="leading-tight">
                        <div className="text-xs font-bold text-white">{siteContent.heroTitleBn || "রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস"}</div>
                        <div className="text-[11px] text-[#D9B66F]">বাংলাদেশি সাইট ওয়ার্ক ভিডিও শোকেস</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleSceneSelect((sceneIdx - 1 + activeScenes.length) % activeScenes.length)}
                        aria-label="Previous scene"
                        className="w-9 h-9 rounded-lg bg-[#091120]/80 hover:bg-[#102B4E] text-[#F5F0E9] border border-white/15 flex items-center justify-center transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setIsPlaying(p => !p)}
                        aria-label={isPlaying ? "Pause showcase" : "Play showcase"}
                        className="px-3 h-9 rounded-lg bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] font-bold text-xs flex items-center gap-1.5 shadow-lg transition-colors"
                      >
                        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span className="hidden sm:inline">{isPlaying ? "বিরতি" : "চালান"}</span>
                      </button>
                      <button
                        onClick={() => handleSceneSelect((sceneIdx + 1) % activeScenes.length)}
                        aria-label="Next scene"
                        className="w-9 h-9 rounded-lg bg-[#091120]/80 hover:bg-[#102B4E] text-[#F5F0E9] border border-white/15 flex items-center justify-center transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Center-Left Hero Overlay Content + Prominent Framed Official Logo */}
                  <div className="absolute inset-x-4 md:inset-x-8 bottom-24 md:bottom-24 z-30 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
                    <div className="lg:col-span-8 space-y-3">
                      <div className="text-xs font-semibold text-[#D9B66F]">
                        {lang === "bn" ? (siteContent.heroTaglineBn || "অম্বিকাপুর, ফরিদপুর · ডিজাইন • নির্মাণ • স্থায়িত্ব") : "Ambikapur, Faridpur · Design • Build • Durability"}
                      </div>
                      <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight text-balance">
                        {lang === "bn"
                          ? (siteContent.heroTitleBn || "রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস")
                          : (siteContent.heroTitleEn || "Rashid Tiles & Flooring Solutions")}
                      </h1>
                      <p className="text-xs sm:text-sm md:text-base text-slate-200 max-w-2xl leading-relaxed">
                        {lang === "bn"
                          ? activeScenes[sceneIdx % activeScenes.length]?.captionBn
                          : activeScenes[sceneIdx % activeScenes.length]?.titleEn}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          onClick={() => navigate("/catalog")}
                          className="px-5 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] font-bold text-xs md:text-sm rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-xl"
                        >
                          <LayoutGrid className="w-4 h-4" />
                          <span>{lang === "bn" ? "ডিজাইন ক্যাটালগ দেখুন" : "Browse Design Catalog"}</span>
                        </button>
                        <button
                          onClick={() => navigate("/quote")}
                          className="px-4 py-2.5 bg-[#102B4E]/90 hover:bg-[#183D6E] text-[#F5F0E9] font-semibold text-xs md:text-sm rounded-lg border border-[#D9B66F]/40 transition-colors inline-flex items-center gap-1.5"
                        >
                          <span>{lang === "bn" ? "কোটেশন নিন" : "Request Quote"}</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => navigate("/rashid")}
                          className="px-4 py-2.5 bg-[#091120]/85 hover:bg-[#102B4E] text-[#F5F0E9] font-semibold text-xs md:text-sm rounded-lg border border-white/15 transition-colors inline-flex items-center gap-1.5"
                        >
                          <QrCode className="w-4 h-4 text-[#D9B66F]" />
                          <span>{lang === "bn" ? "মালিকের কার্ড" : "Owner QR"}</span>
                        </button>
                        <button
                          onClick={() => setLang(lang === "bn" ? "en" : "bn")}
                          className="px-3 py-2.5 bg-[#350D19]/80 hover:bg-[#4A1222] text-slate-200 text-xs font-medium rounded-lg border border-white/15 transition-colors"
                        >
                          {lang === "bn" ? "EN" : "বাংলা"}
                        </button>
                      </div>
                    </div>

                    {/* Prominent Cover Emblem Card showcasing the Official Logo */}
                    <div className="hidden lg:flex lg:col-span-4 justify-end">
                      <div className="bg-[#0A1324]/82 backdrop-blur-md border border-[#D9B66F]/55 rounded-2xl p-3.5 shadow-2xl max-w-[230px] text-center">
                        <img
                          src={OFFICIAL_LOGO}
                          alt="Rashid Tiles Official Brand Logo"
                          className="w-full h-36 object-contain rounded-xl bg-black/35 p-1.5"
                        />
                        <div className="text-[11px] font-semibold text-[#D9B66F] mt-2">ডিজাইন • নির্মাণ • স্থায়িত্ব</div>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Interactive Scene Timeline Strip */}
                  <div className="absolute inset-x-4 md:inset-x-8 bottom-4 z-30 grid grid-cols-5 gap-2">
                    {activeScenes.slice(0, 5).map((sc, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSceneSelect(idx)}
                        className="text-left group focus:outline-none"
                      >
                        <div className="h-1 w-full bg-white/20 rounded-full overflow-hidden mb-1">
                          <div
                            className="h-full bg-[#D9B66F] transition-all duration-100"
                            style={{
                              width: idx < sceneIdx % activeScenes.length ? "100%" : idx === sceneIdx % activeScenes.length ? `${progress}%` : "0%"
                            }}
                          />
                        </div>
                        <span
                          className={`block text-[10px] md:text-[11px] truncate ${
                            idx === sceneIdx % activeScenes.length ? "text-[#D9B66F] font-bold" : "text-slate-300 group-hover:text-white"
                          }`}
                        >
                          {sc.titleBn}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Cover Strip: Bangladeshi Floor Tile Work Thumbnails directly under Cover */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                  {activeScenes.slice(0, 5).map((sc, idx) => (
                    <button
                      key={`${sc.src}-${idx}`}
                      onClick={() => handleSceneSelect(idx)}
                      className={`group text-left rounded-xl overflow-hidden border transition-all ${
                        idx === sceneIdx % activeScenes.length
                          ? "border-[#D9B66F] ring-1 ring-[#D9B66F]/60 bg-[#102B4E]/50"
                          : "border-white/10 hover:border-[#D9B66F]/40 bg-[#0D1729]/70"
                      }`}
                    >
                      <div className="aspect-[16/9] overflow-hidden">
                        <img
                          src={sc.src}
                          alt={sc.titleBn}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="p-2.5">
                        <div className="text-[11px] font-semibold text-white truncate">{sc.titleBn}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Metrics Strip */}
              <div className="border-t border-white/10 bg-[#0A1324]/80">
                <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 grid grid-cols-2 md:grid-cols-4 gap-6">
                  <div>
                    <div className="text-2xl font-bold text-[#D9B66F] tabular-nums">১৫+</div>
                    <div className="text-xs text-slate-300 mt-0.5">{lang === "bn" ? "বহুতল ভবন প্রজেক্ট সম্পন্ন" : "Multi-Storey Buildings Completed"}</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-[#D9B66F] tabular-nums">৫০,০০০+</div>
                    <div className="text-xs text-slate-300 mt-0.5">{lang === "bn" ? "বর্গফুট নিখুঁত ফ্লোরিং" : "Sq. Ft. Precision Flooring"}</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-[#D9B66F] tabular-nums">২৫+</div>
                    <div className="text-xs text-slate-300 mt-0.5">{lang === "bn" ? "দক্ষ মিস্ত্রি ও সুপারভাইজার" : "Skilled Masons & Supervisors"}</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-[#D9B66F] tabular-nums">১০০%</div>
                    <div className="text-xs text-slate-300 mt-0.5">{lang === "bn" ? "স্বচ্ছ হিসাব ও লেজার পরিমাপ" : "Transparent Laser Measurement"}</div>
                  </div>
                </div>
              </div>
            </section>

            {/* THREE CORE MARKETPLACE PILLARS ON HOME */}
            <MarketplaceHomePillars
              lang={lang}
              stats={marketplaceData?.stats}
              referralProgram={marketplaceData?.referralProgram}
              onNavigate={navigate}
            />

            {/* FEATURED DESIGN CATALOG PREVIEW ON HOME */}
            {catalogItems.length > 0 && (
              <section className="py-14 border-b border-white/10 bg-[#091120]/70">
                <div className="max-w-7xl mx-auto px-4 md:px-6 space-y-8">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                      <span className="text-xs font-semibold text-[#D9B66F]">
                        {lang === "bn" ? "বাংলাদেশি আবহাওয়া ও আধুনিক ভবনের উপযোগী" : "Curated for Bangladeshi Homes & Multi-Storeys"}
                      </span>
                      <h2 className="text-2xl md:text-3xl font-bold text-[#F5F0E9] mt-1">
                        {lang === "bn" ? "হাই-রেজোলিউশন টাইলস ডিজাইন ক্যাটালগ ও পরামর্শ" : "High-Resolution Design Catalog & Recommendations"}
                      </h2>
                    </div>
                    <button
                      onClick={() => navigate("/catalog")}
                      className="px-4 py-2 bg-[#102B4E] hover:bg-[#173B6B] text-[#D9B66F] text-xs font-bold rounded-lg border border-[#D9B66F]/40 inline-flex items-center gap-1.5 self-start md:self-auto"
                    >
                      <span>{lang === "bn" ? `সম্পূর্ণ ক্যাটালগ দেখুন (${catalogItems.length}টি)` : `View Full Catalog (${catalogItems.length})`}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {catalogItems.slice(0, 4).map(item => (
                      <div
                        key={item.id}
                        className="surface-multilayer border border-white/10 hover:border-[#D9B66F]/55 rounded-xl overflow-hidden flex flex-col justify-between transition-colors"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              setLightboxItem(item);
                              setLightboxZoomed(false);
                            }}
                            className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900 group block"
                          >
                            <img
                              src={item.imageUrl}
                              alt={item.titleBn}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex items-end justify-between p-3">
                              <span className="text-[11px] font-semibold text-[#D9B66F]">{item.roomType}</span>
                              <span className="text-[11px] text-white inline-flex items-center gap-1 bg-black/50 px-2 py-0.5 rounded">
                                <ZoomIn className="w-3 h-3" /> HD
                              </span>
                            </div>
                          </button>
                          <div className="p-4 space-y-2">
                            <div className="text-[11px] text-slate-400">
                              {item.tileSize} · {item.finish}
                            </div>
                            <h3 className="text-sm font-bold text-white leading-snug">{item.titleBn}</h3>
                            <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">{item.suggestionBn}</p>
                          </div>
                        </div>
                        <div className="px-4 pb-4 pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                          <span className="font-mono-tabular font-bold text-[#D9B66F]">৳ {Number(item.pricePerSqFt).toLocaleString()} / বর্গফুট</span>
                          <button
                            type="button"
                            onClick={() => navigate("/catalog")}
                            className="text-slate-200 hover:text-[#D9B66F] font-semibold inline-flex items-center gap-1"
                          >
                            <span>বিস্তারিত</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* HONESTY & WORKMANSHIP PHILOSOPHY SECTION */}
            <section className="py-16 md:py-20 max-w-7xl mx-auto px-4 md:px-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                <div className="lg:col-span-5 space-y-4">
                  <span className="text-xs font-semibold text-[#D9B66F] tracking-wide">
                    {lang === "bn" ? "আমাদের অঙ্গীকার ও মূলনীতি" : "Our Core Ethos"}
                  </span>
                  <h2 className="text-2xl md:text-4xl font-bold text-[#F5F0E9] leading-snug text-balance">
                    {lang === "bn"
                      ? (siteContent.ethosHeadlineBn || "আমাদের কাজ, আমাদের সততাই আমাদের একমাত্র ভরসা")
                      : "Our Work and Our Integrity Are Our Sole Foundation"}
                  </h2>
                  <p className="text-slate-300 text-sm md:text-base leading-relaxed">
                    {lang === "bn"
                      ? (siteContent.ethosBodyBn || "একটি ভবনের মেঝে ও দেয়াল শুধু সৌন্দর্য নয়—এটি সারা জীবনের স্থায়িত্বের প্রতীক। তাই প্রতিটি বর্গফুটের কাজে আমরা কোনো গোপনীয়তা বা আপস করি না।")
                      : "A building's floors and walls represent lifelong durability. From mortar ratio and laser alignment to transparent square-foot billing, complete honesty at every step is our true capital."}
                  </p>
                  <div className="pt-2">
                    <button
                      onClick={() => navigate("/quote")}
                      className="text-sm font-semibold text-[#D9B66F] hover:text-white inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>{lang === "bn" ? "সরাসরি প্রাক্কলন ও রেট জানুন" : "Get Transparent Estimate"}</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    {
                      num: "01",
                      titleBn: "স্বচ্ছ বর্গফুট ও লেজার পরিমাপ",
                      titleEn: "Transparent Laser Measurement",
                      descBn: "প্রতি ফ্লোরের কাজের হিসাব প্রকৌশলী বা মালিকের উপস্থিতিতে লেজার ও ফিতায় পরিমাপ করে চূড়ান্ত করা হয়—অতিরিক্ত কোনো গোপন চার্জ ছাড়াই।"
                    },
                    {
                      num: "02",
                      titleBn: "ম্যাটেরিয়াল ও মসলায় শূন্য আপস",
                      titleEn: "Zero Material Compromise",
                      descBn: "টাইলস বসানোর আগে সারফেস ক্লিনিং, সঠিক সিমেন্ট-বালু রেশিও, টাইলস অ্যাডহেসিভ ও গ্রাউটিংয়ে সর্বোচ্চ মান বজায় রাখা হয় যেন টাইলস কখনো ফাঁপা না হয়।"
                    },
                    {
                      num: "03",
                      titleBn: "প্রতিদিনের কাজের লিখিত জবাবদিহিতা",
                      titleEn: "Daily Supervisor Accountability",
                      descBn: "প্রতিদিন কত বর্গফুট কাজ শেষ হলো এবং কতজন কারিগর কাজ করলো তার বিস্তারিত দৈনিক রিপোর্ট আমাদের ডিজিটাল সিস্টেমে সংরক্ষিত থাকে।"
                    },
                    {
                      num: "04",
                      titleBn: "নির্ধারিত সময়ে হস্তান্তর ও স্থায়িত্ব",
                      titleEn: "On-Time Handover & Durability",
                      descBn: "চুক্তিবদ্ধ সময়ের মধ্যেই প্রতিটি তলার ফ্লোরিং, সিঁড়ি ও বাথরুম ফিনিশিং সম্পন্ন করে দীর্ঘমেয়াদী স্থায়িত্বের নিশ্চয়তা প্রদান।"
                    }
                  ].map(item => (
                    <div
                      key={item.num}
                      className="surface-multilayer border border-white/10 hover:border-[#D9B66F]/45 rounded-xl p-6 transition-colors"
                    >
                      <div className="text-xs font-mono-tabular text-[#D9B66F] mb-2">{item.num}</div>
                      <h3 className="text-base font-bold text-[#F5F0E9] mb-2">
                        {lang === "bn" ? item.titleBn : item.titleEn}
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed">{item.descBn}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* FEATURED PROJECTS PREVIEW */}
            <section className="py-16 border-t border-white/10 bg-[#0A1324]/75">
              <div className="max-w-7xl mx-auto px-4 md:px-6 space-y-10">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div>
                    <h2 className="text-2xl md:text-3xl font-bold text-[#F5F0E9]">
                      {lang === "bn" ? "চলমান ও সম্পন্ন প্রজেক্টসমূহ" : "Ongoing & Completed Projects"}
                    </h2>
                    <p className="text-xs md:text-sm text-slate-400 mt-1">
                      {lang === "bn" ? "ফরিদপুর ও পার্শ্ববর্তী জেলায় মানসম্মত বিল্ডিং ফিনিশিং সলিউশন" : "Building finishing solutions in Faridpur and surrounding districts"}
                    </p>
                  </div>
                  <button
                    onClick={() => navigate("/projects")}
                    className="text-xs font-semibold text-[#D9B66F] hover:text-white inline-flex items-center gap-1"
                  >
                    <span>{lang === "bn" ? "সব প্রজেক্ট দেখুন" : "View All Projects"}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {loadingPublic ? (
                    <div className="col-span-3 text-sm text-slate-400">লোড হচ্ছে...</div>
                  ) : (
                    (publicData.projects || []).map((p: any) => {
                      const totalCompleted = (p.floors || []).reduce((acc: number, f: any) => acc + (f.completedArea || 0), 0);
                      const pct = p.contractedArea ? Math.min(100, Math.round((totalCompleted / p.contractedArea) * 100)) : 0;
                      return (
                        <div
                          key={p.id}
                          onClick={() => navigate(`/p/${p.id}`)}
                          className="cursor-pointer surface-multilayer border border-white/10 hover:border-[#D9B66F]/50 rounded-xl p-6 transition-colors flex flex-col justify-between"
                        >
                          <div>
                            <div className="text-xs text-[#D9B66F] mb-2">
                              {p.id} · {p.status}
                            </div>
                            <h3 className="text-lg font-bold text-white mb-1">{p.name}</h3>
                            <p className="text-xs text-slate-400 mb-4">{p.address}</p>
                          </div>

                          <div className="space-y-2 pt-4 border-t border-white/10">
                            <div className="flex justify-between text-xs text-slate-300">
                              <span>{lang === "bn" ? "কাজের অগ্রগতি" : "Completion"}</span>
                              <span className="font-mono-tabular text-[#D9B66F]">{pct}% ({totalCompleted.toLocaleString()} / {p.contractedArea.toLocaleString()} sq ft)</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                              <div className="h-full bg-[#C49336]" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>

            {/* FOUNDER & PROPRIETOR SPOTLIGHT SECTION (HOME) */}
            <section className="py-16 border-t border-white/10">
              <div className="max-w-7xl mx-auto px-4 md:px-6">
                <div className="surface-multilayer border border-[#D9B66F]/40 rounded-2xl p-6 md:p-10 shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-4 flex flex-col items-center lg:items-start">
                    <div className="relative rounded-2xl overflow-hidden border-2 border-[#C49336] shadow-[0_18px_45px_rgba(0,0,0,0.55)] bg-[#0A1324] w-56 h-56 md:w-64 md:h-64">
                      <img
                        src={owner.photoUrl || DEFAULT_OWNER_PHOTO}
                        alt={owner.nameBn}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-5 space-y-4">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#D9B66F]">
                      {lang === "bn" ? "প্রতিষ্ঠাতা ও স্বত্বাধিকারী পরিচিতি" : "Founder & Proprietor"}
                    </span>
                    <div>
                      <h2 className="text-2xl md:text-3xl font-bold text-white">{owner.nameBn}</h2>
                      <p className="text-sm font-semibold text-[#D9B66F] mt-0.5">
                        {owner.designationBn} · {owner.companyBn}
                      </p>
                    </div>
                    <p className="text-sm text-slate-200 leading-relaxed">{owner.bioBn}</p>
                    <div className="flex flex-wrap gap-3 pt-1">
                      <a
                        href={`tel:${owner.phone}`}
                        className="px-4 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{owner.phone}</span>
                      </a>
                      <button
                        onClick={() => navigate("/rashid")}
                        className="px-4 py-2.5 bg-[#102B4E] hover:bg-[#173B6B] text-white text-xs font-semibold rounded-lg border border-[#D9B66F]/40 inline-flex items-center gap-1.5 transition-colors"
                      >
                        <QrCode className="w-3.5 h-3.5 text-[#D9B66F]" />
                        <span>{lang === "bn" ? "ডিজিটাল প্রোফাইল কার্ড" : "Digital Owner Card"}</span>
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-3 flex flex-col items-center justify-center bg-[#091120]/80 border border-[#D9B66F]/30 rounded-xl p-5 text-center space-y-2.5">
                    <div className="p-2 bg-white rounded-xl border-2 border-[#C49336]">
                      <QrCodeImage value={ownerProfileUrl} size={132} />
                    </div>
                    <div className="text-[11px] font-semibold text-[#D9B66F]">
                      {lang === "bn" ? "স্ক্যান করে কন্টাক্ট সেভ করুন" : "Scan to Save Contact"}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* SERVICES PAGE + INTERACTIVE TILE & MARBLE COST CALCULATOR */}
        {activeSection === "services" && (
          <section className="max-w-7xl mx-auto px-4 md:px-6 py-14 space-y-14">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-bold text-[#F5F0E9]">{lang === "bn" ? "আমাদের সকল সেবাসমূহ ও খরচ ক্যালকুলেটর" : "Professional Services & Cost Calculator"}</h2>
                <p className="text-sm text-slate-400 mt-2">
                  {lang === "bn"
                    ? "আবাসিক ও বাণিজ্যিক বহুতল ভবনের পূর্ণাঙ্গ টাইলস, মার্বেল ও গ্রানাইট সাবকন্ট্রাক্ট প্যাকেজ এবং তাৎক্ষণিক প্রাক্কলন"
                    : "Complete tiles, marble, and granite subcontracting services with instant material and labor estimation"}
                </p>
              </div>
              <a
                href="#cost-calculator"
                className="px-4 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg inline-flex items-center gap-2 self-start md:self-auto transition-colors shadow-md"
              >
                <Calculator className="w-4 h-4" />
                <span>{lang === "bn" ? "খরচ ক্যালকুলেটর ব্যবহার করুন" : "Open Cost Calculator"}</span>
              </a>
            </div>

            {/* INTERACTIVE TILE & MARBLE MATERIAL COST CALCULATOR */}
            <TileMarbleCostCalculator
              lang={lang}
              rates={publicData.rates || []}
              preset={calcPreset}
              onExportPdf={reportData => setCalcPdfData(reportData)}
              onSendToQuote={(payload: { category: string; area: number; materials: string; notes: string }) => {
                setQuotationForm(prev => ({
                  ...prev,
                  category: payload.category,
                  area: payload.area,
                  materials: payload.materials,
                  requirements: payload.notes
                }));
                navigate("/quote");
              }}
            />

            {/* SERVICE PACKAGES GRID */}
            <div className="space-y-6">
              <div>
                <h3 className="text-xl md:text-2xl font-bold text-[#F5F0E9]">
                  {lang === "bn" ? "সাবকন্ট্রাক্ট সার্ভিস প্যাকেজসমূহ" : "Subcontract Service Packages"}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {lang === "bn" ? "প্রতিটি কাজের জন্য লেজার অ্যালাইনমেন্ট ও মানসম্মত ফিনিশিংয়ের নিশ্চয়তা" : "Laser-aligned installation and guaranteed durability across every package"}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[
                  { num: "01", quoteCat: "Floor Tiles Installation", bn: "ফ্লোর টাইলস ইনস্টলেশন", en: "Floor Tiles Installation", desc: "লেজার লেভেল ও স্পেসার সহ সিরামিক, পোরসিলিন ও মিরর-পলিশ টাইলস।" },
                  { num: "02", quoteCat: "Wall Tiles Installation", bn: "ওয়াল টাইলস ইনস্টলেশন", en: "Wall Tiles Installation", desc: "অ্যাডহেসিভ ও ক্রস-স্পেসার ব্যবহার করে দীর্ঘস্থায়ী ওয়াল ক্ল্যাডিং।" },
                  { num: "03", quoteCat: "Bathroom Tiles Installation", bn: "বাথরুম টাইলস ও ওয়াটারপ্রুফিং", en: "Bathroom Tiles & Waterproofing", desc: "স্লোপ-পারফেক্ট ড্রেইনেজ ও লিকেজ-প্রুফ বাথরুম ফিনিশিং।" },
                  { num: "04", quoteCat: "Granite Installation", bn: "কিচেন ও কাউন্টারটপ গ্রানাইট", en: "Kitchen & Granite Countertops", desc: "মাপমতো গ্রানাইট কাটিং, সিঙ্ক হোল ও গ্লসি ওয়াল টাইলস।" },
                  { num: "05", quoteCat: "Marble Installation", bn: "মার্বেল ইনস্টলেশন ও পলিশিং", en: "Marble Installation & Polishing", desc: "ইম্পোর্টেড মার্বেল ফিটিং, ইনলে ডিজাইন ও ডায়মন্ড পলিশিং।" },
                  { num: "06", quoteCat: "Granite Installation", bn: "সিঁড়ি ফ্লোরিং ও নজিং", en: "Staircase Flooring & Nosing", desc: "নন-স্লিপ গ্রুভিং এবং চ্যাম্পফার্ড এজ সহ সিঁড়ির গ্রানাইট ও মার্বেল।" },
                  { num: "07", quoteCat: "Floor Tiles Installation", bn: "কমার্শিয়াল বিল্ডিং ফিনিশিং", en: "Commercial Building Finishing", desc: "শপিং মল, শোরুম এবং অফিস লবির হেভি-ডিউটি ফ্লোরিং।" },
                  { num: "08", quoteCat: "Floor Tiles Installation", bn: "রেসিডেন্সিয়াল বিল্ডিং প্রজেক্ট", en: "Residential Building Projects", desc: "একক বা বহুতল অ্যাপার্টমেন্টের সম্পূর্ণ ফ্লোরিং সাবকন্ট্রাক্ট।" }
                ].map(s => (
                  <div key={s.num} className="surface-multilayer border border-white/10 rounded-xl p-6 flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-mono-tabular text-[#D9B66F] mb-2">{s.num}</div>
                      <h4 className="text-lg font-bold text-white mb-2">{lang === "bn" ? s.bn : s.en}</h4>
                      <p className="text-xs text-slate-300 leading-relaxed mb-5">{s.desc}</p>
                    </div>
                    <button
                      onClick={() => {
                        setQuotationForm(prev => ({ ...prev, category: s.quoteCat }));
                        navigate("/quote");
                      }}
                      className="text-xs font-semibold text-[#D9B66F] hover:text-white inline-flex items-center gap-1 self-start"
                    >
                      <span>{lang === "bn" ? "কোটেশন অনুরোধ করুন" : "Request Quote"}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* DESIGN CATALOG PAGE (/catalog) — BANGLADESHI ARCHITECTURAL RECOMMENDATIONS & HIGH-RES GALLERY */}
        {activeSection === "catalog" && (
          <section className="max-w-7xl mx-auto px-4 md:px-6 py-14 space-y-12">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-white/10 pb-6">
              <div>
                <span className="text-xs font-semibold text-[#D9B66F]">
                  {lang === "bn" ? "বাংলাদেশের আবহাওয়া ও ভবন উপযোগী আধুনিক ডিজাইন" : "Bangladeshi Architectural Finishing Guide & Catalog"}
                </span>
                <h2 className="text-3xl font-bold text-[#F5F0E9] mt-1">
                  {lang === "bn" ? "হাই-রেজোলিউশন টাইলস ডিজাইন ক্যাটালগ ও পরামর্শ" : "High-Resolution Design Catalog & Tile Recommendations"}
                </h2>
                <p className="text-sm text-slate-300 mt-2 max-w-3xl">
                  {lang === "bn"
                    ? "ওয়াশরুম, ড্রয়িং-ডাইনিং, কিচেন ও সিঁড়িতে বাংলাদেশের পরিবেশ অনুযায়ী কোন টাইলস, গ্রানাইট বা গ্রাউট সবচেয়ে ভালো হবে তা হাই-রেজোলিউশন ছবিসহ দেখুন।"
                    : "Explore real Bangladeshi apartment & commercial interior designs with high-resolution zoom view, tile size, finish, and technical guidance."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#091120]/90 border border-white/10 rounded-xl self-start">
                {[
                  { id: "All", bn: "সব ডিজাইন", en: "All" },
                  { id: "Washroom", bn: "ওয়াশরুম ও বাথরুম", en: "Washroom" },
                  { id: "Living", bn: "ড্রয়িং ও ফ্লোর", en: "Living & Floor" },
                  { id: "Kitchen", bn: "কিচেন ও ব্যালকনি", en: "Kitchen & Balcony" },
                  { id: "Staircase", bn: "সিঁড়ি ও গ্রানাইট", en: "Staircase" }
                ].map(cat => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCatalogCategory(cat.id)}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      catalogCategory === cat.id
                        ? "bg-[#C49336] text-[#090E1A]"
                        : "text-slate-300 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    {lang === "bn" ? cat.bn : cat.en}
                  </button>
                ))}
              </div>
            </div>

            {/* Catalog Design Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {catalogItems
                .filter(item => catalogCategory === "All" || item.category?.toLowerCase() === catalogCategory.toLowerCase())
                .map(item => (
                  <article
                    key={item.id}
                    className="surface-multilayer border border-white/10 hover:border-[#D9B66F]/55 rounded-2xl overflow-hidden flex flex-col justify-between transition-colors shadow-xl"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setLightboxItem(item);
                          setLightboxZoomed(false);
                        }}
                        className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900 group block"
                      >
                        <img
                          src={item.imageUrl}
                          alt={lang === "bn" ? item.titleBn : item.titleEn}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent flex items-end justify-between p-4">
                          <div className="text-left">
                            <div className="text-[11px] font-semibold text-[#D9B66F]">{item.roomType}</div>
                            <div className="text-xs text-slate-200 font-mono-tabular">{item.tileSize}</div>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-[#091120]/85 border border-[#D9B66F]/50 text-[11px] text-white inline-flex items-center gap-1">
                            <ZoomIn className="w-3.5 h-3.5 text-[#D9B66F]" />
                            <span>HD ভিউ</span>
                          </span>
                        </div>
                      </button>

                      <div className="p-5 space-y-3">
                        <div className="text-[11px] text-slate-400">
                          {item.finish} · {item.materialGrade}
                        </div>
                        <h3 className="text-lg font-bold text-white leading-snug">
                          {lang === "bn" ? item.titleBn : item.titleEn}
                        </h3>
                        <div className="bg-[#091120]/75 border border-white/10 rounded-xl p-3.5 space-y-1">
                          <div className="text-[11px] font-bold text-[#D9B66F]">
                            {lang === "bn" ? "বাংলাদেশের প্রেক্ষাপটে আমাদের পরামর্শ" : "Our Bangladesh Site Advice"}
                          </div>
                          <p className="text-xs text-slate-200 leading-relaxed">
                            {lang === "bn" ? item.suggestionBn : item.suggestionEn || item.suggestionBn}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="text-[11px] text-slate-400 block">আনুমানিক দর</span>
                        <span className="text-base font-bold font-mono-tabular text-[#D9B66F]">
                          ৳ {Number(item.pricePerSqFt).toLocaleString()} / বর্গফুট
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const workMap: Record<string, string> = {
                              Washroom: "Bathroom Tiles Installation",
                              Living: "Floor Tiles Installation",
                              Kitchen: "Wall Tiles Installation",
                              Staircase: "Staircase Flooring"
                            };
                            setCalcPreset({
                              workType: workMap[item.category] || "Floor Tiles Installation",
                              materialRate: Number(item.pricePerSqFt) || 165
                            });
                            navigate("/services");
                          }}
                          className="px-3 py-2 bg-[#102B4E] hover:bg-[#173B6B] text-white text-xs font-semibold rounded-lg border border-white/15"
                        >
                          খরচ হিসাব
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setQuotationForm(prev => ({
                              ...prev,
                              category: item.category === "Washroom" ? "Bathroom Tiles Installation" : item.category === "Staircase" ? "Granite Installation" : "Floor Tiles Installation",
                              materials: item.materialGrade || item.titleBn
                            }));
                            navigate("/quote");
                          }}
                          className="px-3 py-2 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg"
                        >
                          কোোটেশন
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
            </div>

            {/* Bangladeshi Room-by-Room Tile & Material Technical Advisory Matrix */}
            <div className="surface-multilayer border border-[#D9B66F]/35 rounded-2xl p-6 md:p-8 space-y-5">
              <div>
                <h3 className="text-xl md:text-2xl font-bold text-[#F5F0E9]">
                  {lang === "bn" ? "বাংলাদেশের ভবনের জন্য রুম-ভিত্তিক টাইলস ও ফ্লোরিং গাইডলাইন" : "Room-by-Room Bangladeshi Tile & Stone Advisory"}
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  {lang === "bn" ? "আর্দ্রতা, তাপমাত্রা ও দীর্ঘস্থায়ী ব্যবহারের ওপর ভিত্তি করে কোন অংশে কী ব্যবহার করবেন" : "Practical engineering selection matrix for Bangladesh apartments and commercial projects"}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#D9B66F]/40 text-[#D9B66F]">
                      <th className="py-3 pr-4">রুম / স্থান</th>
                      <th className="py-3 pr-4">উপযুক্ত টাইলস সাইজ</th>
                      <th className="py-3 pr-4">ফিনিশ ও মান</th>
                      <th className="py-3 pr-4">সেটিং মসলা ও গ্রাউট</th>
                      <th className="py-3">কেন এটি ভালো (বাংলাদেশি প্রেক্ষাপট)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 text-slate-200">
                    <tr>
                      <td className="py-3 pr-4 font-bold text-white">ওয়াশরুম ফ্লোর</td>
                      <td className="py-3 pr-4 font-mono-tabular">৩০০×৩০০ মিমি (১২″×১২″)</td>
                      <td className="py-3 pr-4">ম্যাট অ্যান্টি-স্কিড পোরসিলিন</td>
                      <td className="py-3 pr-4">টাইলস অ্যাডহেসিভ + ইপক্সি গ্রাউট</td>
                      <td className="py-3">সাবান-পানিতে পা পিছলায় না ও নিচতলায় পানি চুইয়ে ড্যাম্প হয় না।</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-bold text-white">ওয়াশরুম দেয়াল</td>
                      <td className="py-3 pr-4 font-mono-tabular">৩০০×৬০০ মিমি (১২″×২৪″)</td>
                      <td className="py-3 pr-4">গ্লসি মার্বেল-ভেইন সিরামিক</td>
                      <td className="py-3 pr-4">হোয়াইট অ্যাডহেসিভ + ওয়াটারপ্রুফ গ্রাউট</td>
                      <td className="py-3">আয়রন বা সাবানের দাগ সহজেই মোছা যায়, ছোট বাথরুমও উজ্জ্বল ও বড় দেখায়।</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-bold text-white">ড্রয়িং ও ডাইনিং</td>
                      <td className="py-3 pr-4 font-mono-tabular">৮০০×৮০০ বা ৬০০×৬০০</td>
                      <td className="py-3 pr-4">মিরর-পলিশ ডাবল-চার্জ পোরসিলিন</td>
                      <td className="py-3 pr-4">সিমেন্ট-বালু + ২মিমি স্পেসার ও গ্রাউট</td>
                      <td className="py-3">জোড়া কম থাকে, ধুলা জমে না এবং কালো গ্রানাইট বর্ডার দিলে লাক্সারি লুক আসে।</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-bold text-white">কিচেন ও ব্যালকনি</td>
                      <td className="py-3 pr-4 font-mono-tabular">২০০×১২০০ উড-প্ল্যাঙ্ক / স্ল্যাব</td>
                      <td className="py-3 pr-4">রাস্তিক অ্যান্টি-স্লিপ + ব্ল্যাক গ্রানাইট টপ</td>
                      <td className="py-3 pr-4">ইপক্সি গ্রাউট + স্লোপ ফিনিশিং</td>
                      <td className="py-3">তাপ ও তেলের দাগ প্রতিরোধী এবং বৃষ্টির ছাঁটে বারান্দায় পিছলে যাওয়ার ভয় থাকে না।</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 font-bold text-white">সিঁড়ি ও মেইন লবি</td>
                      <td className="py-3 pr-4 font-mono-tabular">১৮ মিমি গ্রানাইট / মার্বেল স্ল্যাব</td>
                      <td className="py-3 pr-4">ডাবল অ্যান্টি-স্লিপ খাঁজ ও নজিং</td>
                      <td className="py-3 pr-4">হাই-গ্রেড সিমেন্ট-অ্যাডহেসিভ ও ডায়মন্ড পলিশ</td>
                      <td className="py-3">অতিরিক্ত হাঁটাচলায় ভাঙে না; প্রান্তে নজিং থাকায় বর্ষায় সিঁড়িতে ওঠানামা নিরাপদ।</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* PROJECTS GALLERY PAGE */}
        {activeSection === "projects" && (
          <section className="max-w-7xl mx-auto px-4 md:px-6 py-14 space-y-12">
            <div>
              <h2 className="text-3xl font-bold text-[#F5F0E9]">{lang === "bn" ? "প্রজেক্ট গ্যালারি ও কাজের অগ্রগতি" : "Project Gallery & Progress"}</h2>
              <p className="text-sm text-slate-400 mt-2">
                {lang === "bn" ? "বাংলাদেশের বিভিন্ন ভবনের ফ্লোর, সিঁড়ি ও মার্বেল কাজের বাস্তব দৃশ্য" : "Real site views of our tile, staircase, and marble finishing work across Bangladesh"}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {activeScenes.map((sc, idx) => (
                <div key={idx} className="surface-multilayer border border-white/10 rounded-xl overflow-hidden">
                  <div className="aspect-[16/10] overflow-hidden bg-slate-900">
                    <img src={sc.src} alt={sc.titleEn} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </div>
                  <div className="p-4">
                    <h3 className="text-sm font-bold text-white">{lang === "bn" ? sc.titleBn : sc.titleEn}</h3>
                    <p className="text-xs text-slate-300 mt-1">{sc.captionBn}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {(publicData.projects || []).map((p: any) => (
                <div key={p.id} className="surface-multilayer border border-white/10 rounded-xl p-6 space-y-4">
                  <div className="border-b border-white/10 pb-3">
                    <div className="text-xs text-[#D9B66F]">{p.id} · {p.status}</div>
                    <h3 className="text-lg font-bold text-white mt-1">{p.name}</h3>
                    <p className="text-xs text-slate-400">{p.address}</p>
                  </div>
                  <div className="space-y-1.5">
                    {(p.floors || []).map((f: any) => (
                      <div key={f.floorNum} className="flex justify-between text-xs bg-[#091120] px-3 py-2 rounded border border-white/5">
                        <span className="text-slate-300">Floor {f.floorNum} ({f.area} sq ft)</span>
                        <span className="text-[#D9B66F] font-medium">{f.tilesStatus}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* QUOTATION REQUEST PAGE */}
        {activeSection === "quote" && (
          <section className="max-w-3xl mx-auto px-4 py-14">
            <div className="surface-multilayer border border-[#D9B66F]/30 rounded-xl p-6 md:p-8 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-white/10">
                <div>
                  <h2 className="text-2xl font-bold text-[#F5F0E9] mb-1">
                    {lang === "bn" ? "কোটেশনের জন্য অনুরোধ করুন" : "Request a Project Quotation"}
                  </h2>
                  <p className="text-xs text-slate-300">
                    {lang === "bn" ? "আপনার বিল্ডিংয়ের তথ্য দিন, আমাদের ম্যানেজার দ্রুত সঠিক রেট ও প্রাক্কলন পাঠাবেন।" : "Submit your building specifications to receive an accurate estimate."}
                  </p>
                </div>

                {firebaseUser ? (
                  <div className="flex items-center gap-2.5 bg-[#091120] border border-[#D9B66F]/35 rounded-lg px-3 py-2 text-xs">
                    <Cloud className="w-4 h-4 text-[#D9B66F] shrink-0" />
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate max-w-[160px]">
                        {firebaseUser.displayName || firebaseUser.email}
                      </div>
                      <div className="text-[10px] text-emerald-300">Cloud Sync Active</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => signOutFirebase()}
                      className="text-slate-300 hover:text-white p-1"
                      title={lang === "bn" ? "সাইন আউট" : "Sign out"}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={cloudAuthBusy}
                    onClick={handleClientGoogleSignIn}
                    className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#102B4E] hover:bg-[#173B6B] border border-[#D9B66F]/40 rounded-lg text-xs font-semibold text-white transition-colors"
                  >
                    <Cloud className="w-3.5 h-3.5 text-[#D9B66F]" />
                    <span>
                      {cloudAuthBusy
                        ? "..."
                        : lang === "bn"
                          ? "Google দিয়ে ক্লাউডে সেভ করুন"
                          : "Sign in with Google"}
                    </span>
                  </button>
                )}
              </div>

              {cloudQuoteMsg && (
                <div className="mb-4 p-3 bg-sky-950/60 border border-sky-500/40 rounded-lg text-xs text-sky-100">
                  {cloudQuoteMsg}
                </div>
              )}

              {quoteResult && (
                <div className="mb-6 p-4 bg-emerald-950/75 border border-emerald-600/50 rounded-lg text-sm text-emerald-100 space-y-2">
                  <div className="font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>{lang === "bn" ? "কোটেশন সফলভাবে জমা হয়েছে!" : "Quotation Request Submitted!"}</span>
                  </div>
                  <p className="text-xs text-emerald-200">
                    Reference ID: <span className="font-mono-tabular font-bold">{quoteResult.id}</span> · Estimated Value:{" "}
                    <span className="font-mono-tabular font-bold">৳ {Number(quoteResult.estimatedAmount).toLocaleString()}</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <button
                      onClick={() => navigate(`/q/${quoteResult.id}`)}
                      className="text-xs underline text-[#D9B66F] inline-block"
                    >
                      {lang === "bn" ? "আপনার কোটেশন শর্ট লিংক দেখুন" : "View Shareable Quotation Link"}
                    </button>
                    {!firebaseUser && (
                      <button
                        type="button"
                        disabled={cloudAuthBusy}
                        onClick={() => handleSaveCurrentQuoteToCloud(quoteResult)}
                        className="text-xs px-3 py-1 bg-[#C49336] text-[#090E1A] font-bold rounded"
                      >
                        {lang === "bn" ? "Google ক্লাউডে সংরক্ষণ করুন" : "Save to Google Cloud"}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {quoteError && (
                <div className="mb-4 p-3 bg-red-950/70 border border-red-500/50 rounded-lg text-xs text-red-200">{quoteError}</div>
              )}

              <form onSubmit={submitQuotation} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">{lang === "bn" ? "আপনার নাম *" : "Full Name *"}</label>
                    <input
                      type="text"
                      required
                      value={quotationForm.customerName}
                      onChange={e => setQuotationForm({ ...quotationForm, customerName: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white focus:border-[#C49336] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">{lang === "bn" ? "মোবাইল নম্বর *" : "Phone Number *"}</label>
                    <input
                      type="text"
                      required
                      value={quotationForm.phone}
                      onChange={e => setQuotationForm({ ...quotationForm, phone: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white focus:border-[#C49336] focus:outline-none"
                      placeholder="+88017..."
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">{lang === "bn" ? "বিল্ডিংয়ের নাম" : "Building Name"}</label>
                    <input
                      type="text"
                      value={quotationForm.buildingName}
                      onChange={e => setQuotationForm({ ...quotationForm, buildingName: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white focus:border-[#C49336] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">{lang === "bn" ? "প্রজেক্টের ঠিকানা" : "Location"}</label>
                    <input
                      type="text"
                      value={quotationForm.location}
                      onChange={e => setQuotationForm({ ...quotationForm, location: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white focus:border-[#C49336] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">{lang === "bn" ? "বিল্ডিং টাইপ" : "Building Type"}</label>
                    <select
                      value={quotationForm.buildingType}
                      onChange={e => setQuotationForm({ ...quotationForm, buildingType: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white"
                    >
                      <option value="Residential">Residential</option>
                      <option value="Commercial">Commercial</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">{lang === "bn" ? "ফ্লোর সংখ্যা" : "Floors"}</label>
                    <input
                      type="number"
                      min={1}
                      value={quotationForm.floors}
                      onChange={e => setQuotationForm({ ...quotationForm, floors: Number(e.target.value) })}
                      className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">{lang === "bn" ? "ক্ষেত্রফল (বর্গফুট)" : "Area (Sq. Ft.)"}</label>
                    <input
                      type="number"
                      min={100}
                      value={quotationForm.area}
                      onChange={e => setQuotationForm({ ...quotationForm, area: Number(e.target.value) })}
                      className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">{lang === "bn" ? "কাজের ক্যাটাগরি" : "Work Category"}</label>
                    <select
                      value={quotationForm.category}
                      onChange={e => setQuotationForm({ ...quotationForm, category: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white"
                    >
                      <option value="Floor Tiles Installation">Floor Tiles Installation</option>
                      <option value="Wall Tiles Installation">Wall Tiles Installation</option>
                      <option value="Marble Installation">Marble Installation</option>
                      <option value="Granite Installation">Granite Installation</option>
                      <option value="Bathroom Tiles Installation">Bathroom & Kitchen Tiles</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">{lang === "bn" ? "পছন্দের ম্যাটেরিয়াল" : "Materials"}</label>
                    <input
                      type="text"
                      value={quotationForm.materials}
                      onChange={e => setQuotationForm({ ...quotationForm, materials: e.target.value })}
                      className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {lang === "bn" ? "আপনার প্রস্তাবিত রেট / বিড (প্রতি বর্গফুট ৳, ঐচ্ছিক)" : "Your Proposed Rate / Bid (Per Sq. Ft. ৳, Optional)"}
                  </label>
                  <input
                    type="number"
                    min={50}
                    value={quotationForm.customRatePerSqFt}
                    onChange={e => setQuotationForm({ ...quotationForm, customRatePerSqFt: e.target.value })}
                    placeholder={lang === "bn" ? "যেমন: বাজার দরের চেয়ে কম বা বেশি রেট প্রস্তাব করতে পারেন..." : "e.g. Propose your desired rate per sq ft..."}
                    className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white focus:border-[#C49336] focus:outline-none tabular-nums"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    {lang === "bn"
                      ? "* নির্দিষ্ট না করলে আমাদের বর্তমান স্ট্যান্ডার্ড বাজার দর প্রযোজ্য হবে।"
                      : "* If left blank, standard current market rate will apply."}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {lang === "bn" ? "রুমের মাপ ও অতিরিক্ত তথ্য (ঐচ্ছিক)" : "Room Dimensions & Additional Notes (Optional)"}
                  </label>
                  <textarea
                    rows={2}
                    value={quotationForm.requirements}
                    onChange={e => setQuotationForm({ ...quotationForm, requirements: e.target.value })}
                    placeholder={lang === "bn" ? "যেমন: রুমের মাপ, পছন্দকৃত ব্র্যান্ড বা কাজের সময়সীমা..." : "e.g. room dimensions, preferred brand, or timeline..."}
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-sm text-white focus:border-[#C49336] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingQuote}
                  className="w-full py-3 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] font-bold rounded-lg text-sm transition-colors"
                >
                  {submittingQuote ? "জমা হচ্ছে..." : lang === "bn" ? "কোটেশন জমা দিন" : "Submit Quotation Request"}
                </button>
              </form>

              {firebaseUser && cloudQuotations.length > 0 && (
                <div className="mt-8 pt-6 border-t border-white/10 space-y-3">
                  <h3 className="text-sm font-bold text-[#D9B66F] flex items-center gap-2">
                    <Cloud className="w-4 h-4" />
                    <span>
                      {lang === "bn"
                        ? "আপনার ক্লাউডে সংরক্ষিত কোটেশনসমূহ"
                        : "Your Saved Cloud Quotations"}
                    </span>
                  </h3>
                  <div className="space-y-2">
                    {cloudQuotations.map((cq: any) => (
                      <div
                        key={cq.id}
                        className="flex flex-wrap items-center justify-between gap-2 bg-[#091120] border border-white/10 rounded-lg p-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-white">
                            {cq.id} · {cq.buildingName}
                          </div>
                          <div className="text-slate-400">
                            {cq.category} · {cq.area} sq ft · {cq.status}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono-tabular font-bold text-[#D9B66F]">
                            ৳ {Number(cq.totalAmount || 0).toLocaleString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => navigate(`/q/${cq.id}`)}
                            className="text-[#D9B66F] hover:underline"
                          >
                            {lang === "bn" ? "দেখুন" : "View"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* CONTACT PAGE */}
        {activeSection === "contact" && (
          <section className="max-w-5xl mx-auto px-4 py-14">
            <div className="surface-multilayer border border-white/10 rounded-xl p-8 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
              <div className="space-y-5">
                <h2 className="text-3xl font-bold text-[#F5F0E9]">{lang === "bn" ? "সরাসরি যোগাযোগ করুন" : "Contact Us"}</h2>
                <p className="text-sm text-slate-300">
                  {lang === "bn"
                    ? "অম্বিকাপুর, ফরিদপুর এবং সারা বাংলাদেশে বহুতল ভবনের ফ্লোরিং সাবকন্ট্রাক্টের জন্য যোগাযোগ করুন।"
                    : "Reach out for multi-storey flooring subcontracting across Faridpur and Bangladesh."}
                </p>
                <div className="space-y-3 text-sm text-slate-200">
                  <div className="flex items-center gap-3">
                    <MapPin className="w-4 h-4 text-[#D9B66F]" />
                    <span>অম্বিকাপুর, ফরিদপুর, বাংলাদেশ (Ambikapur, Faridpur)</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-[#D9B66F]" />
                    <span className="font-mono-tabular">{owner.phone}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-[#D9B66F]" />
                    <span>{owner.email}</span>
                  </div>
                </div>
                <div className="pt-2 flex flex-wrap gap-2.5">
                  <button
                    onClick={() => navigate("/rashid")}
                    className="px-3.5 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg inline-flex items-center gap-1.5 transition-colors shadow"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>মালিকের প্রোফাইল ও QR</span>
                  </button>
                  <a
                    href="https://facebook.com/rashidtilesbd"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2.5 bg-[#1877F2] hover:bg-[#166fe5] text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 transition-colors shadow"
                  >
                    <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                    <span>ফেসবুক পেজ</span>
                  </a>
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=Ambikapur+Faridpur+Rashid+Tiles"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2.5 bg-red-700 hover:bg-red-600 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 transition-colors shadow"
                  >
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span>গুগল ম্যাপ প্রোফাইল</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyWebsiteLink}
                    className="px-3.5 py-2.5 bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg border border-emerald-400/40 inline-flex items-center gap-1.5 transition-colors shadow"
                  >
                    {copiedLink ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedLink ? "লিংক কপি হয়েছে!" : "শর্ট লিংক কপি করুন"}</span>
                  </button>
                  <a
                    href="/owner.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2.5 bg-[#102B4E] hover:bg-[#173B6B] text-white text-xs font-semibold rounded-lg border border-white/15 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#D9B66F]" />
                    <span>HTML কার্ড</span>
                  </a>
                </div>
              </div>
              <div className="bg-[#091120]/85 border border-[#D9B66F]/30 rounded-xl p-6 flex flex-col items-center justify-center text-center space-y-4">
                <div className="flex items-center gap-3">
                  <img
                    src={owner.photoUrl || DEFAULT_OWNER_PHOTO}
                    alt={owner.nameBn}
                    className="w-16 h-16 rounded-xl object-cover object-top border-2 border-[#C49336] shadow-lg bg-[#0A1324]"
                  />
                  <div className="text-left">
                    <h3 className="text-sm font-bold text-white">{owner.nameBn}</h3>
                    <p className="text-[11px] text-[#D9B66F]">{owner.designationBn}</p>
                  </div>
                </div>
                <div className="p-2 bg-white rounded-xl border-2 border-[#C49336]">
                  <QrCodeImage value={ownerProfileUrl} size={148} />
                </div>
                <p className="text-xs text-[#D9B66F]">স্ক্যান করে সরাসরি যোগাযোগ সেভ করুন</p>
                <a
                  href={`https://wa.me/${owner.whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg transition-colors"
                >
                  WhatsApp এ কথা বলুন
                </a>
              </div>
            </div>
          </section>
        )}

        {/* MARKETPLACE: FIND VERIFIED TECHNICIANS (/technicians) */}
        {activeSection === "technicians" && (
          <FindTechnicianDirectoryPage
            lang={lang}
            authToken={authToken}
            currentUser={currentUser}
            onNavigate={navigate}
            onBookTechnician={(tech) => {
              setPreselectedBookingTechId(tech.id);
              navigate(`/booking?tech=${encodeURIComponent(tech.id)}`);
            }}
          />
        )}

        {/* MARKETPLACE: TECHNICIAN REGISTRATION (/technician-register) */}
        {activeSection === "technician-register" && (
          <TechnicianRegistrationPage
            lang={lang}
            onSuccessLogin={(token, user) => {
              sessionStorage.setItem("rt_erp_token", token);
              setAuthToken(token);
              setCurrentUser(user);
              refreshPublic();
            }}
            onNavigate={navigate}
          />
        )}

        {/* MARKETPLACE: QR MEMBERSHIP VERIFICATION (/verify & /verify/:id) */}
        {activeSection === "verify" && (
          <MembershipVerificationPage
            lang={lang}
            initialMembershipId={
              pathname.startsWith("/verify/") ? decodeURIComponent(pathname.replace("/verify/", "").split("/")[0]) : ""
            }
            onNavigate={navigate}
          />
        )}

        {/* MARKETPLACE: SERVICE BOOKING (/booking) */}
        {activeSection === "booking" && (
          <CustomerBookingPage
            lang={lang}
            authToken={authToken}
            currentUser={currentUser}
            technicians={marketplaceData?.technicians || []}
            preselectedTechId={preselectedBookingTechId}
            activeReferralCode={activeReferralCode}
            onNavigate={navigate}
          />
        )}

        {/* MARKETPLACE: REFERRAL & CUSTOMER APPRECIATION (/referral & /ref/:code) */}
        {activeSection === "referral" && (
          <ReferralRewardsPage
            lang={lang}
            currentUser={currentUser}
            referralProgram={marketplaceData?.referralProgram}
            onNavigate={navigate}
          />
        )}

        {/* MARKETPLACE: AUTHENTICATED CUSTOMER / TECHNICIAN PORTAL (/portal) */}
        {activeSection === "portal" && (
          <MarketplaceUserPortal
            authToken={authToken}
            setAuthToken={setAuthToken}
            currentUser={currentUser}
            setCurrentUser={setCurrentUser}
            lang={lang}
            onNavigate={navigate}
            activeReferralCode={activeReferralCode}
            onBookmarkChange={refreshPublic}
          />
        )}

        {/* MARKETPLACE: PUBLIC VERIFIED REVIEWS (/reviews) */}
        {activeSection === "reviews" && (
          <PublicReviewsPage
            lang={lang}
            reviews={marketplaceData?.reviews || []}
            onNavigate={navigate}
          />
        )}

        {/* MARKETPLACE: PUBLIC ABOUT, FAQ, TERMS, PRIVACY & POLICIES */}
        {activeSection === "policy" && (
          <PublicPolicyAndInfoPage
            page={pathname.replace("/", "") as any}
            lang={lang}
            commissionSummary={marketplaceData?.commissionSummary}
            referralProgram={marketplaceData?.referralProgram}
            onNavigate={navigate}
          />
        )}
      </main>

      {/* WhatsApp Floating Button */}
      <a
        href={`https://wa.me/${owner.whatsapp}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contact via WhatsApp"
        className="no-print fixed bottom-5 right-5 w-12 h-12 bg-emerald-700 hover:bg-emerald-600 text-white rounded-full flex items-center justify-center shadow-xl border border-[#D9B66F]/50 z-40 transition-transform hover:scale-105"
      >
        <Phone className="w-5 h-5" />
      </a>

      {/* Customer AI Assistant & Visual Design Monitor (Ira) */}
      <CustomerAiMonitor catalogItems={publicData?.catalog || []} onNavigate={navigate} />

      {/* Quiet Corporate Footer (No Admin Portal Links Exposed Publicly) */}
      <footer className="no-print relative z-10 bg-[#070B14]/95 border-t border-white/10 py-10 mt-auto">
        <div className="max-w-7xl mx-auto px-4 md:px-6 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <img src={OFFICIAL_LOGO} alt="Rashid Tiles" className="w-10 h-10 object-contain rounded border border-[#C49336]/50" />
              <span className="font-bold text-sm text-[#F5F0E9]">রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              ডিজাইন • নির্মাণ • স্থায়িত্ব — অম্বিকাপুর, ফরিদপুর। ভেরিফায়েড টাইল মিস্ত্রি মার্কেটপ্লেস ও পেশাদার নির্মাণ সেবা।
            </p>
          </div>
          <div className="text-xs text-slate-400 space-y-2">
            <div className="font-semibold text-[#D9B66F]">মার্কেটপ্লেস ও দ্রুত লিংক</div>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              <button onClick={() => navigate("/technicians")} className="hover:text-white">মিস্ত্রি খুঁজুন</button>
              <button onClick={() => navigate("/technician-register")} className="hover:text-white">মিস্ত্রি নিবন্ধন</button>
              <button onClick={() => navigate("/verify")} className="hover:text-white">QR কার্ড যাচাই</button>
              <button onClick={() => navigate("/booking")} className="hover:text-white">কাজের বুকিং</button>
              <button onClick={() => navigate("/referral")} className="hover:text-white">রেফার ও বোনাস</button>
              <button onClick={() => navigate("/portal")} className="hover:text-white">পোর্টাল লগইন</button>
              <button onClick={() => navigate("/reviews")} className="hover:text-white">কাস্টমার রিভিউ</button>
              <button onClick={() => navigate("/services")} className="hover:text-white">টাইলস ক্যালকুলেটর</button>
              <button onClick={() => navigate("/catalog")} className="hover:text-white">ডিজাইন ক্যাটালগ</button>
              <button onClick={() => navigate("/projects")} className="hover:text-white">প্রজেক্ট</button>
              <button onClick={() => navigate("/rashid")} className="hover:text-white">মালিকের কার্ড</button>
              <button onClick={() => navigate("/about")} className="hover:text-white">আমাদের সম্পর্কে</button>
              <button onClick={() => navigate("/faq")} className="hover:text-white">FAQ</button>
              <button onClick={() => navigate("/commission-policy")} className="hover:text-white">কমিশন নীতি</button>
              <button onClick={() => navigate("/referral-policy")} className="hover:text-white">রেফারেল নীতি</button>
              <button onClick={() => navigate("/terms")} className="hover:text-white">শর্তাবলি</button>
              <button onClick={() => navigate("/privacy")} className="hover:text-white">গোপনীয়তা</button>
              <button onClick={() => navigate("/contact")} className="hover:text-white">যোগাযোগ</button>
            </div>
          </div>
          <div className="text-xs text-slate-400 space-y-2">
            <div className="font-semibold text-[#D9B66F]">ঠিকানা ও সোশ্যাল মিডিয়া</div>
            <div>{owner.address}</div>
            <div className="font-mono-tabular">{owner.phone} · {owner.email}</div>
            <div className="pt-1 flex flex-wrap gap-2">
              <a
                href="https://facebook.com/rashidtilesbd"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1877F2]/90 hover:bg-[#1877F2] text-white rounded text-[11px] font-semibold transition-colors shadow"
              >
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                <span>ফেসবুক পেজ</span>
              </a>
              <a
                href="https://www.google.com/maps/search/?api=1&query=Ambikapur+Faridpur+Rashid+Tiles"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600/90 hover:bg-red-600 text-white rounded text-[11px] font-semibold transition-colors shadow"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>গুগল ম্যাপ প্রোফাইল</span>
              </a>
            </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 md:px-6 mt-8 pt-4 border-t border-white/5 text-center text-[11px] text-slate-500">
          © 2026 Rashid Tiles & Flooring Solutions (www.rashidtiles.com). All rights reserved.
        </div>
      </footer>

      {/* HIGH-RESOLUTION CATALOG LIGHTBOX VIEWER */}
      {lightboxItem && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="surface-multilayer border border-[#D9B66F]/55 rounded-2xl max-w-5xl w-full overflow-hidden shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#070B14]/90">
              <div className="text-xs text-[#D9B66F] font-semibold">
                {lightboxItem.roomType} · {lightboxItem.tileSize}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLightboxZoomed(z => !z)}
                  className="px-3 py-1.5 rounded-lg bg-[#102B4E] hover:bg-[#173B6B] text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <ZoomIn className="w-3.5 h-3.5 text-[#D9B66F]" />
                  <span>{lightboxZoomed ? "স্বাভাবিক জুম" : "জুম ইন (HD)"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-7 bg-[#050811] overflow-auto max-h-[70vh] flex items-center justify-center">
                <img
                  src={lightboxItem.imageUrl}
                  alt={lightboxItem.titleBn}
                  onClick={() => setLightboxZoomed(z => !z)}
                  className={`transition-transform duration-300 cursor-zoom-in ${
                    lightboxZoomed ? "scale-150 object-contain" : "w-full h-full max-h-[65vh] object-contain"
                  }`}
                />
              </div>
              <div className="lg:col-span-5 p-6 flex flex-col justify-between space-y-5 bg-[#0A1324]/95">
                <div className="space-y-4">
                  <h3 className="text-xl font-bold text-white leading-snug">{lightboxItem.titleBn}</h3>
                  <div className="text-xs text-slate-400">{lightboxItem.titleEn}</div>
                  <div className="space-y-2 text-xs bg-[#091120] border border-white/10 rounded-xl p-3.5">
                    <div className="flex justify-between"><span className="text-slate-400">সাইজ:</span><span className="font-mono-tabular text-white">{lightboxItem.tileSize}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">ফিনিশ:</span><span className="text-white">{lightboxItem.finish}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">প্রস্তাবিত গ্রেড:</span><span className="text-white">{lightboxItem.materialGrade}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">আনুমানিক দর:</span><span className="font-mono-tabular font-bold text-[#D9B66F]">৳ {Number(lightboxItem.pricePerSqFt).toLocaleString()} / বর্গফুট</span></div>
                  </div>
                  <div className="bg-[#102B4E]/45 border border-[#D9B66F]/30 rounded-xl p-4 space-y-1">
                    <div className="text-xs font-bold text-[#D9B66F]">বাংলাদেশি সাইট ও ডিজাইন পরামর্শ</div>
                    <p className="text-xs text-slate-200 leading-relaxed">{lightboxItem.suggestionBn}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setCalcPreset({
                        workType: lightboxItem.category === "Washroom" ? "Bathroom Tiles Installation" : lightboxItem.category === "Staircase" ? "Staircase Flooring" : "Floor Tiles Installation",
                        materialRate: Number(lightboxItem.pricePerSqFt) || 165
                      });
                      setLightboxItem(null);
                      navigate("/services");
                    }}
                    className="flex-1 py-2.5 px-3 bg-[#102B4E] hover:bg-[#173B6B] text-white text-xs font-bold rounded-lg border border-white/15"
                  >
                    খরচ ক্যালকুলেটর
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuotationForm(prev => ({ ...prev, materials: lightboxItem.materialGrade || lightboxItem.titleBn }));
                      setLightboxItem(null);
                      navigate("/quote");
                    }}
                    className="flex-1 py-2.5 px-3 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg"
                  >
                    কোটেশন অনুরোধ
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* COST CALCULATOR CLEAN FORMATTED A4 PDF REPORT MODAL */}
      {calcPdfData && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="print-only-sheet bg-white text-slate-900 rounded-2xl max-w-4xl w-full p-6 md:p-8 shadow-2xl space-y-6">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="text-sm font-bold text-[#102B4E]">
                {lang === "bn" ? "ক্যালকুলেটর এস্টিমেট PDF প্রিভিউ" : "Cost Estimate PDF Preview"}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-[#102B4E] hover:bg-[#173B6B] text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === "bn" ? "প্রিন্ট / Save as PDF" : "Print / Save as PDF"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const html = `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>Cost Estimate - Rashid Tiles</title>
                    <style>body{font-family:'Hind Siliguri',sans-serif;padding:32px;color:#0f172a;background:#fff}h1{margin:0;font-size:20px;color:#102B4E}.sub{font-size:12px;color:#475569;margin-bottom:18px}.grid{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:18px}.box{border:1px solid #cbd5e1;padding:10px 14px;border-radius:8px;min-width:140px}table{width:100%;border-collapse:collapse;font-size:12px;margin-bottom:18px}th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left}th{background:#102B4E;color:#fff}.total{background:#fef3c7;border:1px solid #C49336;padding:12px 16px;border-radius:8px;display:flex;justify-content:space-between;font-weight:bold;font-size:16px}</style></head><body>
                    <h1>রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস</h1>
                    <div class="sub">অম্বিকাপুর, ফরিদপুর · মোবাইল: ${owner.phone} · তারিখ: ${calcPdfData.date} · Ref: ${calcPdfData.refId}</div>
                    <div class="grid"><div class="box"><small>কাজের ধরণ</small><div><strong>${calcPdfData.workLabel}</strong></div></div><div class="box"><small>ম্যাটেরিয়াল</small><div><strong>${calcPdfData.materialLabel}</strong></div></div><div class="box"><small>অপচয়সহ মোট</small><div><strong>${calcPdfData.grossArea} sq ft (+${calcPdfData.wastagePct}%)</strong></div></div></div>
                    <table><thead><tr><th>রুম / জোন</th><th>মাপ (ফুট)</th><th>সংখ্যা</th><th>মূল ক্ষেত্রফল</th><th>অপচয়সহ ক্ষেত্রফল</th></tr></thead>
                    <tbody>${calcPdfData.rooms.map((r: any) => `<tr><td>${r.name}</td><td>${r.dimText}</td><td>${r.qty}</td><td>${r.area} sq ft</td><td>${r.grossRoomArea} sq ft</td></tr>`).join("")}</tbody></table>
                    <table><thead><tr><th>খরচের খাত</th><th>পরিমাণ</th><th>মোট (৳)</th></tr></thead>
                    <tbody><tr><td>টাইলস/মার্বেল</td><td>${calcPdfData.grossArea} sq ft × ৳${calcPdfData.materialRate}</td><td>৳ ${calcPdfData.tileOrSlabCost.toLocaleString()}</td></tr>
                    ${calcPdfData.includeConsumables ? `<tr><td>সিমেন্ট (${calcPdfData.cementBags} ব্যাগ), অ্যাডহেসিভ ও গ্রাউট (${calcPdfData.adhesiveKg} কেজি)</td><td>${calcPdfData.netArea} sq ft</td><td>৳ ${calcPdfData.consumablesCost.toLocaleString()}</td></tr>` : ""}
                    <tr><td>দক্ষ মিস্ত্রি মজুরি</td><td>${calcPdfData.netArea} sq ft × ৳${calcPdfData.laborRate}</td><td>৳ ${calcPdfData.laborCost.toLocaleString()}</td></tr></tbody></table>
                    <div class="total"><span>সর্বমোট আনুমানিক প্রাক্কলন</span><span>৳ ${calcPdfData.totalEstimatedCost.toLocaleString()}</span></div>
                    </body></html>`;
                    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `rashid-estimate-${calcPdfData.refId}.html`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="px-4 py-2 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{lang === "bn" ? "ডাউনলোড (.html)" : "Download (.html)"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCalcPdfData(null)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>

            {/* Letterhead */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#C49336] pb-4">
              <div className="flex items-center gap-3">
                <img src={OFFICIAL_LOGO} alt="Logo" className="w-14 h-14 object-contain rounded-lg bg-[#140A12] p-1 border border-[#C49336]" />
                <div>
                  <h2 className="text-xl font-bold text-[#102B4E]">রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস</h2>
                  <p className="text-xs text-slate-600">অম্বিকাপুর, ফরিদপুর · মোবাইল: {owner.phone} · ডিজাইন • নির্মাণ • স্থায়িত্ব</p>
                </div>
              </div>
              <div className="text-right text-xs text-slate-600">
                <div className="font-bold text-[#102B4E]">টাইলস ও মার্বেল খরচ প্রাক্কলন রিপোর্ট</div>
                <div className="font-mono-tabular">Ref: {calcPdfData.refId} · {calcPdfData.date}</div>
              </div>
            </div>

            {/* Specification Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <div className="text-slate-500">কাজের ধরণ</div>
                <div className="font-bold text-[#102B4E] mt-0.5">{calcPdfData.workLabel}</div>
              </div>
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <div className="text-slate-500">ম্যাটেরিয়াল গ্রেড</div>
                <div className="font-bold text-[#102B4E] mt-0.5">{calcPdfData.materialLabel}</div>
              </div>
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <div className="text-slate-500">মূল ক্ষেত্রফল (Net)</div>
                <div className="font-bold font-mono-tabular text-[#102B4E] mt-0.5">{calcPdfData.netArea.toLocaleString()} sq ft</div>
              </div>
              <div className="border border-[#C49336]/50 rounded-lg p-3 bg-amber-50">
                <div className="text-slate-600">{calcPdfData.wastagePct}% অপচয়সহ মোট</div>
                <div className="font-bold font-mono-tabular text-[#102B4E] mt-0.5">{calcPdfData.grossArea.toLocaleString()} sq ft</div>
              </div>
            </div>

            {/* Room Breakdown Table */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#102B4E]">রুম ও জোন অনুযায়ী মাপ (Room Breakdown)</h3>
              <table className="w-full text-left text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-[#102B4E] text-white">
                    <th className="px-3 py-2 border border-slate-300">রুম / জোন</th>
                    <th className="px-3 py-2 border border-slate-300">মাপ (ফুট)</th>
                    <th className="px-3 py-2 border border-slate-300">সংখ্যা</th>
                    <th className="px-3 py-2 border border-slate-300 text-right">মূল ক্ষেত্রফল</th>
                    <th className="px-3 py-2 border border-slate-300 text-right">অপচয়সহ মোট</th>
                  </tr>
                </thead>
                <tbody>
                  {calcPdfData.rooms.map((r: any, idx: number) => (
                    <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}>
                      <td className="px-3 py-2 border border-slate-300 font-semibold text-slate-800">{r.name}</td>
                      <td className="px-3 py-2 border border-slate-300 font-mono-tabular">{r.dimText}</td>
                      <td className="px-3 py-2 border border-slate-300 font-mono-tabular">{r.qty}</td>
                      <td className="px-3 py-2 border border-slate-300 text-right font-mono-tabular">{r.area.toLocaleString()} sq ft</td>
                      <td className="px-3 py-2 border border-slate-300 text-right font-mono-tabular font-semibold">{r.grossRoomArea.toLocaleString()} sq ft</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cost & Quantity Breakdown */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#102B4E]">মালামাল ও ব্যয়ের বিস্তারিত হিসাব</h3>
              <table className="w-full text-left text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="px-3 py-2 border border-slate-300">খরচের খাত</th>
                    <th className="px-3 py-2 border border-slate-300">হিসাব ও আনুমানিক পরিমাণ</th>
                    <th className="px-3 py-2 border border-slate-300 text-right">মোট খরচ (৳)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-3 py-2 border border-slate-300 font-semibold">টাইলস / মার্বেল ম্যাটেরিয়াল</td>
                    <td className="px-3 py-2 border border-slate-300 font-mono-tabular">
                      {calcPdfData.grossArea.toLocaleString()} sq ft × ৳{calcPdfData.materialRate}
                      {calcPdfData.boxesNeeded > 0 ? ` (~${calcPdfData.boxesNeeded} বক্স)` : ""}
                    </td>
                    <td className="px-3 py-2 border border-slate-300 text-right font-mono-tabular font-bold">৳ {calcPdfData.tileOrSlabCost.toLocaleString()}</td>
                  </tr>
                  {calcPdfData.includeConsumables && (
                    <tr className="bg-slate-50">
                      <td className="px-3 py-2 border border-slate-300 font-semibold">সিমেন্ট, বালু, অ্যাডহেসিভ ও গ্রাউট</td>
                      <td className="px-3 py-2 border border-slate-300 font-mono-tabular">
                        ~{calcPdfData.cementBags} ব্যাগ সিমেন্ট, {calcPdfData.adhesiveKg} কেজি অ্যাডহেসিভ/গ্রাউট ({calcPdfData.netArea} sq ft)
                      </td>
                      <td className="px-3 py-2 border border-slate-300 text-right font-mono-tabular font-bold">৳ {calcPdfData.consumablesCost.toLocaleString()}</td>
                    </tr>
                  )}
                  <tr>
                    <td className="px-3 py-2 border border-slate-300 font-semibold">দক্ষ মিস্ত্রি ও ফিটিং মজুরি</td>
                    <td className="px-3 py-2 border border-slate-300 font-mono-tabular">{calcPdfData.netArea.toLocaleString()} sq ft × ৳{calcPdfData.laborRate}</td>
                    <td className="px-3 py-2 border border-slate-300 text-right font-mono-tabular font-bold">৳ {calcPdfData.laborCost.toLocaleString()}</td>
                  </tr>
                  <tr className="bg-amber-50 font-bold text-[#102B4E]">
                    <td className="px-3 py-2.5 border border-slate-300" colSpan={2}>
                      সর্বমোট আনুমানিক খরচ (গড় ~৳{calcPdfData.perSqFtAllIn.toLocaleString()} / বর্গফুট)
                    </td>
                    <td className="px-3 py-2.5 border border-slate-300 text-right font-mono-tabular text-base">
                      ৳ {calcPdfData.totalEstimatedCost.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap justify-between gap-2 text-[11px] text-slate-500">
              <span>* সাইট লেজার পরিমাপ ও ব্র্যান্ড নির্বাচনের পর চূড়ান্ত বিল নির্ধারণ করা হয়।</span>
              <span>স্বত্বাধিকারী: {owner.nameBn} ({owner.phone})</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface CalcRoom {
  id: string;
  name: string;
  lengthFt: number;
  widthFt: number;
  heightFt: number;
  qty: number;
}

const CALC_WORK_OPTIONS = [
  {
    id: "Floor Tiles Installation",
    bn: "ফ্লোর টাইলস ইনস্টলেশন",
    en: "Floor Tiles Installation",
    quoteCat: "Floor Tiles Installation",
    defaultLabor: 45,
    defaultMaterial: "porcelain-600",
    defaultMode: "floor" as const
  },
  {
    id: "Wall Tiles Installation",
    bn: "ওয়াল টাইলস ইনস্টলেশন",
    en: "Wall Tiles Installation",
    quoteCat: "Wall Tiles Installation",
    defaultLabor: 55,
    defaultMaterial: "ceramic-wall",
    defaultMode: "wall" as const
  },
  {
    id: "Bathroom Tiles Installation",
    bn: "বাথরুম ও কিচেন টাইলস",
    en: "Bathroom & Kitchen Tiles",
    quoteCat: "Bathroom Tiles Installation",
    defaultLabor: 60,
    defaultMaterial: "ceramic-wall",
    defaultMode: "wall" as const
  },
  {
    id: "Marble Installation & Polishing",
    bn: "মার্বেল ইনস্টলেশন ও পলিশিং",
    en: "Marble Installation & Polishing",
    quoteCat: "Marble Installation",
    defaultLabor: 120,
    defaultMaterial: "marble-italian",
    defaultMode: "floor" as const
  },
  {
    id: "Granite Installation",
    bn: "গ্রানাইট ইনস্টলেশন",
    en: "Granite Installation",
    quoteCat: "Granite Installation",
    defaultLabor: 140,
    defaultMaterial: "granite-black",
    defaultMode: "floor" as const
  },
  {
    id: "Staircase Flooring",
    bn: "সিঁড়ি ফ্লোরিং (মার্বেল/গ্রানাইট)",
    en: "Staircase Flooring (Marble/Granite)",
    quoteCat: "Granite Installation",
    defaultLabor: 130,
    defaultMaterial: "granite-black",
    defaultMode: "floor" as const
  }
];

const CALC_MATERIAL_OPTIONS = [
  {
    id: "ceramic-400",
    bn: "সিরামিক ফ্লোর টাইলস (১৬″×১৬″ / 400×400)",
    en: "Ceramic Floor Tiles (16\"×16\" / 400×400)",
    rate: 85,
    sqFtPerBox: 16,
    isSlab: false
  },
  {
    id: "ceramic-wall",
    bn: "গ্লসি ওয়াল টাইলস (১২″×২৪″ / 300×600)",
    en: "Glossy Wall Tiles (12\"×24\" / 300×600)",
    rate: 95,
    sqFtPerBox: 15,
    isSlab: false
  },
  {
    id: "porcelain-600",
    bn: "মিরর-পলিশ পোরসিলিন (২৪″×২৪″ / 600×600)",
    en: "Mirror-Polish Porcelain (24\"×24\" / 600×600)",
    rate: 135,
    sqFtPerBox: 15.5,
    isSlab: false
  },
  {
    id: "porcelain-800",
    bn: "লাক্সারি বড় পোরসিলিন (৩২″×৩২″ / 800×800)",
    en: "Large Format Porcelain (32\"×32\" / 800×800)",
    rate: 195,
    sqFtPerBox: 20.6,
    isSlab: false
  },
  {
    id: "marble-italian",
    bn: "ইম্পোর্টেড ইতালিয়ান মার্বেল স্ল্যাব",
    en: "Imported Italian Marble Slab",
    rate: 420,
    sqFtPerBox: 0,
    isSlab: true
  },
  {
    id: "granite-black",
    bn: "ব্ল্যাক গ্যালাক্সি / গ্রানাইট স্ল্যাব",
    en: "Black Galaxy / Granite Slab",
    rate: 380,
    sqFtPerBox: 0,
    isSlab: true
  },
  {
    id: "client-supplied",
    bn: "টাইলস/মার্বেল ক্রেতার (শুধু লেবার ও ফিটিং)",
    en: "Client Supplies Tiles/Marble (Labor Only)",
    rate: 0,
    sqFtPerBox: 15.5,
    isSlab: false
  }
];

function TileMarbleCostCalculator({
  lang,
  rates,
  preset,
  onExportPdf,
  onSendToQuote
}: {
  lang: "bn" | "en";
  rates: Array<{ category: string; unit: string; rate: number; materialIncluded?: boolean }>;
  preset?: { workType?: string; materialRate?: number } | null;
  onExportPdf: (reportData: any) => void;
  onSendToQuote: (payload: { category: string; area: number; materials: string; notes: string }) => void;
}) {
  const getRateForWork = useCallback(
    (workId: string, fallback: number) => {
      const found = rates.find(r => r.category.toLowerCase() === workId.toLowerCase() && !r.materialIncluded);
      return found ? Number(found.rate) || fallback : fallback;
    },
    [rates]
  );

  const [workType, setWorkType] = useState<string>("Floor Tiles Installation");
  const [surfaceMode, setSurfaceMode] = useState<"floor" | "wall">("floor");
  const [materialId, setMaterialId] = useState<string>("porcelain-600");
  const [materialRate, setMaterialRate] = useState<number>(135);
  const [laborRate, setLaborRate] = useState<number>(() => getRateForWork("Floor Tiles Installation", 45));
  const [wastagePct, setWastagePct] = useState<number>(8);
  const [includeConsumables, setIncludeConsumables] = useState<boolean>(true);
  const [rooms, setRooms] = useState<CalcRoom[]>([
    { id: "rm-1", name: lang === "bn" ? "ড্রয়িং ও ডাইনিং" : "Living & Dining", lengthFt: 22, widthFt: 14, heightFt: 7, qty: 1 },
    { id: "rm-2", name: lang === "bn" ? "বেডরুম" : "Bedroom", lengthFt: 14, widthFt: 12, heightFt: 7, qty: 2 }
  ]);

  useEffect(() => {
    if (preset?.workType) {
      setWorkType(preset.workType);
      const opt = CALC_WORK_OPTIONS.find(w => w.id === preset.workType);
      if (opt) {
        setLaborRate(getRateForWork(opt.id, opt.defaultLabor));
        setSurfaceMode(opt.defaultMode);
      }
    }
    if (preset?.materialRate !== undefined) {
      setMaterialRate(preset.materialRate);
    }
  }, [preset, getRateForWork]);

  useEffect(() => {
    const opt = CALC_WORK_OPTIONS.find(w => w.id === workType);
    if (opt) {
      setLaborRate(getRateForWork(opt.id, opt.defaultLabor));
    }
  }, [rates, workType, getRateForWork]);

  const handleWorkTypeChange = (nextWorkId: string) => {
    setWorkType(nextWorkId);
    const opt = CALC_WORK_OPTIONS.find(w => w.id === nextWorkId);
    if (!opt) return;
    setLaborRate(getRateForWork(opt.id, opt.defaultLabor));
    setSurfaceMode(opt.defaultMode);
    if (materialId !== "client-supplied") {
      setMaterialId(opt.defaultMaterial);
      const mat = CALC_MATERIAL_OPTIONS.find(m => m.id === opt.defaultMaterial);
      if (mat) setMaterialRate(mat.rate);
    }
  };

  const handleMaterialChange = (nextMatId: string) => {
    setMaterialId(nextMatId);
    const mat = CALC_MATERIAL_OPTIONS.find(m => m.id === nextMatId);
    if (mat) setMaterialRate(mat.rate);
  };

  const addRoom = () => {
    setRooms(prev => [
      ...prev,
      {
        id: `rm-${Date.now()}`,
        name: lang === "bn" ? `রুম ${prev.length + 1}` : `Room ${prev.length + 1}`,
        lengthFt: 12,
        widthFt: 10,
        heightFt: 7,
        qty: 1
      }
    ]);
  };

  const updateRoom = (id: string, field: keyof CalcRoom, value: string | number) => {
    setRooms(prev =>
      prev.map(r => {
        if (r.id !== id) return r;
        if (field === "name") return { ...r, name: String(value) };
        const num = Math.max(0, Number(value) || 0);
        return { ...r, [field]: num };
      })
    );
  };

  const removeRoom = (id: string) => {
    setRooms(prev => (prev.length > 1 ? prev.filter(r => r.id !== id) : prev));
  };

  const resetCalculator = () => {
    setWorkType("Floor Tiles Installation");
    setSurfaceMode("floor");
    setMaterialId("porcelain-600");
    setMaterialRate(135);
    setLaborRate(getRateForWork("Floor Tiles Installation", 45));
    setWastagePct(8);
    setIncludeConsumables(true);
    setRooms([
      { id: "rm-1", name: lang === "bn" ? "ড্রয়িং ও ডাইনিং" : "Living & Dining", lengthFt: 22, widthFt: 14, heightFt: 7, qty: 1 },
      { id: "rm-2", name: lang === "bn" ? "বেডরুম" : "Bedroom", lengthFt: 14, widthFt: 12, heightFt: 7, qty: 2 }
    ]);
  };

  const selectedWork = CALC_WORK_OPTIONS.find(w => w.id === workType) || CALC_WORK_OPTIONS[0];
  const selectedMaterial = CALC_MATERIAL_OPTIONS.find(m => m.id === materialId) || CALC_MATERIAL_OPTIONS[2];

  const roomBreakdown = rooms.map(r => {
    const qty = Math.max(1, r.qty || 1);
    const area =
      surfaceMode === "wall"
        ? 2 * (r.lengthFt + r.widthFt) * r.heightFt * qty
        : r.lengthFt * r.widthFt * qty;
    return { ...r, qty, area: Math.round(area * 10) / 10 };
  });

  const netArea = Math.round(roomBreakdown.reduce((sum, r) => sum + r.area, 0) * 10) / 10;
  const wastageArea = Math.round(netArea * (wastagePct / 100) * 10) / 10;
  const grossArea = Math.ceil(netArea + wastageArea);

  const boxesNeeded =
    !selectedMaterial.isSlab && selectedMaterial.sqFtPerBox > 0 && grossArea > 0
      ? Math.ceil(grossArea / selectedMaterial.sqFtPerBox)
      : 0;

  const isStoneWork =
    workType.includes("Marble") || workType.includes("Granite") || workType.includes("Staircase");
  const consumableRatePerSqFt = isStoneWork ? 45 : 28;

  const tileOrSlabCost = Math.round(grossArea * materialRate);
  const consumablesCost = includeConsumables ? Math.round(netArea * consumableRatePerSqFt) : 0;
  const laborCost = Math.round(netArea * laborRate);
  const totalEstimatedCost = tileOrSlabCost + consumablesCost + laborCost;
  const perSqFtAllIn = netArea > 0 ? Math.round(totalEstimatedCost / netArea) : 0;

  const cementBags = includeConsumables && netArea > 0 ? Math.max(1, Math.ceil(netArea * 0.035)) : 0;
  const adhesiveKg = includeConsumables && netArea > 0 ? Math.max(1, Math.ceil(netArea * 0.18)) : 0;

  const handleSendQuote = () => {
    const dimSummary = roomBreakdown
      .map(
        r =>
          `${r.name}: ${r.lengthFt}×${r.widthFt}${surfaceMode === "wall" ? `×H${r.heightFt}` : ""} ft (${r.qty}x = ${r.area} sq ft)`
      )
      .join("; ");
    onSendToQuote({
      category: selectedWork.quoteCat,
      area: Math.max(100, grossArea || Math.ceil(netArea)),
      materials: lang === "bn" ? selectedMaterial.bn : selectedMaterial.en,
      notes: `Calculator Estimate (${wastagePct}% wastage): ${dimSummary}. Gross: ${grossArea} sq ft, Est. Total: ৳${totalEstimatedCost.toLocaleString()}`
    });
  };

  return (
    <div
      id="cost-calculator"
      className="surface-multilayer border border-[#D9B66F]/40 rounded-2xl p-5 md:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.45)]"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5 mb-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#C49336]/15 border border-[#D9B66F]/45 flex items-center justify-center shrink-0">
            <Calculator className="w-5 h-5 text-[#D9B66F]" />
          </div>
          <div>
            <h3 className="text-xl md:text-2xl font-bold text-[#F5F0E9]">
              {lang === "bn"
                ? "টাইলস ও মার্বেল ম্যাটেরিয়াল খরচ ক্যালকুলেটর"
                : "Interactive Tile & Marble Cost Calculator"}
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              {lang === "bn"
                ? "রুমের দৈর্ঘ্য ও প্রস্থ বসিয়ে তাৎক্ষণিক বর্গফুট, টাইলস/মার্বেল পরিমাণ, মসলা এবং মিস্ত্রি মজুরি হিসাব করুন"
                : "Enter room dimensions to get instant square footage, material quantities, and labor cost estimates"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={resetCalculator}
          className="px-3 py-2 rounded-lg bg-[#091120] hover:bg-[#102B4E] border border-white/15 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1.5 self-start sm:self-auto transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#D9B66F]" />
          <span>{lang === "bn" ? "রিসেট করুন" : "Reset"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT COLUMN: ROOM DIMENSIONS & MATERIAL INPUTS */}
        <div className="lg:col-span-7 space-y-6">
          {/* Work Type & Material Grade */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="calc-work-type" className="block text-xs font-semibold text-[#D9B66F] mb-1.5">
                {lang === "bn" ? "১. কাজের ধরণ নির্বাচন করুন" : "1. Surface / Work Type"}
              </label>
              <select
                id="calc-work-type"
                value={workType}
                onChange={e => handleWorkTypeChange(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white focus:border-[#C49336] focus:outline-none"
              >
                {CALC_WORK_OPTIONS.map(opt => (
                  <option key={opt.id} value={opt.id}>
                    {lang === "bn" ? opt.bn : opt.en}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="calc-material-grade" className="block text-xs font-semibold text-[#D9B66F] mb-1.5">
                {lang === "bn" ? "২. টাইলস / মার্বেল গ্রেড" : "2. Tile / Stone Grade"}
              </label>
              <select
                id="calc-material-grade"
                value={materialId}
                onChange={e => handleMaterialChange(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white focus:border-[#C49336] focus:outline-none"
              >
                {CALC_MATERIAL_OPTIONS.map(m => (
                  <option key={m.id} value={m.id}>
                    {lang === "bn" ? m.bn : m.en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Measurement Mode & Wastage Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#091120]/75 border border-white/10 rounded-xl p-3.5">
            <div className="flex items-center gap-2">
              <Ruler className="w-4 h-4 text-[#D9B66F] shrink-0" />
              <span className="text-xs font-medium text-slate-300">
                {lang === "bn" ? "মাপার ধরণ:" : "Measure Mode:"}
              </span>
              <div className="inline-flex rounded-lg bg-[#0E1A30] p-0.5 border border-white/10">
                <button
                  type="button"
                  onClick={() => setSurfaceMode("floor")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    surfaceMode === "floor" ? "bg-[#C49336] text-[#090E1A]" : "text-slate-300 hover:text-white"
                  }`}
                >
                  {lang === "bn" ? "ফ্লোর (L × W)" : "Floor (L × W)"}
                </button>
                <button
                  type="button"
                  onClick={() => setSurfaceMode("wall")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    surfaceMode === "wall" ? "bg-[#C49336] text-[#090E1A]" : "text-slate-300 hover:text-white"
                  }`}
                >
                  {lang === "bn" ? "দেয়াল (২×(L+W)×H)" : "Walls (2×(L+W)×H)"}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-300">
                {lang === "bn" ? "কাটিং অপচয়:" : "Wastage:"}
              </span>
              <div className="inline-flex gap-1">
                {[5, 8, 10, 12].map(pct => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setWastagePct(pct)}
                    className={`px-2 py-1 text-xs font-mono-tabular rounded-md border transition-colors ${
                      wastagePct === pct
                        ? "bg-[#C49336]/25 border-[#D9B66F] text-[#D9B66F] font-bold"
                        : "bg-[#0E1A30] border-white/10 text-slate-300 hover:text-white"
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Room Dimensions List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#D9B66F]">
                {lang === "bn" ? "৩. রুম বা স্পেসের মাপ (ফুট)" : "3. Room / Zone Dimensions (Feet)"}
              </span>
              <button
                type="button"
                onClick={addRoom}
                className="px-3 py-1.5 rounded-lg bg-[#102B4E] hover:bg-[#173B6B] border border-[#D9B66F]/40 text-xs font-semibold text-[#F5F0E9] inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[#D9B66F]" />
                <span>{lang === "bn" ? "নতুন রুম যোগ করুন" : "Add Room"}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {roomBreakdown.map((room, idx) => (
                <div
                  key={room.id}
                  className="bg-[#091120]/85 border border-white/10 rounded-xl p-3.5 grid grid-cols-12 gap-2.5 items-end"
                >
                  <div className="col-span-12 sm:col-span-4">
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {lang === "bn" ? `রুম / জোন #${idx + 1}` : `Zone #${idx + 1}`}
                    </label>
                    <input
                      type="text"
                      value={room.name}
                      onChange={e => updateRoom(room.id, "name", e.target.value)}
                      className="w-full px-2.5 py-2 bg-[#0E182B] border border-white/15 rounded-lg text-xs text-white focus:border-[#C49336] focus:outline-none"
                    />
                  </div>

                  <div className={surfaceMode === "wall" ? "col-span-4 sm:col-span-2" : "col-span-4 sm:col-span-2"}>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {lang === "bn" ? "দৈর্ঘ্য (ফুট)" : "Length (ft)"}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={room.lengthFt}
                      onChange={e => updateRoom(room.id, "lengthFt", e.target.value)}
                      className="w-full px-2.5 py-2 bg-[#0E182B] border border-white/15 rounded-lg text-xs text-white font-mono-tabular focus:border-[#C49336] focus:outline-none"
                    />
                  </div>

                  <div className={surfaceMode === "wall" ? "col-span-4 sm:col-span-2" : "col-span-4 sm:col-span-2"}>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {lang === "bn" ? "প্রস্থ (ফুট)" : "Width (ft)"}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={room.widthFt}
                      onChange={e => updateRoom(room.id, "widthFt", e.target.value)}
                      className="w-full px-2.5 py-2 bg-[#0E182B] border border-white/15 rounded-lg text-xs text-white font-mono-tabular focus:border-[#C49336] focus:outline-none"
                    />
                  </div>

                  {surfaceMode === "wall" && (
                    <div className="col-span-4 sm:col-span-1">
                      <label className="block text-[11px] text-slate-400 mb-1">
                        {lang === "bn" ? "উচ্চতা" : "H (ft)"}
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={room.heightFt}
                        onChange={e => updateRoom(room.id, "heightFt", e.target.value)}
                        className="w-full px-2 py-2 bg-[#0E182B] border border-white/15 rounded-lg text-xs text-white font-mono-tabular focus:border-[#C49336] focus:outline-none"
                      />
                    </div>
                  )}

                  <div className={surfaceMode === "wall" ? "col-span-4 sm:col-span-1" : "col-span-4 sm:col-span-2"}>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {lang === "bn" ? "সংখ্যা" : "Qty"}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={room.qty}
                      onChange={e => updateRoom(room.id, "qty", Math.max(1, Number(e.target.value) || 1))}
                      className="w-full px-2.5 py-2 bg-[#0E182B] border border-white/15 rounded-lg text-xs text-white font-mono-tabular focus:border-[#C49336] focus:outline-none"
                    />
                  </div>

                  <div className="col-span-8 sm:col-span-2 flex items-center justify-between sm:justify-end gap-2 pb-1">
                    <span className="text-xs font-mono-tabular font-bold text-[#D9B66F]">
                      {room.area.toLocaleString()} sq ft
                    </span>
                    {rooms.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRoom(room.id)}
                        aria-label="Remove room"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Unit Rate Controls & Setting Consumables Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label htmlFor="calc-material-rate" className="block text-xs font-medium text-slate-300 mb-1">
                {lang === "bn" ? "টাইলস/মার্বেল দর (৳ / বর্গফুট)" : "Material Rate (৳ / Sq.Ft.)"}
              </label>
              <input
                id="calc-material-rate"
                type="number"
                min={0}
                value={materialRate}
                onChange={e => setMaterialRate(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-sm text-white font-mono-tabular focus:border-[#C49336] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="calc-labor-rate" className="block text-xs font-medium text-slate-300 mb-1">
                {lang === "bn" ? "ফিটিং/মজুরি রেট (৳ / বর্গফুট)" : "Installation Labor Rate (৳ / Sq.Ft.)"}
              </label>
              <input
                id="calc-labor-rate"
                type="number"
                min={0}
                value={laborRate}
                onChange={e => setLaborRate(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-sm text-white font-mono-tabular focus:border-[#C49336] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer bg-[#091120]/65 border border-white/10 rounded-xl p-3.5">
            <input
              type="checkbox"
              checked={includeConsumables}
              onChange={e => setIncludeConsumables(e.target.checked)}
              className="mt-0.5 rounded border-white/25 bg-[#0E182B] accent-[#C49336]"
            />
            <div className="text-xs">
              <span className="font-semibold text-white block">
                {lang === "bn"
                  ? `সিমেন্ট, সিলেট বালু, অ্যাডহেসিভ ও গ্রাউটিং খরচ অন্তর্ভুক্ত করুন (~৳${consumableRatePerSqFt}/বর্গফুট)`
                  : `Include Setting Consumables: Cement, Sand, Adhesive & Grout (~৳${consumableRatePerSqFt}/sq.ft.)`}
              </span>
              <span className="text-slate-400">
                {lang === "bn"
                  ? "মজুরি ছাড়াও ফ্লোরিং সেটিংয়ের জন্য প্রয়োজনীয় সিমেন্ট ও গ্রাউট আনুমানিক হিসাব দেখাবে"
                  : "Adds estimated grey/white cement, adhesive, and epoxy grout quantities to the breakdown"}
              </span>
            </div>
          </label>
        </div>

        {/* RIGHT COLUMN: LIVE COST & QUANTITY SUMMARY */}
        <div className="lg:col-span-5 bg-[#091120]/90 border border-[#D9B66F]/35 rounded-xl p-5 md:p-6 space-y-5 lg:sticky lg:top-24">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#D9B66F]">
              {lang === "bn" ? "তাৎক্ষণিক প্রাক্কলন রিপোর্ট" : "Instant Estimate Summary"}
            </span>
            <span className="text-xs font-mono-tabular text-slate-400">
              {rooms.length} {lang === "bn" ? "টি জোন" : rooms.length === 1 ? "Zone" : "Zones"}
            </span>
          </div>

          {/* Area & Quantity Metrics */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#0E182B] border border-white/10 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">
                {lang === "bn" ? "মূল ক্ষেত্রফল (Net)" : "Net Surface Area"}
              </div>
              <div className="text-lg font-bold text-white font-mono-tabular mt-0.5">
                {netArea.toLocaleString()} <span className="text-xs font-normal text-slate-400">sq ft</span>
              </div>
            </div>

            <div className="bg-[#0E182B] border border-[#C49336]/35 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">
                {lang === "bn" ? `${wastagePct}% অপচয়সহ মোট` : `Gross (+${wastagePct}% Wastage)`}
              </div>
              <div className="text-lg font-bold text-[#D9B66F] font-mono-tabular mt-0.5">
                {grossArea.toLocaleString()} <span className="text-xs font-normal text-slate-300">sq ft</span>
              </div>
            </div>
          </div>

          {/* Material Quantities Box */}
          <div className="bg-[#0E182B]/70 border border-white/10 rounded-lg p-3.5 space-y-2 text-xs">
            <div className="font-semibold text-[#F5F0E9] mb-1">
              {lang === "bn" ? "আনুমানিক মালামালের পরিমাণ" : "Estimated Material Quantities"}
            </div>
            {boxesNeeded > 0 ? (
              <div className="flex justify-between text-slate-300">
                <span>{lang === "bn" ? "প্রয়োজনীয় টাইলস কার্টন/বক্স" : "Tile Boxes Required"}</span>
                <span className="font-mono-tabular font-bold text-white">
                  {boxesNeeded.toLocaleString()} {lang === "bn" ? "বক্স" : "Boxes"} ({selectedMaterial.sqFtPerBox} sq ft/box)
                </span>
              </div>
            ) : (
              <div className="flex justify-between text-slate-300">
                <span>{lang === "bn" ? "স্ল্যাব / পাথর পরিমাণ" : "Stone / Slab Required"}</span>
                <span className="font-mono-tabular font-bold text-white">{grossArea.toLocaleString()} sq ft</span>
              </div>
            )}
            {includeConsumables && (
              <>
                <div className="flex justify-between text-slate-300">
                  <span>{lang === "bn" ? "সিমেন্ট (৫০ কেজি ব্যাগ আনুমানিক)" : "Cement (Est. 50kg Bags)"}</span>
                  <span className="font-mono-tabular font-semibold text-white">
                    {cementBags} {lang === "bn" ? "ব্যাগ" : "Bags"}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>{lang === "bn" ? "টাইলস অ্যাডহেসিভ ও গ্রাউট" : "Tile Adhesive & Grout"}</span>
                  <span className="font-mono-tabular font-semibold text-white">{adhesiveKg} kg</span>
                </div>
              </>
            )}
          </div>

          {/* Cost Breakdown Lines */}
          <div className="space-y-2.5 text-sm border-t border-white/10 pt-4">
            <div className="flex justify-between items-center text-slate-300">
              <span className="text-xs">
                {lang === "bn"
                  ? `টাইলস/মার্বেল খরচ (${grossArea.toLocaleString()} × ৳${materialRate})`
                  : `Tiles / Marble Material (${grossArea.toLocaleString()} × ৳${materialRate})`}
              </span>
              <span className="font-mono-tabular font-semibold text-white">
                ৳ {tileOrSlabCost.toLocaleString()}
              </span>
            </div>

            {includeConsumables && (
              <div className="flex justify-between items-center text-slate-300">
                <span className="text-xs">
                  {lang === "bn"
                    ? `সেটিং মসলা, বালু ও গ্রাউট (${netArea.toLocaleString()} × ৳${consumableRatePerSqFt})`
                    : `Cement, Sand & Grout (${netArea.toLocaleString()} × ৳${consumableRatePerSqFt})`}
                </span>
                <span className="font-mono-tabular font-semibold text-white">
                  ৳ {consumablesCost.toLocaleString()}
                </span>
              </div>
            )}

            <div className="flex justify-between items-center text-slate-300">
              <span className="text-xs">
                {lang === "bn"
                  ? `দক্ষ মিস্ত্রি ও ফিটিং মজুরি (${netArea.toLocaleString()} × ৳${laborRate})`
                  : `Installation Labor Cost (${netArea.toLocaleString()} × ৳${laborRate})`}
              </span>
              <span className="font-mono-tabular font-semibold text-white">
                ৳ {laborCost.toLocaleString()}
              </span>
            </div>

            <div className="border-t border-[#D9B66F]/30 pt-3 mt-3 flex items-baseline justify-between">
              <div>
                <div className="text-xs font-bold text-[#F5F0E9]">
                  {lang === "bn" ? "সর্বমোট আনুমানিক খরচ" : "Total Estimated Cost"}
                </div>
                <div className="text-[11px] text-slate-400 font-mono-tabular">
                  {lang === "bn" ? `গড় ~৳${perSqFtAllIn.toLocaleString()} / বর্গফুট` : `Avg. ~৳${perSqFtAllIn.toLocaleString()} / sq ft`}
                </div>
              </div>
              <div className="text-2xl md:text-3xl font-bold text-[#D9B66F] font-mono-tabular">
                ৳ {totalEstimatedCost.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() =>
                onExportPdf({
                  refId: `EST-${Date.now().toString().slice(-5)}`,
                  date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
                  workLabel: lang === "bn" ? selectedWork.bn : selectedWork.en,
                  materialLabel: lang === "bn" ? selectedMaterial.bn : selectedMaterial.en,
                  surfaceMode,
                  wastagePct,
                  netArea,
                  grossArea,
                  boxesNeeded,
                  includeConsumables,
                  cementBags,
                  adhesiveKg,
                  materialRate,
                  laborRate,
                  tileOrSlabCost,
                  consumablesCost,
                  laborCost,
                  totalEstimatedCost,
                  perSqFtAllIn,
                  rooms: roomBreakdown.map(r => ({
                    name: r.name,
                    dimText:
                      surfaceMode === "wall"
                        ? `${r.lengthFt} × ${r.widthFt} × H${r.heightFt} ft`
                        : `${r.lengthFt} × ${r.widthFt} ft`,
                    qty: r.qty,
                    area: r.area,
                    grossRoomArea: Math.ceil(r.area * (1 + wastagePct / 100))
                  }))
                })
              }
              disabled={netArea <= 0}
              className="w-full py-2.5 px-4 bg-[#102B4E] hover:bg-[#173B6B] disabled:opacity-50 text-[#F5F0E9] font-bold text-xs md:text-sm rounded-lg border border-[#D9B66F]/45 transition-colors flex items-center justify-center gap-2 shadow"
            >
              <Printer className="w-4 h-4 text-[#D9B66F]" />
              <span>{lang === "bn" ? "রুম ব্রেকডাউনসহ PDF রিপোর্ট এক্সপোর্ট করুন" : "Export Room Breakdown as PDF Report"}</span>
            </button>

            <button
              type="button"
              onClick={handleSendQuote}
              disabled={netArea <= 0}
              className="w-full py-3 px-4 bg-[#C49336] hover:bg-[#D9B66F] disabled:opacity-50 text-[#090E1A] font-bold text-sm rounded-lg transition-colors flex items-center justify-center gap-2 shadow-lg"
            >
              <span>{lang === "bn" ? "এই মাপে অফিসিয়াল কোটেশন নিন" : "Request Official Quote With This Estimate"}</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            {lang === "bn"
              ? "* এটি একটি প্রাথমিক আনুমানিক হিসাব। সাইট পরিদর্শন ও পছন্দকৃত টাইলস/মার্বেলের ব্র্যান্ড অনুযায়ী চূড়ান্ত কোটেশন নির্ধারণ করা হয়।"
              : "* Preliminary estimate based on standard Bangladesh market parameters. Final quotation is confirmed after site laser measurement."}
          </p>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// PRIVATE HIDDEN ADMIN ERP PORTAL (/rt-admin, /erp, or custom slug)
// ==========================================
function PrivateAdminPortal({
  authToken,
  setAuthToken,
  currentUser,
  setCurrentUser,
  adminDb,
  setAdminDb,
  authChecking,
  fetchAdminData,
  refreshPublic,
  navigate,
  firebaseUser,
  firebaseAuthReady
}: any) {
  const [adminTab, setAdminTab] = useState("overview");
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [staffResetPw, setStaffResetPw] = useState<Record<string, string>>({});
  const [userAdminMsg, setUserAdminMsg] = useState("");
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudSyncMsg, setCloudSyncMsg] = useState("");
  const [cloudSyncError, setCloudSyncError] = useState("");

  const [selectedEmpForId, setSelectedEmpForId] = useState<any>(null);

  const [aiPrompt, setAiPrompt] = useState("");
  const [aiChatHistory, setAiChatHistory] = useState([
    { role: "assistant", text: "আসসালামু আলাইকুম রশিদ ভাই! আমি রশিদ এআই বিজনেস অ্যাসিস্ট্যান্ট। অনুমোদিত ডেটাবেস থেকে প্রজেক্ট অগ্রগতি, খরচ বা কর্মী তথ্য জানতে প্রশ্ন করুন।" }
  ]);
  const [aiLoading, setAiLoading] = useState(false);

  // Live Workspace & Screen Context State
  const [screenContext, setScreenContext] = useState<ScreenContext>({ activeTab: "overview" });
  const [activeUiDirective, setActiveUiDirective] = useState<UiDirective | null>(null);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const [workspaceError, setWorkspaceError] = useState("");
  const [workspaceSteps, setWorkspaceSteps] = useState<ExecutionStepItem[]>([]);
  const [workspaceHistory, setWorkspaceHistory] = useState<CompactWorkspaceHistoryItem[]>([
    {
      id: "init-ws",
      role: "assistant",
      text: "আসসালামু আলাইকুম রশিদ ভাই! লাইভ ওয়ার্কস্পেস প্রস্তুত — মুখে বলুন বা লিখে নির্দেশ দিন, আমি স্ক্রিনেই কাজ করে দেখাবো।",
    },
  ]);
  const [pendingConfirmAction, setPendingConfirmAction] = useState<PendingConfirmation | null>(null);

  // Real-Time Bengali Live Voice Agent ("ইরা")
  const [voiceDockOpen, setVoiceDockOpen] = useState(false);
  const [voiceMessages, setVoiceMessages] = useState<VoiceMessageItem[]>([
    { role: "assistant", text: "আসসালামু আলাইকুম রশিদ ভাই, আমি ইরা — বলুন আজ কী কাজ বা হিসাবের রিপোর্ট করবেন?" }
  ]);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceThinking, setVoiceThinking] = useState(false);
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  // Universal Branded PDF Export Engine
  const [pdfExportData, setPdfExportData] = useState<{
    title: string;
    subtitle: string;
    generatedAt: string;
    kpis: Array<{ label: string; value: string }>;
    columns: string[];
    rows: string[][];
    summaryNote?: string;
  } | null>(null);

  const [slugInput, setSlugInput] = useState("");
  const [targetInput, setTargetInput] = useState("/q/QT-001");
  const [labelInput, setLabelInput] = useState("");
  const [copiedSlug, setCopiedSlug] = useState("");

  // Custom Admin URL & Owner Photo Editor
  const [customAdminInput, setCustomAdminInput] = useState("");
  const [ownerPhotoPreview, setOwnerPhotoPreview] = useState("");
  const [profileSaveMsg, setProfileSaveMsg] = useState("");

  // Website & Catalog CMS State
  const [cmsHeroTitleBn, setCmsHeroTitleBn] = useState("");
  const [cmsHeroTaglineBn, setCmsHeroTaglineBn] = useState("");
  const [cmsEthosHeadlineBn, setCmsEthosHeadlineBn] = useState("");
  const [cmsEthosBodyBn, setCmsEthosBodyBn] = useState("");
  const [cmsMsg, setCmsMsg] = useState("");
  const [cmsSaving, setCmsSaving] = useState(false);

  const [editingCatalogId, setEditingCatalogId] = useState<string>("");
  const [catTitleBn, setCatTitleBn] = useState("");
  const [catTitleEn, setCatTitleEn] = useState("");
  const [catCategory, setCatCategory] = useState("Washroom");
  const [catRoomType, setCatRoomType] = useState("মাস্টার বাথরুম ও ওয়াশরুম");
  const [catTileSize, setCatTileSize] = useState("600×600 mm / 300×600 mm");
  const [catFinish, setCatFinish] = useState("Anti-Skid Matte & Glossy Wall");
  const [catPricePerSqFt, setCatPricePerSqFt] = useState<number>(210);
  const [catMaterialGrade, setCatMaterialGrade] = useState("RAK / DBL / Akij Porcelain");
  const [catSuggestionBn, setCatSuggestionBn] = useState("");
  const [catImageUrl, setCatImageUrl] = useState("/src/assets/images/bd_washroom_luxury_1796919853605.jpg");
  const [catFeatured, setCatFeatured] = useState(true);
  const [catUploading, setCatUploading] = useState(false);

  const [newSlideTitleBn, setNewSlideTitleBn] = useState("");
  const [newSlideCaptionBn, setNewSlideCaptionBn] = useState("");
  const [newSlideSrc, setNewSlideSrc] = useState("");
  const [slideUploading, setSlideUploading] = useState(false);
  const [rateDrafts, setRateDrafts] = useState<Record<string, number>>({});

  // Voice Dock Image Attachment
  const [pendingVoiceImageUrl, setPendingVoiceImageUrl] = useState("");
  const [voiceImageUploading, setVoiceImageUploading] = useState(false);

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwMsg, setPwMsg] = useState("");

  // Environment Variables & Telegram/Email Integration Secrets
  const [envVarsList, setEnvVarsList] = useState<any[]>([]);
  const [envTgChatId, setEnvTgChatId] = useState("@rashid_tiles_admin");
  const [envTgBotToken, setEnvTgBotToken] = useState("");
  const [envTgBotMasked, setEnvTgBotMasked] = useState("");
  const [envNotifEmail, setEnvNotifEmail] = useState("rdiswk3@gmail.com");
  const [envAutoDaily, setEnvAutoDaily] = useState(true);
  const [envAutoAlerts, setEnvAutoAlerts] = useState(true);
  const [showTgTokenInput, setShowTgTokenInput] = useState(false);
  const [envSaving, setEnvSaving] = useState(false);
  const [envMsg, setEnvMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadIntegrationSettings = useCallback(async (token: string) => {
    if (!token) return;
    try {
      const res = await fetch("/api/settings/integration", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.settings) {
          setEnvNotifEmail(data.settings.notificationEmail || "rdiswk3@gmail.com");
          setEnvTgChatId(data.settings.telegramChatId || "@rashid_tiles_admin");
          setEnvTgBotMasked(data.settings.telegramBotTokenMasked || "");
          setEnvAutoDaily(data.settings.autoSendDailyReport ?? true);
          setEnvAutoAlerts(data.settings.autoSendPriorityAlerts ?? true);
        }
        if (Array.isArray(data.envVariables)) {
          setEnvVarsList(data.envVariables);
        }
      }
    } catch {
      // Ignore if non-Owner/Manager
    }
  }, []);

  const handleSaveIntegrationEnv = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnvSaving(true);
    setEnvMsg(null);
    try {
      const payload: any = {
        notificationEmail: envNotifEmail.trim(),
        telegramChatId: envTgChatId.trim(),
        autoSendDailyReport: envAutoDaily,
        autoSendPriorityAlerts: envAutoAlerts,
      };
      if (envTgBotToken.trim()) {
        payload.telegramBotToken = envTgBotToken.trim();
      }
      const res = await fetch("/api/settings/integration", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setEnvMsg({ type: "error", text: data.error || "সেভ করতে সমস্যা হয়েছে।" });
      } else {
        setEnvTgBotToken("");
        await loadIntegrationSettings(authToken);
        await fetchAdminData(authToken);
        setEnvMsg({
          type: "success",
          text: "ইনভারমেন্ট ভেরিয়েবল ও টেলিগ্রাম/ইমেইল সিক্রেট সফলভাবে সংরক্ষিত হয়েছে!",
        });
      }
    } catch {
      setEnvMsg({ type: "error", text: "নেটওয়ার্ক ত্রুটি, আবার চেষ্টা করুন।" });
    } finally {
      setEnvSaving(false);
    }
  };

  useEffect(() => {
    if (adminDb) {
      setCustomAdminInput(adminDb.customAdminSlug || "rt-admin");
      setOwnerPhotoPreview(adminDb.ownerProfile?.photoUrl || DEFAULT_OWNER_PHOTO);
      if (adminDb.integrationSummary) {
        setEnvNotifEmail(adminDb.integrationSummary.notificationEmail || "rdiswk3@gmail.com");
        setEnvTgChatId(adminDb.integrationSummary.telegramChatId || "@rashid_tiles_admin");
        setEnvTgBotMasked(adminDb.integrationSummary.telegramBotTokenMasked || "");
        setEnvAutoDaily(adminDb.integrationSummary.autoSendDailyReport ?? true);
        setEnvAutoAlerts(adminDb.integrationSummary.autoSendPriorityAlerts ?? true);
      }
      if (adminDb.siteContent) {
        setCmsHeroTitleBn(adminDb.siteContent.heroTitleBn || "রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস");
        setCmsHeroTaglineBn(adminDb.siteContent.heroTaglineBn || "ডিজাইন • নির্মাণ • স্থায়িত্ব");
        setCmsEthosHeadlineBn(adminDb.siteContent.ethosHeadlineBn || "");
        setCmsEthosBodyBn(adminDb.siteContent.ethosBodyBn || "");
      }
      if (Array.isArray(adminDb.rates)) {
        const drafts: Record<string, number> = {};
        adminDb.rates.forEach((r: any) => {
          drafts[r.category] = Number(r.rate) || 0;
        });
        setRateDrafts(drafts);
      }
    }
  }, [adminDb]);

  useEffect(() => {
    if (authToken && (adminTab === "urls" || adminTab === "overview")) {
      void loadIntegrationSettings(authToken);
    }
  }, [authToken, adminTab, loadIntegrationSettings]);

  useEffect(() => {
    setScreenContext((prev) => (prev.activeTab === adminTab ? prev : { ...prev, activeTab: adminTab }));
  }, [adminTab]);

  const updateScreenContext = useCallback((patch: Partial<ScreenContext>) => {
    setScreenContext((prev) => {
      const next = { ...prev, ...patch };
      if (
        next.activeTab === prev.activeTab &&
        next.selectedProjectId === prev.selectedProjectId &&
        next.selectedFloorNum === prev.selectedFloorNum &&
        next.searchQuery === prev.searchQuery
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  // Authenticated Real-Time WebSocket Synchronization (/api/erp-sync) with auto-reconnect
  useEffect(() => {
    if (!authToken || !currentUser) return;
    let cancelled = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectAttempt = 0;

    const connectSync = () => {
      if (cancelled) return;
      const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
      ws = new WebSocket(`${wsProto}//${window.location.host}/api/erp-sync?token=${encodeURIComponent(authToken)}`);

      ws.onopen = () => {
        if (reconnectAttempt > 0 && !cancelled) {
          void fetchAdminData(authToken);
          refreshPublic();
        }
        reconnectAttempt = 0;
      };

      ws.onmessage = (ev) => {
        if (cancelled) return;
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === "db:updated") {
            void fetchAdminData(authToken);
            refreshPublic();
          }
        } catch {
          // ignore malformed sync event
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        reconnectAttempt += 1;
        const delayMs = Math.min(8000, 1000 * Math.pow(1.6, Math.min(reconnectAttempt, 5)));
        reconnectTimer = setTimeout(connectSync, delayMs);
      };
    };

    connectSync();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      try {
        ws?.close();
      } catch {
        // ignore
      }
    };
  }, [authToken, currentUser, fetchAdminData, refreshPublic]);

  useEffect(() => {
    return () => {
      try {
        activeAudioRef.current?.pause?.();
        window.speechSynthesis?.cancel?.();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  const openPdfExport = useCallback(
    (
      section: string,
      customTitle?: string,
      customNote?: string,
      extra?: {
        kpis?: Array<{ label: string; value: string }>;
        columns?: string[];
        rows?: string[][];
      }
    ) => {
      if (!adminDb) return;
      const nowStr = new Date().toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
      const sec =
        section === "voice" || section === "ai" || section === "urls" || section === "owner" || section === "secret_vault"
          ? "overview"
          : section;

      if (sec === "custom") {
        const hasCustomTable =
          Array.isArray(extra?.columns) &&
          extra!.columns.length > 0 &&
          Array.isArray(extra?.rows) &&
          extra!.rows.length > 0;
        const projects = adminDb.projects || [];
        const totalIn = (adminDb.transactions || [])
          .filter((t: any) => t.type === "Income")
          .reduce((a: number, t: any) => a + Number(t.amount || 0), 0);
        const totalOut = (adminDb.transactions || [])
          .filter((t: any) => t.type === "Expense")
          .reduce((a: number, t: any) => a + Number(t.amount || 0), 0);
        setPdfExportData({
          title: customTitle || "রশিদ টাইলস — কাস্টম কাজের হিসাব ও রিপোর্ট",
          subtitle: "ইরা লাইভ ভয়েস এজেন্ট কর্তৃক রিয়েল-টাইম প্রস্তুতকৃত লেটারহেড",
          generatedAt: nowStr,
          kpis:
            Array.isArray(extra?.kpis) && extra!.kpis.length > 0
              ? extra!.kpis.map((k) => ({ label: String(k.label || ""), value: String(k.value || "") }))
              : [
                  { label: "সক্রিয় প্রজেক্ট", value: `${projects.length}টি` },
                  { label: "মোট আয়", value: `৳ ${totalIn.toLocaleString()}` },
                  { label: "মোট ব্যয়", value: `৳ ${totalOut.toLocaleString()}` },
                  { label: "নিট ব্যালেন্স", value: `৳ ${(totalIn - totalOut).toLocaleString()}` },
                ],
          columns: hasCustomTable ? extra!.columns!.map(String) : ["বিবরণ", "তথ্য / মান"],
          rows: hasCustomTable
            ? extra!.rows!.map((r) => (Array.isArray(r) ? r.map(String) : [String(r)]))
            : [
                ["রিপোর্ট শিরোনাম", customTitle || "কাস্টম কাজের হিসাব"],
                ["বিস্তারিত বিবরণ", customNote || "লাইভ ভয়েস নির্দেশনা অনুযায়ী প্রস্তুতকৃত সারাংশ।"],
                ["সক্রিয় প্রজেক্ট সংখ্যা", `${projects.length}টি`],
                ["মোট কর্মী", `${(adminDb.employees || []).length} জন`],
                ["নিট ক্যাশ ব্যালেন্স", `৳ ${(totalIn - totalOut).toLocaleString()}`],
              ],
          summaryNote: customNote || "লাইভ এজেন্ট ইরা কর্তৃক প্রস্তুতকৃত অফিসিয়াল কাস্টম রিপোর্ট।",
        });
        return;
      }

      if (sec === "invoices") {
        const invs = adminDb.invoices || [];
        const totalBilled = invs.reduce((a: number, inv: any) => a + Number(inv.amount || 0), 0);
        const totalPaid = invs.reduce((a: number, inv: any) => a + Number(inv.paidAmount || 0), 0);
        const totalDue = Math.max(0, totalBilled - totalPaid);
        setPdfExportData({
          title: customTitle || "ইনভয়েস ও বকেয়া বিল বিবরণী (Invoices & Dues)",
          subtitle: "ক্লায়েন্ট বিলিং, পরিশোধিত অর্থ ও মোট বকেয়া হিসাব",
          generatedAt: nowStr,
          kpis: [
            { label: "মোট ইনভয়েস", value: `${invs.length}টি` },
            { label: "মোট বিল", value: `৳ ${totalBilled.toLocaleString()}` },
            { label: "পরিশোধিত", value: `৳ ${totalPaid.toLocaleString()}` },
            { label: "মোট বকেয়া", value: `৳ ${totalDue.toLocaleString()}` },
          ],
          columns: ["আইডি ও তারিখ", "ক্লায়েন্ট ও প্রজেক্ট", "শিরোনাম", "মোট বিল", "পরিশোধিত", "বকেয়া ও স্ট্যাটাস"],
          rows: invs.map((inv: any) => {
            const due = Math.max(0, Number(inv.amount || 0) - Number(inv.paidAmount || 0));
            return [
              `${inv.id} (${inv.date || "-"})`,
              `${inv.clientName || "-"} (${inv.projectId || "-"})`,
              inv.title || "-",
              `৳ ${Number(inv.amount || 0).toLocaleString()}`,
              `৳ ${Number(inv.paidAmount || 0).toLocaleString()}`,
              `৳ ${due.toLocaleString()} · ${inv.status || "-"}`,
            ];
          }),
          summaryNote: customNote,
        });
        return;
      }

      if (sec === "payroll") {
        const prs = adminDb.payroll || [];
        const totalNet = prs.reduce((a: number, p: any) => a + Number(p.netSalary || 0), 0);
        const pendingCnt = prs.filter((p: any) => p.status !== "Paid").length;
        setPdfExportData({
          title: customTitle || "মাসিক বেতন ও পে-রোল বিবরণী (Staff Payroll)",
          subtitle: "কর্মী ও মিস্ত্রিদের মূল বেতন, বোনাস, কর্তন ও নিট প্রদেয়",
          generatedAt: nowStr,
          kpis: [
            { label: "পে-রোল এন্ট্রি", value: `${prs.length}টি` },
            { label: "মোট নিট বেতন", value: `৳ ${totalNet.toLocaleString()}` },
            { label: "বকেয়া/অপরিশোধিত", value: `${pendingCnt}টি` },
          ],
          columns: ["আইডি ও মাস", "কর্মী", "মূল বেতন", "বোনাস", "কর্তন", "নিট বেতন ও স্ট্যাটাস"],
          rows: prs.map((p: any) => [
            `${p.id} (${p.month || "-"})`,
            `${p.employeeName || "-"} (${p.employeeId || "-"})`,
            `৳ ${Number(p.baseSalary || 0).toLocaleString()}`,
            `৳ ${Number(p.bonus || 0).toLocaleString()}`,
            `৳ ${Number(p.deductions || 0).toLocaleString()}`,
            `৳ ${Number(p.netSalary || 0).toLocaleString()} · ${p.status || "-"}`,
          ]),
          summaryNote: customNote,
        });
        return;
      }

      if (sec === "mp_technicians" || sec === "technicians") {
        const techs = adminDb.technicians || [];
        const verified = techs.filter((t: any) => t.verificationStatus === "Verified").length;
        setPdfExportData({
          title: customTitle || "মার্কেটপ্লেস ভেরিফায়েড টেকনিশিয়ান ডিরেক্টরি",
          subtitle: "নিবন্ধিত ও যাচাইকৃত টাইলস মিস্ত্রিদের তালিকা ও মেম্বারশিপ তথ্য",
          generatedAt: nowStr,
          kpis: [
            { label: "মোট টেকনিশিয়ান", value: `${techs.length} জন` },
            { label: "ভেরিফায়েড", value: `${verified} জন` },
          ],
          columns: ["আইডি ও মেম্বারশিপ", "নাম ও মোবাইল", "জেলা ও উপজেলা", "অভিজ্ঞতা ও রেট", "সম্পন্ন কাজ ও রেটিং", "অবস্থা"],
          rows: techs.map((t: any) => [
            `${t.id} / ${t.membershipId || "-"}`,
            `${t.fullNameBn || t.fullName || "-"} (${t.phone || "-"})`,
            `${t.district || "-"}, ${t.upazila || "-"}`,
            `${t.experienceYears || 0} বছর · ৳${t.ratePerSqFt || 0}/sqft`,
            `${t.completedJobsCount || 0}টি · ⭐${t.ratingAverage || 0}`,
            `${t.verificationStatus || "-"} (${t.cardStatus || "-"})`,
          ]),
          summaryNote: customNote,
        });
        return;
      }

      if (sec === "mp_bookings" || sec === "marketplace" || sec === "commissions") {
        const bks = adminDb.marketplaceBookings || [];
        const comms = adminDb.commissions || [];
        const totalQuote = bks.reduce((a: number, b: any) => a + Number(b.quotationTotalTk || 0), 0);
        const totalComm = comms.reduce((a: number, c: any) => a + Number(c.companyCommissionTk || 0), 0);
        setPdfExportData({
          title: customTitle || "মার্কেটপ্লেস বুকিং ও কমিশন রিপোর্ট",
          subtitle: "গ্রাহক বুকিং, টেকনিশিয়ান অ্যাসাইনমেন্ট ও কোম্পানি কমিশন হিসাব",
          generatedAt: nowStr,
          kpis: [
            { label: "মোট বুকিং", value: `${bks.length}টি` },
            { label: "মোট কোটেশন মূল্য", value: `৳ ${totalQuote.toLocaleString()}` },
            { label: "কোম্পানি কমিশন", value: `৳ ${totalComm.toLocaleString()}` },
          ],
          columns: ["বুকিং আইডি ও তারিখ", "গ্রাহক ও জেলা", "ক্যাটাগরি ও মাপ", "টেকনিশিয়ান", "কোটেশন মূল্য", "স্ট্যাটাস"],
          rows: bks.map((b: any) => [
            `${b.id} (${b.createdAt ? String(b.createdAt).slice(0, 10) : "-"})`,
            `${b.customerName || "-"} (${b.customerPhone || "-"}) · ${b.district || "-"}`,
            `${b.category || "-"} (${Number(b.estimatedAreaSqFt || 0).toLocaleString()} sq ft)`,
            b.assignedTechnicianName || "অনির্ধারিত",
            `৳ ${Number(b.quotationTotalTk || 0).toLocaleString()}`,
            b.status || "-",
          ]),
          summaryNote: customNote,
        });
        return;
      }

      if (sec === "mp_referrals" || sec === "referrals") {
        const refs = adminDb.referrals || [];
        const totalReward = refs.reduce((a: number, r: any) => a + Number(r.rewardAmountTk || 0), 0);
        setPdfExportData({
          title: customTitle || "গ্রাহক রেফারেল ও রিওয়ার্ড রিপোর্ট",
          subtitle: "রেফারেল কোড, রেফারকৃত গ্রাহক ও প্রাপ্য বোনাস বিবরণী",
          generatedAt: nowStr,
          kpis: [
            { label: "মোট রেফারেল", value: `${refs.length}টি` },
            { label: "মোট রিওয়ার্ড", value: `৳ ${totalReward.toLocaleString()}` },
          ],
          columns: ["রেফারেল কোড", "রেফারকারী", "নতুন গ্রাহক", "বুকিং ও কাজ মূল্য", "রিওয়ার্ড পরিমাণ", "স্ট্যাটাস"],
          rows: refs.map((r: any) => [
            `${r.referralCode || r.id}`,
            r.referrerName || "-",
            r.referredCustomerName || "-",
            `${r.bookingId || "-"} · ৳ ${Number(r.qualifyingJobValueTk || 0).toLocaleString()}`,
            `৳ ${Number(r.rewardAmountTk || 0).toLocaleString()} (${r.rewardType || "-"})`,
            r.status || "-",
          ]),
          summaryNote: customNote,
        });
        return;
      }

      if (sec === "priority_alerts") {
        const todayStr = new Date().toISOString().split("T")[0];
        const lowMats = (adminDb.materials || []).filter((m: any) => Number(m.stockQty) <= Number(m.minStockThreshold));
        const overdue = (adminDb.tasks || []).filter((t: any) => t.status !== "Done" && t.dueDate && t.dueDate < todayStr);
        setPdfExportData({
          title: customTitle || "জরুরি অগ্রাধিকার সতর্কতা রিপোর্ট (Priority Alerts)",
          subtitle: "কম মজুদ মালামাল ও মেয়াদোত্তীর্ণ সাইট টাস্ক পর্যবেক্ষণ",
          generatedAt: nowStr,
          kpis: [
            { label: "কম স্টক মালামাল", value: `${lowMats.length}টি` },
            { label: "সময় অতিক্রান্ত টাস্ক", value: `${overdue.length}টি` }
          ],
          columns: ["ধরণ / বিষয়", "আইডি ও বিবরণ", "বর্তমান অবস্থা", "প্রয়োজনীয় সীমা / ডেডলাইন", "স্ট্যাটাস / পরামর্শ"],
          rows: [
            ...lowMats.map((m: any) => [
              "স্টক সংকট",
              `${m.id} · ${m.name}`,
              `${m.stockQty} ${m.unit}`,
              `ন্যূনতম: ${m.minStockThreshold} ${m.unit}`,
              "অবিলম্বে নতুন পারচেজ অর্ডার জারি করুন"
            ]),
            ...overdue.map((t: any) => [
              "সময় অতিক্রান্ত টাস্ক",
              `${t.id} · ${t.title} (${t.projectId} F${t.floorNum})`,
              `দায়িত্বে: ${t.assignedToName}`,
              `নির্ধারিত: ${t.dueDate}`,
              "জরুরি ভিত্তিতে সাইট পরিদর্শন ও সমাপ্ত করুন"
            ])
          ],
          summaryNote: customNote || "অগ্রাধিকার ভিত্তিক সাইট সতর্কবার্তা — অবিলম্বে পদক্ষেপ গ্রহণ আবশ্যক।"
        });
        return;
      }

      if (sec === "catalog_cms" || sec === "catalog") {
        const items = adminDb.catalog || [];
        setPdfExportData({
          title: customTitle || "রশিদ টাইলস — বাংলাদেশি ডিজাইন ক্যাটালগ ও রেট কার্ড",
          subtitle: "রুম-ভিত্তিক টাইলস, মার্বেল, গ্রানাইট সুপারিশ ও আনুমানিক দর",
          generatedAt: nowStr,
          kpis: [
            { label: "মোট ডিজাইন", value: `${items.length}টি` },
            { label: "সার্ভিস রেট", value: `${(adminDb.rates || []).length}টি` }
          ],
          columns: ["আইডি ও শিরোনাম", "ক্যাটাগরি ও রুম", "সাইজ ও ফিনিশ", "গ্রেড", "দর (৳/বর্গফুট)", "বাংলাদেশ সাইট সাজেশন"],
          rows: items.map((c: any) => [
            `${c.id} · ${c.titleBn}`,
            `${c.category} (${c.roomType})`,
            `${c.tileSize} · ${c.finish}`,
            c.materialGrade || "-",
            `৳ ${Number(c.pricePerSqFt).toLocaleString()}`,
            c.suggestionBn || "-"
          ]),
          summaryNote: customNote
        });
        return;
      }

      if (sec === "reports") {
        setPdfExportData({
          title: customTitle || "দৈনিক সাইট ওয়ার্ক রিপোর্টসমূহ (Daily Work Reports)",
          subtitle: "সাইট সুপারভাইজার ও প্রজেক্ট অগ্রগতি বিবরণী",
          generatedAt: nowStr,
          kpis: [
            { label: "মোট রিপোর্ট", value: `${adminDb.dailyReports.length}টি` },
            { label: "মোট সম্পন্ন কাজ", value: `${adminDb.dailyReports.reduce((a: number, r: any) => a + (Number(r.completedSqFt) || 0), 0).toLocaleString()} sq ft` },
            { label: "সাইট খরচ", value: `৳ ${adminDb.dailyReports.reduce((a: number, r: any) => a + (Number(r.expenses) || 0), 0).toLocaleString()}` }
          ],
          columns: ["আইডি ও তারিখ", "প্রজেক্ট ও ফ্লোর", "সম্পন্ন কাজ", "জনবল", "সাইট নোট", "স্ট্যাটাস"],
          rows: adminDb.dailyReports.map((r: any) => [
            `${r.id} (${r.date})`,
            `${r.projectId} · Floor ${r.floorNum}`,
            `${r.completedSqFt} sq ft`,
            `${r.workersCount} জন`,
            r.progressNotes || "-",
            r.status || "Approved"
          ]),
          summaryNote: customNote
        });
        return;
      }

      if (sec === "quotations") {
        setPdfExportData({
          title: customTitle || "কোটেশন ও রেট তালিকা (Quotations & Rate Card)",
          subtitle: "গ্রাহক প্রাক্কলন ও অনুমোদিত দরপত্র",
          generatedAt: nowStr,
          kpis: [
            { label: "মোট কোটেশন", value: `${adminDb.quotations.length}টি` },
            { label: "মোট প্রাক্কলিত মূল্য", value: `৳ ${adminDb.quotations.reduce((a: number, q: any) => a + (Number(q.totalAmount) || 0), 0).toLocaleString()}` }
          ],
          columns: ["কোটেশন আইডি", "গ্রাহক ও ভবন", "কাজের ধরণ", "ক্ষেত্রফল", "মোট মূল্য", "অবস্থা"],
          rows: adminDb.quotations.map((q: any) => [
            `${q.id} (${q.date || ""})`,
            `${q.customerName} — ${q.buildingName}`,
            q.category,
            `${Number(q.area).toLocaleString()} sq ft`,
            `৳ ${Number(q.totalAmount).toLocaleString()}`,
            q.status
          ]),
          summaryNote: customNote
        });
        return;
      }

      if (sec === "accounts") {
        const totalIn = (adminDb.transactions || []).filter((t: any) => t.type === "Income").reduce((a: number, t: any) => a + Number(t.amount || 0), 0);
        const totalOut = (adminDb.transactions || []).filter((t: any) => t.type === "Expense").reduce((a: number, t: any) => a + Number(t.amount || 0), 0);
        setPdfExportData({
          title: customTitle || "আর্থিক লেনদেন ও প্রজেক্ট লেজার (Accounts Ledger)",
          subtitle: "আয়, ব্যয় ও ক্যাশ-ফ্লো স্টেটমেন্ট",
          generatedAt: nowStr,
          kpis: [
            { label: "মোট আয় (Income)", value: `৳ ${totalIn.toLocaleString()}` },
            { label: "মোট ব্যয় (Expense)", value: `৳ ${totalOut.toLocaleString()}` },
            { label: "নিট ব্যালেন্স", value: `৳ ${(totalIn - totalOut).toLocaleString()}` }
          ],
          columns: ["আইডি ও তারিখ", "প্রজেক্ট", "ধরণ", "বিবরণ", "মাধ্যম", "পরিমাণ"],
          rows: (adminDb.transactions || []).map((t: any) => [
            `${t.id} (${t.date})`,
            t.projectId,
            t.type,
            `${t.category}: ${t.description}`,
            t.method,
            `${t.type === "Income" ? "+" : "-"} ৳ ${Number(t.amount).toLocaleString()}`
          ]),
          summaryNote: customNote
        });
        return;
      }

      if (sec === "employees") {
        setPdfExportData({
          title: customTitle || "কর্মী তালিকা ও বেতন কাঠামো (Staff Directory)",
          subtitle: "দক্ষ মিস্ত্রি, সুপারভাইজার ও হেল্পার তালিকা",
          generatedAt: nowStr,
          kpis: [
            { label: "মোট কর্মী", value: `${adminDb.employees.length} জন` }
          ],
          columns: ["আইডি", "নাম", "মোবাইল", "পদবি", "প্রজেক্ট", "বেতন"],
          rows: adminDb.employees.map((e: any) => [
            e.id,
            e.name,
            e.phone,
            e.designation,
            e.assignedProject,
            `৳ ${Number(e.salaryAmount).toLocaleString()} (${e.salaryType})`
          ]),
          summaryNote: customNote
        });
        return;
      }

      if (sec === "attendance") {
        setPdfExportData({
          title: customTitle || "দৈনিক হাজিরা ও পে-রোল রিপোর্ট (Attendance & Payroll)",
          subtitle: "কর্মী উপস্থিতি ও মাসিক বেতন বিবরণী",
          generatedAt: nowStr,
          kpis: [
            { label: "হাজিরা এন্ট্রি", value: `${adminDb.attendance.length}টি` },
            { label: "পে-রোল রেকর্ড", value: `${adminDb.payroll.length}টি` }
          ],
          columns: ["তারিখ", "কর্মী", "প্রজেক্ট", "উপস্থিতি", "সুপারভাইজার"],
          rows: adminDb.attendance.map((a: any) => [
            a.date,
            `${a.employeeName} (${a.employeeId})`,
            a.projectId,
            a.status,
            a.supervisor
          ]),
          summaryNote: customNote
        });
        return;
      }

      if (sec === "inventory") {
        const mats = adminDb.materials || [];
        const totalVal = mats.reduce((a: number, m: any) => a + Number(m.stockQty || 0) * Number(m.unitCost || 0), 0);
        setPdfExportData({
          title: customTitle || "মালামাল ও ইনভেন্টরি স্টক রিপোর্ট (Inventory)",
          subtitle: "গুদাম মজুদ, সতর্কতা সীমা ও স্টক মূল্যায়ন",
          generatedAt: nowStr,
          kpis: [
            { label: "মোট উপাদান", value: `${mats.length}টি` },
            { label: "স্টক মূল্য", value: `৳ ${totalVal.toLocaleString()}` }
          ],
          columns: ["আইডি ও নাম", "ক্যাটাগরি", "বর্তমান স্টক", "সতর্কতা সীমা", "একক দর", "অবস্থান"],
          rows: mats.map((m: any) => [
            `${m.id} · ${m.name}`,
            m.category,
            `${m.stockQty} ${m.unit}`,
            `${m.minStockThreshold} ${m.unit}`,
            `৳ ${Number(m.unitCost).toLocaleString()}`,
            m.warehouseLocation || "-"
          ]),
          summaryNote: customNote
        });
        return;
      }

      if (sec === "procurement") {
        const pos = adminDb.purchaseOrders || [];
        setPdfExportData({
          title: customTitle || "ক্রয় আদেশ ও সাপ্লায়ার রিপোর্ট (Purchase Orders)",
          subtitle: "সাপ্লায়ার অর্ডার ও ডেলিভারি বিবরণী",
          generatedAt: nowStr,
          kpis: [
            { label: "মোট PO", value: `${pos.length}টি` },
            { label: "মোট ক্রয় মূল্য", value: `৳ ${pos.reduce((a: number, p: any) => a + Number(p.totalAmount || 0), 0).toLocaleString()}` }
          ],
          columns: ["PO আইডি ও তারিখ", "সাপ্লায়ার", "উপাদান", "পরিমাণ", "মোট মূল্য", "অবস্থা"],
          rows: pos.map((p: any) => [
            `${p.id} (${p.date})`,
            p.supplierName,
            p.materialName,
            `${p.qty}`,
            `৳ ${Number(p.totalAmount).toLocaleString()}`,
            p.status
          ]),
          summaryNote: customNote
        });
        return;
      }

      if (sec === "quality") {
        const ins = adminDb.inspections || [];
        setPdfExportData({
          title: customTitle || "সাইট কোয়ালিটি পরিদর্শন রিপোর্ট (Quality Control)",
          subtitle: "ফ্লোর লেভেল, গ্রাউটিং ও কোয়ালিটি স্কোর",
          generatedAt: nowStr,
          kpis: [{ label: "মোট পরিদর্শন", value: `${ins.length}টি` }],
          columns: ["আইডি ও তারিখ", "প্রজেক্ট ও ফ্লোর", "ক্যাটাগরি", "স্কোর", "অবস্থা", "পরিদর্শক"],
          rows: ins.map((i: any) => [
            `${i.id} (${i.date})`,
            `${i.projectId} · Floor ${i.floorNum}`,
            i.category,
            `${i.scorePercent}%`,
            i.status,
            i.inspector
          ]),
          summaryNote: customNote
        });
        return;
      }

      if (sec === "tasks") {
        const tasks = adminDb.tasks || [];
        setPdfExportData({
          title: customTitle || "টাস্ক ও ওয়ার্কফ্লো শিডিউল রিপোর্ট",
          subtitle: "চলমান ও সম্পন্ন সাইট টাস্কসমূহ",
          generatedAt: nowStr,
          kpis: [{ label: "মোট টাস্ক", value: `${tasks.length}টি` }],
          columns: ["আইডি ও শিরোনাম", "প্রজেক্ট", "দায়িত্বপ্রাপ্ত", "অগ্রাধিকার", "তারিখ", "অবস্থা"],
          rows: tasks.map((t: any) => [
            `${t.id} · ${t.title}`,
            `${t.projectId} F${t.floorNum}`,
            t.assignedToName,
            t.priority,
            t.dueDate,
            t.status
          ]),
          summaryNote: customNote
        });
        return;
      }

      if (sec === "clients") {
        const custs = adminDb.customers || [];
        setPdfExportData({
          title: customTitle || "ক্লায়েন্ট CRM ডিরেক্টরি",
          subtitle: "গ্রাহক ও ভবনের বিবরণী",
          generatedAt: nowStr,
          kpis: [{ label: "মোট ক্লায়েন্ট", value: `${custs.length} জন` }],
          columns: ["আইডি", "নাম", "মোবাইল", "ভবন", "লোকেশন", "নিবন্ধন"],
          rows: custs.map((c: any) => [c.id, c.name, c.phone, c.buildingName || "-", c.location, c.registeredDate]),
          summaryNote: customNote
        });
        return;
      }

      if (sec === "documents") {
        const docs = (adminDb.documents || []).filter((d: any) => !d.archived);
        setPdfExportData({
          title: customTitle || "ডকুমেন্ট ভল্ট ইনডেক্স",
          subtitle: "প্রজেক্ট ও স্টাফ ডকুমেন্ট তালিকা",
          generatedAt: nowStr,
          kpis: [{ label: "সক্রিয় ডকুমেন্ট", value: `${docs.length}টি` }],
          columns: ["আইডি", "ফোল্ডার", "শিরোনাম", "এনটিটি", "সাইজ", "তারিখ"],
          rows: docs.map((d: any) => [d.id, d.folderType || "Project", d.title, d.entityId || d.projectId, d.size, d.uploadDate]),
          summaryNote: customNote
        });
        return;
      }

      // Default: overview / projects / custom
      setPdfExportData({
        title: customTitle || "রশিদ টাইলস — প্রজেক্ট ও অপারেশনস সামারি রিপোর্ট",
        subtitle: "বহুতল ভবন ফ্লোরিং প্রজেক্ট ও কাজের অগ্রগতি",
        generatedAt: nowStr,
        kpis: [
          { label: "সক্রিয় প্রজেক্ট", value: `${adminDb.projects.length}টি` },
          { label: "মোট কর্মী", value: `${adminDb.employees.length} জন` },
          { label: "মোট কোটেশন", value: `${adminDb.quotations.length}টি` },
          { label: "দৈনিক রিপোর্ট", value: `${adminDb.dailyReports.length}টি` }
        ],
        columns: ["প্রজেক্ট আইডি ও নাম", "ক্লায়েন্ট", "ঠিকানা", "চুক্তি ক্ষেত্রফল", "চুক্তিমূল্য", "অবস্থা"],
        rows: adminDb.projects.map((p: any) => [
          `${p.id} · ${p.name}`,
          p.clientName,
          p.address,
          `${Number(p.contractedArea).toLocaleString()} sq ft`,
          `৳ ${Number(p.contractAmount).toLocaleString()}`,
          p.status
        ]),
        summaryNote: customNote
      });
    },
    [adminDb]
  );

  const downloadPdfReportHtml = () => {
    if (!pdfExportData) return;
    const esc = (val: unknown) =>
      String(val ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    const html = `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>${esc(pdfExportData.title)}</title>
    <style>body{font-family:'Hind Siliguri',sans-serif;padding:32px;color:#0f172a;background:#fff}h1{margin:0 0 4px;font-size:20px}.sub{color:#475569;font-size:13px;margin-bottom:20px}.kpis{display:flex;gap:12px;margin-bottom:20px;flex-wrap:wrap}.kpi{border:1px solid #cbd5e1;padding:10px 14px;border-radius:8px;min-width:140px}.kpi small{display:block;color:#64748b;font-size:11px}.kpi strong{font-size:16px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left}th{background:#102B4E;color:#fff}.note{margin-top:18px;padding:12px;background:#f8fafc;border-left:3px solid #C49336;font-size:12px}</style>
    </head><body>
    <h1>রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস</h1>
    <div class="sub">${esc(pdfExportData.title)} · ${esc(pdfExportData.generatedAt)} · মোবাইল: +8801721942124</div>
    <div class="kpis">${pdfExportData.kpis.map(k => `<div class="kpi"><small>${esc(k.label)}</small><strong>${esc(k.value)}</strong></div>`).join("")}</div>
    <table><thead><tr>${pdfExportData.columns.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead>
    <tbody>${pdfExportData.rows.map(r => `<tr>${r.map(cell => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>
    ${pdfExportData.summaryNote ? `<div class="note"><strong>নোট:</strong> ${esc(pdfExportData.summaryNote)}</div>` : ""}
    </body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rashid-tiles-report-${Date.now()}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPdfReportPng = async () => {
    const sheetEl = document.getElementById("letterhead-sheet-container");
    if (!sheetEl) return;
    try {
      const canvas = await html2canvas(sheetEl, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
      });
      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `rashid-tiles-letterhead-${Date.now()}.png`;
      a.click();
    } catch (err) {
      console.error("PNG export error:", err);
    }
  };

  const speakBengali = useCallback(
    async (text: string, onDoneCallback?: () => void) => {
      if (voiceMuted || !text.trim()) {
        onDoneCallback?.();
        return;
      }
      setVoiceSpeaking(true);
      try {
        activeAudioRef.current?.pause?.();
        window.speechSynthesis?.cancel?.();

        const ttsRes = await fetch("/api/voice-tts", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify({ text })
        });
        const ttsData = await ttsRes.json();
        if (ttsData.audioBase64) {
          const audio = new Audio(`data:${ttsData.mimeType || "audio/wav"};base64,${ttsData.audioBase64}`);
          activeAudioRef.current = audio;
          audio.onended = () => {
            setVoiceSpeaking(false);
            onDoneCallback?.();
          };
          audio.onerror = () => {
            setVoiceSpeaking(false);
            onDoneCallback?.();
          };
          await audio.play();
          return;
        }
      } catch {
        // fallback to female browser SpeechSynthesis
      }

      if ("speechSynthesis" in window) {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "bn-BD";
        utter.rate = 0.98;
        utter.pitch = 1.12;
        const voices = window.speechSynthesis.getVoices?.() || [];
        const femaleVoice =
          voices.find(v =>
            /bn/i.test(v.lang) &&
            /female|tanisha|kalpana|heera|nisha|priya|google বাংলা|bashundhara|sabina/i.test(v.name)
          ) ||
          voices.find(v => /bn/i.test(v.lang) && !/male|pradeep|hemant|biswajit/i.test(v.name)) ||
          voices.find(v => /female|woman|aoede|samantha|victoria|karen|zira|aria|jenny/i.test(v.name));
        if (femaleVoice) {
          utter.voice = femaleVoice;
        }
        utter.onend = () => {
          setVoiceSpeaking(false);
          onDoneCallback?.();
        };
        utter.onerror = () => {
          setVoiceSpeaking(false);
          onDoneCallback?.();
        };
        window.speechSynthesis.speak(utter);
      } else {
        setVoiceSpeaking(false);
        onDoneCallback?.();
      }
    },
    [authToken, voiceMuted]
  );

  const [dispatchingReport, setDispatchingReport] = useState(false);
  const [dispatchNotification, setDispatchNotification] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const dispatchReportViaTelegramAndEmail = useCallback(
    async (customSection?: string, customNote?: string, customTitle?: string, channel: "both" | "telegram" | "email" = "both") => {
      setDispatchingReport(true);
      setDispatchNotification(null);
      try {
        const sec = customSection || (pdfExportData ? "current_export" : "overview");
        const title = customTitle || pdfExportData?.title || "রশিদ টাইলস রিয়েল-টাইম বিজনেস রিপোর্ট";
        const note = customNote || pdfExportData?.summaryNote || "অফিসিয়াল লেটারহেড ও সারাংশ রিপোর্ট।";

        const res = await fetch("/api/dispatch/telegram-email", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify({
            section: sec,
            title,
            summaryNote: note,
            channel
          })
        });
        const data = await res.json();
        if (!res.ok) {
          setDispatchNotification({
            type: "error",
            text: data.error || "টেলিগ্রাম ও ইমেইল পাঠাতে ব্যর্থ হয়েছে।"
          });
        } else {
          setDispatchNotification({
            type: "success",
            text:
              channel === "telegram"
                ? "সফলভাবে টেলিগ্রামে রিপোর্ট পাঠানো হয়েছে!"
                : channel === "email"
                ? `সফলভাবে ইমেইলে (${data.dispatch?.recipientEmail || "rdiswk3@gmail.com"}) পাঠানো হয়েছে!`
                : `সফলভাবে টেলিগ্রাম ও ইমেইলে (${data.dispatch?.recipientEmail || "rdiswk3@gmail.com"}) পাঠানো হয়েছে!`
          });
          setTimeout(() => setDispatchNotification(null), 7000);
        }
      } catch {
        setDispatchNotification({
          type: "error",
          text: "সার্ভার নেটওয়ার্ক ত্রুটি, অনুগ্রহ করে পুনরায় চেষ্টা করুন।"
        });
      } finally {
        setDispatchingReport(false);
      }
    },
    [authToken, pdfExportData]
  );

  const applyLiveUiAction = useCallback(
    async (action: LiveUiAction) => {
      if (action.dbUpdated) {
        setPendingVoiceImageUrl("");
        await fetchAdminData(authToken);
        refreshPublic();
      }
      const nextTab = action.uiDirective?.targetTab || action.activeTabTarget;
      if (nextTab) {
        setAdminTab(nextTab);
      }
      if (action.uiDirective) {
        setActiveUiDirective({
          ...action.uiDirective,
          nonce: Date.now(),
        });
      }
      if (Array.isArray(action.executionSteps) && action.executionSteps.length > 0) {
        setWorkspaceSteps(action.executionSteps);
      }
      if (action.requiresConfirmation) {
        setPendingConfirmAction(action.requiresConfirmation);
      }
      if (action.pdfExportRequest) {
        const req = action.pdfExportRequest;
        openPdfExport(
          req.section,
          req.title,
          req.summaryNote,
          req.customKpis || req.customColumns || req.customRows
            ? {
                kpis: req.customKpis,
                columns: req.customColumns,
                rows: req.customRows,
              }
            : undefined
        );
        if (req.autoDispatch) {
          dispatchReportViaTelegramAndEmail(
            req.section,
            req.summaryNote,
            req.title,
            req.channel || "both"
          );
        }
      }
    },
    [authToken, fetchAdminData, openPdfExport, refreshPublic, dispatchReportViaTelegramAndEmail]
  );

  const sendCompactWorkspaceCommand = useCallback(
    async (rawText: string) => {
      const clean = rawText.trim();
      if (!clean || workspaceBusy) return;
      setWorkspaceBusy(true);
      setWorkspaceError("");
      setPendingConfirmAction(null);
      setWorkspaceSteps([
        { id: "ws-1", label: "স্ক্রিন কনটেক্সট বিশ্লেষণ করা হচ্ছে...", status: "active" },
        { id: "ws-2", label: "সার্ভার ও মডিউল প্রস্তুত হচ্ছে...", status: "pending" },
      ]);

      const nextHist: CompactWorkspaceHistoryItem[] = [
        ...workspaceHistory,
        { id: `u-${Date.now()}`, role: "user", text: clean },
      ];
      setWorkspaceHistory(nextHist);

      try {
        const res = await fetch("/api/ai-control-center", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            message: clean,
            history: nextHist.slice(-8).map((h) => ({ role: h.role, text: h.text })),
            activeTab: adminTab,
            screenContext,
            uploadedImageUrl: pendingVoiceImageUrl || "",
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          const errMsg = data.error || "কমান্ড সম্পন্ন করা যায়নি।";
          setWorkspaceError(errMsg);
          setWorkspaceSteps([{ id: "ws-err", label: errMsg, status: "error" }]);
          return;
        }

        await applyLiveUiAction({
          dbUpdated: data.dbUpdated,
          activeTabTarget: data.activeTabTarget,
          pdfExportRequest: data.pdfExportRequest,
          actionsExecuted: data.actionsExecuted,
          uiDirective: data.uiDirective,
          executionSteps:
            Array.isArray(data.executionSteps) && data.executionSteps.length > 0
              ? data.executionSteps
              : [{ id: "ws-done", label: "অপারেশন সম্পন্ন হয়েছে", status: "done" }],
          requiresConfirmation: data.requiresConfirmation || null,
        });

        setWorkspaceHistory((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: data.reply || "কাজ সম্পন্ন হয়েছে।",
            actions: data.actionsExecuted || [],
            targetTab: data.uiDirective?.targetTab || data.activeTabTarget || null,
          },
        ]);
      } catch {
        const netErr = "নেটওয়ার্ক ত্রুটি — অনুগ্রহ করে পুনরায় চেষ্টা করুন।";
        setWorkspaceError(netErr);
        setWorkspaceSteps([{ id: "ws-net", label: netErr, status: "error" }]);
      } finally {
        setWorkspaceBusy(false);
      }
    },
    [adminTab, applyLiveUiAction, authToken, pendingVoiceImageUrl, screenContext, workspaceBusy, workspaceHistory]
  );

  const handleConfirmPendingAction = useCallback(async () => {
    if (!pendingConfirmAction || workspaceBusy) return;
    const actionToRun = pendingConfirmAction;
    setWorkspaceBusy(true);
    setWorkspaceError("");
    try {
      const res = await fetch("/api/ai-control-center", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          confirmedAction: { name: actionToRun.name, args: actionToRun.args },
          activeTab: adminTab,
          screenContext,
        }),
      });
      const data = await res.json();
      setPendingConfirmAction(null);
      if (!res.ok) {
        setWorkspaceError(data.error || "অনুমোদিত অ্যাকশন ব্যর্থ হয়েছে।");
        return;
      }
      await applyLiveUiAction({
        dbUpdated: data.dbUpdated,
        activeTabTarget: data.activeTabTarget,
        pdfExportRequest: data.pdfExportRequest,
        actionsExecuted: data.actionsExecuted,
        uiDirective: data.uiDirective,
        executionSteps: data.executionSteps || [
          { id: "c-done", label: "অনুমোদিত অ্যাকশন সম্পন্ন ও সিঙ্ক হয়েছে", status: "done" },
        ],
      });
      const doneText = data.reply || "অনুমোদিত অ্যাকশন সফলভাবে সম্পন্ন হয়েছে।";
      setWorkspaceHistory((prev) => [
        ...prev,
        { id: `c-${Date.now()}`, role: "assistant", text: doneText, actions: data.actionsExecuted || [] },
      ]);
      setVoiceMessages((prev) => [...prev, { role: "assistant", text: doneText, actions: data.actionsExecuted || [] }]);
    } catch {
      setWorkspaceError("কনফার্মেশন পাঠাতে নেটওয়ার্ক সমস্যা হয়েছে।");
    } finally {
      setWorkspaceBusy(false);
    }
  }, [adminTab, applyLiveUiAction, authToken, pendingConfirmAction, screenContext, workspaceBusy]);

  const sendVoiceCommand = useCallback(
    async (spokenText: string) => {
      const clean = spokenText.trim();
      if (!clean || voiceThinking) return;

      const nextHistory = [...voiceMessages, { role: "user" as const, text: clean }];
      setVoiceMessages(nextHistory);
      setVoiceThinking(true);

      try {
        const res = await fetch("/api/voice-agent", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`
          },
          body: JSON.stringify({
            message: clean,
            history: nextHistory.slice(-8),
            activeTab: adminTab,
            screenContext,
            uploadedImageUrl: pendingVoiceImageUrl || undefined
          })
        });
        const data = await res.json();
        if (!res.ok) {
          const errText = data.error || "দুঃখিত রশিদ ভাই, সার্ভারের সাথে সংযোগে সমস্যা হয়েছে।";
          setVoiceMessages(prev => [...prev, { role: "assistant", text: errText }]);
          speakBengali(errText);
          return;
        }

        await applyLiveUiAction({
          dbUpdated: data.dbUpdated,
          activeTabTarget: data.activeTabTarget,
          pdfExportRequest: data.pdfExportRequest,
          actionsExecuted: data.actionsExecuted,
          uiDirective: data.uiDirective,
          executionSteps: data.executionSteps,
          requiresConfirmation: data.requiresConfirmation,
        });

        const reply = data.reply || "জি রশিদ ভাই, বলুন আর কিভাবে সহযোগিতা করবো?";
        setVoiceMessages(prev => [
          ...prev,
          { role: "assistant", text: reply, actions: data.actionsExecuted || [] }
        ]);
        speakBengali(reply);
      } catch {
        const failMsg = "রশিদ ভাই, নেটওয়ার্কের কারণে কথাটি প্রক্রিয়া করা যায়নি। আবার বলুন।";
        setVoiceMessages(prev => [...prev, { role: "assistant", text: failMsg }]);
      } finally {
        setVoiceThinking(false);
      }
    },
    [adminTab, applyLiveUiAction, authToken, pendingVoiceImageUrl, screenContext, speakBengali, voiceMessages, voiceThinking]
  );

  const activateVoiceAgent = () => {
    setVoiceDockOpen(true);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: loginIdentifier, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Login failed");
      } else {
        sessionStorage.setItem("rt_erp_token", data.token);
        setAuthToken(data.token);
        setCurrentUser(data.user);
        await fetchAdminData(data.token);
      }
    } catch {
      setLoginError("Server connection failed");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` }
      });
    } catch {
      // ignore
    }
    sessionStorage.removeItem("rt_erp_token");
    setAuthToken("");
    setCurrentUser(null);
    setAdminDb(null);
  };

  const askAiAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim() || aiLoading) return;
    const msg = aiPrompt;
    setAiPrompt("");
    setAiChatHistory(prev => [...prev, { role: "user", text: msg }]);
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai-chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({ prompt: msg })
      });
      const data = await res.json();
      setAiChatHistory(prev => [...prev, { role: "assistant", text: data.reply || data.error || "Error" }]);
    } catch {
      setAiChatHistory(prev => [...prev, { role: "assistant", text: "সার্ভার সংযোগে ত্রুটি হয়েছে।" }]);
    } finally {
      setAiLoading(false);
    }
  };

  const createShortLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/short-links", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ slug: slugInput, target: targetInput, label: labelInput })
    });
    if (res.ok) {
      setSlugInput("");
      setLabelInput("");
      await fetchAdminData(authToken);
    }
  };

  const handleOwnerPhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setOwnerPhotoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const saveOwnerSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaveMsg("");
    const res = await fetch("/api/admin/owner-profile", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({
        photoUrl: ownerPhotoPreview,
        customAdminSlug: customAdminInput
      })
    });
    const data = await res.json();
    if (res.ok) {
      setProfileSaveMsg("মালিকের ছবি ও কাস্টম অ্যাডমিন ইউআরএল সফলভাবে আপডেট হয়েছে!");
      await fetchAdminData(authToken);
      refreshPublic();
    } else {
      setProfileSaveMsg(data.error || "আপডেট করা যায়নি।");
    }
  };

  const handleCopyUrl = (fullUrl: string, key: string) => {
    navigator.clipboard.writeText(fullUrl);
    setCopiedSlug(key);
    setTimeout(() => setCopiedSlug(""), 2000);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg("");
    const res = await fetch("/api/admin/change-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw })
    });
    const data = await res.json();
    if (res.ok) {
      setPwMsg("পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।");
      setCurrentPw("");
      setNewPw("");
    } else {
      setPwMsg(data.error || "পাসওয়ার্ড পরিবর্তন করা যায়নি।");
    }
  };

  const uploadMediaFile = async (file: File, prefix = "design"): Promise<string | null> => {
    return new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const dataUrl = String(reader.result || "");
          const res = await fetch("/api/admin/upload-media", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
            body: JSON.stringify({ dataUrl, fileName: prefix })
          });
          const data = await res.json();
          resolve(res.ok && data.url ? data.url : null);
        } catch {
          resolve(null);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleCatalogFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCatUploading(true);
    const url = await uploadMediaFile(file, "catalog");
    if (url) setCatImageUrl(url);
    setCatUploading(false);
  };

  const handleSlideFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSlideUploading(true);
    const url = await uploadMediaFile(file, "cover");
    if (url) setNewSlideSrc(url);
    setSlideUploading(false);
  };

  const handleVoiceImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVoiceImageUploading(true);
    const url = await uploadMediaFile(file, "voice_media");
    if (url) {
      setPendingVoiceImageUrl(url);
      setVoiceMessages(prev => [
        ...prev,
        {
          role: "assistant",
          text: "রশিদ ভাই, ছবিটি পেয়েছি! এখন বলুন এটা কোন ক্যাটালগে বা কভার স্লাইডে যোগ করবো?"
        }
      ]);
    } else {
      setVoiceMessages(prev => [
        ...prev,
        {
          role: "assistant",
          text: "ছবিটি আপলোড করা যায়নি রশিদ ভাই, অনুগ্রহ করে PNG বা JPG ছবি দিন।"
        }
      ]);
    }
    setVoiceImageUploading(false);
  };

  const saveSiteTexts = async (e: React.FormEvent) => {
    e.preventDefault();
    setCmsSaving(true);
    setCmsMsg("");
    try {
      const res = await fetch("/api/admin/site-content", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          heroTitleBn: cmsHeroTitleBn,
          heroTaglineBn: cmsHeroTaglineBn,
          ethosHeadlineBn: cmsEthosHeadlineBn,
          ethosBodyBn: cmsEthosBodyBn
        })
      });
      if (res.ok) {
        setCmsMsg("পাবলিক ওয়েবসাইটের লেখা সফলভাবে আপডেট হয়েছে!");
        await fetchAdminData(authToken);
        refreshPublic();
      }
    } finally {
      setCmsSaving(false);
    }
  };

  const addCoverShowcaseSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSlideSrc || !newSlideTitleBn.trim()) return;
    setCmsSaving(true);
    setCmsMsg("");
    try {
      const existing = adminDb?.siteContent?.reelScenes || REEL_SCENES;
      const updatedScenes = [
        {
          src: newSlideSrc,
          titleBn: newSlideTitleBn.trim(),
          titleEn: newSlideTitleBn.trim(),
          captionBn: newSlideCaptionBn.trim() || "বাংলাদেশের নির্মাণ মানদণ্ড অনুযায়ী দক্ষ কারিগরদের কাজ।"
        },
        ...existing
      ];
      const res = await fetch("/api/admin/site-content", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ reelScenes: updatedScenes })
      });
      if (res.ok) {
        setNewSlideTitleBn("");
        setNewSlideCaptionBn("");
        setNewSlideSrc("");
        setCmsMsg("নতুন কভার শোকেস ছবি যুক্ত হয়েছে!");
        await fetchAdminData(authToken);
        refreshPublic();
      }
    } finally {
      setCmsSaving(false);
    }
  };

  const removeCoverSlide = async (idxToRemove: number) => {
    const existing = adminDb?.siteContent?.reelScenes || REEL_SCENES;
    if (existing.length <= 1) return;
    const updatedScenes = existing.filter((_: any, i: number) => i !== idxToRemove);
    const res = await fetch("/api/admin/site-content", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ reelScenes: updatedScenes })
    });
    if (res.ok) {
      setCmsMsg("কভার স্লাইড সরানো হয়েছে।");
      await fetchAdminData(authToken);
      refreshPublic();
    }
  };

  const saveCatalogItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catTitleBn.trim()) return;
    setCmsSaving(true);
    setCmsMsg("");
    try {
      const res = await fetch("/api/admin/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          ...(editingCatalogId ? { id: editingCatalogId } : {}),
          titleBn: catTitleBn.trim(),
          titleEn: catTitleEn.trim() || catTitleBn.trim(),
          category: catCategory,
          roomType: catRoomType.trim(),
          tileSize: catTileSize.trim(),
          finish: catFinish.trim(),
          pricePerSqFt: Number(catPricePerSqFt) || 180,
          materialGrade: catMaterialGrade.trim(),
          suggestionBn: catSuggestionBn.trim(),
          imageUrl: catImageUrl,
          featured: catFeatured
        })
      });
      if (res.ok) {
        setCmsMsg(editingCatalogId ? "ক্যাটালগ ডিজাইন আপডেট হয়েছে!" : "নতুন ডিজাইন ক্যাটালগে প্রকাশ হয়েছে!");
        setEditingCatalogId("");
        setCatTitleBn("");
        setCatTitleEn("");
        setCatSuggestionBn("");
        await fetchAdminData(authToken);
        refreshPublic();
      }
    } finally {
      setCmsSaving(false);
    }
  };

  const editCatalogItem = (item: any) => {
    setEditingCatalogId(item.id);
    setCatTitleBn(item.titleBn || "");
    setCatTitleEn(item.titleEn || "");
    setCatCategory(item.category || "Washroom");
    setCatRoomType(item.roomType || "");
    setCatTileSize(item.tileSize || "");
    setCatFinish(item.finish || "");
    setCatPricePerSqFt(Number(item.pricePerSqFt) || 180);
    setCatMaterialGrade(item.materialGrade || "");
    setCatSuggestionBn(item.suggestionBn || "");
    setCatImageUrl(item.imageUrl || "/src/assets/images/bd_washroom_luxury_1796919853605.jpg");
    setCatFeatured(Boolean(item.featured));
  };

  const deleteCatalogItem = async (id: string) => {
    const res = await fetch(`/api/admin/catalog/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${authToken}` }
    });
    if (res.ok) {
      setCmsMsg(`ডিজাইন (${id}) ক্যাটালগ থেকে মুছে ফেলা হয়েছে।`);
      await fetchAdminData(authToken);
      refreshPublic();
    }
  };

  const saveServiceRate = async (category: string) => {
    const rate = rateDrafts[category];
    if (rate === undefined) return;
    const res = await fetch("/api/admin/rates", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ category, rate })
    });
    if (res.ok) {
      setCmsMsg(`${category}-এর দর ৳${rate}/বর্গফুট আপডেট হয়েছে!`);
      await fetchAdminData(authToken);
      refreshPublic();
    }
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-multilayer-luxury p-4">
        <div className="surface-multilayer border border-[#D9B66F]/40 rounded-xl p-8 max-w-md w-full shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <img src={OFFICIAL_LOGO} alt="Rashid Tiles" className="w-16 h-16 object-contain mx-auto rounded-lg border border-[#C49336]/60 bg-[#140A12]" />
            <h1 className="text-xl font-bold text-[#F5F0E9]">রশিদ টাইলস প্রাইভেট ERP লগইন</h1>
            <p className="text-xs text-[#D9B66F]">মালিক ও অনুমোদিত স্টাফদের সুরক্ষিত প্রবেশদ্বার</p>
          </div>

          {loginError && (
            <div className="p-3 bg-red-950/75 border border-red-500/40 text-red-200 text-xs rounded-lg">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-login-id" className="block text-xs font-medium text-slate-300 mb-1">
                মোবাইল নম্বর / ইউজার আইডি (Mobile Number)
              </label>
              <input
                id="admin-login-id"
                type="text"
                inputMode="tel"
                required
                value={loginIdentifier}
                onChange={e => setLoginIdentifier(e.target.value)}
                placeholder="01721942124"
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white font-mono-tabular focus:border-[#C49336] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="admin-login-pw" className="block text-xs font-medium text-slate-300 mb-1">
                পাসওয়ার্ড (Password)
              </label>
              <input
                id="admin-login-pw"
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-sm text-white focus:border-[#C49336] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loggingIn || authChecking}
              className="w-full py-2.5 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] font-bold text-sm rounded-lg transition-colors"
            >
              {loggingIn ? "যাচাই হচ্ছে..." : "সিকিউর লগইন করুন"}
            </button>
          </form>

          <div className="pt-4 border-t border-white/10 text-center">
            <button onClick={() => navigate("/")} className="text-xs text-slate-300 hover:text-white">
              পাবলিক ওয়েবসাইটে ফিরে যান
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (["Customer", "Technician"].includes(currentUser.role)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#080E1C] p-4">
        <div className="surface-multilayer border border-[#D9B66F]/45 rounded-2xl p-6 md:p-8 max-w-md w-full text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-[#D9B66F] mx-auto" />
          <h2 className="text-lg font-bold text-white">{currentUser.name} ({currentUser.role})</h2>
          <p className="text-xs text-slate-300">
            এই অংশটি শুধুমাত্র অভ্যন্তরীণ ERP স্টাফদের জন্য। আপনার মার্কেটপ্লেস ড্যাশবোর্ডে যেতে নিচের বাটনে ক্লিক করুন।
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => navigate("/portal")}
              className="w-full py-2.5 bg-[#C49336] text-[#090E1A] text-xs font-bold rounded-xl"
            >
              আমার {currentUser.role === "Technician" ? "মিস্ত্রি" : "গ্রাহক"} পোর্টালে যান (/portal)
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2 bg-red-950/60 text-red-200 text-xs rounded-xl border border-red-800/40"
            >
              লগআউট
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!adminDb) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#091120] text-slate-300 text-sm">
        Loading authorized workspace...
      </div>
    );
  }

  const origin = CLIENT_APP_BASE_URL;

  const navGroups = [
    {
      title: "MAIN WORKSPACE",
      items: [
        { id: "overview", label: "ড্যাশবোর্ড ওভারভিউ", icon: Layers },
        { id: "projects", label: "প্রজেক্ট ও ফ্লোর ট্র্যাকিং", icon: Building2 },
        { id: "tasks", label: "টাস্ক ও ওয়ার্কফ্লো", icon: ListChecks },
      ],
    },
    {
      title: "MARKETPLACE & REFERRALS",
      items: [
        { id: "mp_technicians", label: "মিস্ত্রি ভেরিফিকেশন ও কার্ড", icon: ShieldCheck },
        { id: "mp_bookings", label: "মার্কেটপ্লেস বুকিং ও কমিশন", icon: Briefcase },
        { id: "mp_referrals", label: "রেফারেল ও রিওয়ার্ড পে-আউট", icon: Gift },
      ],
    },
    {
      title: "SITE, QUALITY & HR",
      items: [
        { id: "employees", label: "কর্মী, হাজিরা ও পে-রোল", icon: Users },
        { id: "reports", label: "দৈনিক সাইট রিপোর্ট", icon: FileText },
        { id: "quality", label: "কোয়ালিটি ও পরিদর্শন", icon: ClipboardCheck },
      ],
    },
    {
      title: "INVENTORY & FINANCE",
      items: [
        { id: "inventory", label: "মালামাল ও ইনভেন্টরি", icon: Package },
        { id: "procurement", label: "সাপ্লায়ার ও ক্রয় আদেশ", icon: ShoppingCart },
        { id: "accounts", label: "অ্যাকাউন্টস ও ইনভয়েস", icon: DollarSign },
        { id: "quotations", label: "রেট ও কোটেশন", icon: Calculator },
      ],
    },
    {
      title: "DOCS, CRM & AI",
      items: [
        { id: "documents", label: "ডকুমেন্ট ভল্ট", icon: FolderOpen },
        { id: "clients", label: "ক্লায়েন্ট CRM", icon: UserCircle2 },
        { id: "catalog_cms", label: "ক্যাটালগ ও সাইট CMS", icon: LayoutGrid },
        { id: "ai", label: "AI কন্ট্রোল সেন্টার", icon: Bot },
        { id: "urls", label: "সিক্রেট, ক্লাউড ও ইউআরএল", icon: Link2 },
        { id: "owner", label: "মালিক, RBAC ও অডিট", icon: Award },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const currentTabTitle = allNavItems.find((i) => i.id === adminTab)?.label || "অপারেশনস ড্যাশবোর্ড";
  const selectErpTab = (tabId: string) => {
    setAdminTab(tabId);
    setMobileDrawerOpen(false);
  };

  const handleResetStaffPassword = async (userId: string) => {
    const newPassword = (staffResetPw[userId] || "").trim();
    if (newPassword.length < 8) {
      setUserAdminMsg("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
      return;
    }
    const res = await fetch("/api/admin/users/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ userId, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setUserAdminMsg(data.error || "পাসওয়ার্ড রিসেট ব্যর্থ হয়েছে।");
    } else {
      setUserAdminMsg("স্টাফ পাসওয়ার্ড সফলভাবে রিসেট হয়েছে।");
      setStaffResetPw((p) => ({ ...p, [userId]: "" }));
      await fetchAdminData(authToken);
    }
  };

  const handleUpdateUserRoleOrActive = async (userId: string, patch: { role?: string; active?: boolean }) => {
    const res = await fetch("/api/admin/users/role", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ userId, ...patch }),
    });
    const data = await res.json();
    if (!res.ok) {
      setUserAdminMsg(data.error || "অনুমতি পরিবর্তন করা যায়নি।");
    } else {
      setUserAdminMsg("ইউজার অনুমতি হালনাগাদ হয়েছে।");
      await fetchAdminData(authToken);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#080E1C] text-[#F4F6FA] relative overflow-x-hidden">
      {/* Subtle Glass Logo Watermark (Non-intrusive, background only) */}
      <div className="no-print pointer-events-none fixed inset-0 flex items-center justify-center z-0 overflow-hidden">
        <img
          src={OFFICIAL_LOGO}
          alt=""
          className="w-72 h-72 sm:w-96 sm:h-96 object-contain opacity-[0.035] select-none"
        />
      </div>

      {/* Desktop Collapsible Sidebar */}
      <aside className="no-print hidden lg:flex w-64 bg-[#0B1224]/95 backdrop-blur-xl border-r border-[#D6AE55]/20 p-4 flex-col justify-between shrink-0 z-10">
        <div className="space-y-5 overflow-y-auto pr-1">
          <div className="flex items-center gap-3 pb-4 border-b border-white/10">
            <img
              src={currentUser.role === "Owner" ? (adminDb.ownerProfile?.photoUrl || DEFAULT_OWNER_PHOTO) : OFFICIAL_LOGO}
              alt={currentUser.name}
              className="w-10 h-10 object-cover object-top rounded-xl border border-[#D6AE55]/70 bg-[#080E1C]"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">{currentUser.name}</div>
              <div className="text-[11px] text-[#D6AE55] truncate">{currentUser.role}</div>
            </div>
          </div>

          <nav className="space-y-4 text-xs">
            {navGroups.map((group) => (
              <div key={group.title}>
                <div className="text-[10px] uppercase font-bold tracking-wider text-[#D6AE55]/80 px-3 mb-1.5">
                  {group.title}
                </div>
                <div className="space-y-1">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectErpTab(item.id)}
                      className={`w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-left transition-colors ${
                        adminTab === item.id || (adminTab === "attendance" && item.id === "employees")
                          ? "bg-[#D6AE55] text-[#080E1C] font-bold shadow"
                          : "text-slate-300 hover:bg-white/5"
                      }`}
                    >
                      <item.icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className="pt-4 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={activateVoiceAgent}
            className="w-full min-h-[42px] py-2 bg-gradient-to-r from-[#0F3556] to-[#124B64] hover:from-[#14446E] hover:to-[#165C7A] text-white text-xs font-bold rounded-xl border border-sky-400/40 flex items-center justify-center gap-2 shadow-md"
          >
            <LiveWaveIcon active={voiceDockOpen} className="w-4 h-4 text-[#D6AE55]" />
            <span>ইরা (লাইভ ভয়েস)</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="w-full min-h-[40px] py-2 bg-[#121B30] hover:bg-[#192644] text-slate-200 text-xs font-medium rounded-xl"
          >
            পাবলিক সাইট দেখুন
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[40px] py-2 bg-red-950/60 hover:bg-red-900/70 text-red-200 text-xs font-semibold rounded-xl border border-red-800/40"
          >
            লগআউট
          </button>
        </div>
      </aside>

      {/* Mobile / Android Slide-Over Module Drawer */}
      {mobileDrawerOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setMobileDrawerOpen(false)} />
          <div className="relative w-80 max-w-[85vw] bg-[#0B1224] border-r border-[#D6AE55]/30 h-full flex flex-col justify-between p-4 z-10 overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img src={OFFICIAL_LOGO} alt="Rashid Tiles" className="w-9 h-9 object-contain rounded-lg bg-[#080E1C] p-0.5 border border-[#D6AE55]/60" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{currentUser.name}</div>
                    <div className="text-[11px] text-[#D6AE55] truncate">{currentUser.role}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white"
                  aria-label="Close drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="space-y-4 text-xs">
                {navGroups.map((group) => (
                  <div key={group.title}>
                    <div className="text-[10px] font-bold tracking-wider text-[#D6AE55]/80 px-2 mb-1">{group.title}</div>
                    <div className="space-y-1">
                      {group.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectErpTab(item.id)}
                          className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-left ${
                            adminTab === item.id ? "bg-[#D6AE55] text-[#080E1C] font-bold" : "text-slate-200 hover:bg-white/5"
                          }`}
                        >
                          <item.icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </nav>
            </div>

            <div className="pt-4 mt-4 border-t border-white/10 space-y-2 pb-safe">
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  activateVoiceAgent();
                }}
                className="w-full min-h-[44px] bg-gradient-to-r from-[#0F3556] to-[#124B64] text-white text-xs font-bold rounded-xl border border-sky-400/40 flex items-center justify-center gap-2"
              >
                <LiveWaveIcon active={voiceDockOpen} className="w-4 h-4 text-[#D6AE55]" />
                <span>ইরা (লাইভ ভয়েস)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  openPdfExport(adminTab);
                }}
                className="w-full min-h-[44px] bg-[#D6AE55] text-[#080E1C] text-xs font-bold rounded-xl flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" />
                <span>PDF রিপোর্ট এক্সপোর্ট</span>
              </button>
              <button type="button" onClick={() => navigate("/")} className="w-full min-h-[44px] bg-[#121B30] text-white text-xs font-semibold rounded-xl">
                পাবলিক ওয়েবসাইট
              </button>
              <button type="button" onClick={handleLogout} className="w-full min-h-[44px] bg-red-950/70 text-red-200 text-xs font-bold rounded-xl border border-red-800/40">
                লগআউট
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Responsive Workspace */}
      <main className="no-print flex-1 min-w-0 p-3 sm:p-5 lg:p-8 overflow-y-auto space-y-5 pb-32 lg:pb-16 relative z-10">
        {/* Sticky Mobile/Desktop App Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-2 bg-[#0B1224]/92 backdrop-blur-xl border border-[#D6AE55]/25 rounded-2xl px-2.5 sm:px-4 py-2 sm:py-2.5 shadow-lg">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden min-h-[42px] min-w-[42px] shrink-0 flex items-center justify-center rounded-xl bg-[#121B30] border border-white/10 text-white"
              aria-label="Open Navigation Menu"
            >
              <Menu className="w-5 h-5 text-[#D6AE55]" />
            </button>
            {adminTab !== "overview" && (
              <button
                type="button"
                onClick={() => setAdminTab("overview")}
                className="min-h-[40px] px-2.5 shrink-0 rounded-xl bg-[#121B30] border border-white/10 text-xs text-[#D6AE55] font-semibold inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ওভারভিউ</span>
              </button>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-sm font-bold text-white truncate">{currentTabTitle}</div>
              <div className="text-[10px] sm:text-[11px] text-[#A7B2C7] truncate">
                {currentUser.name} ({currentUser.role})
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={activateVoiceAgent}
              aria-label="ইরা লাইভ ভয়েস"
              className="min-h-[40px] min-w-[40px] px-2.5 sm:px-3 py-2 bg-gradient-to-r from-sky-700 to-emerald-700 hover:from-sky-600 hover:to-emerald-600 text-white text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 shadow"
            >
              <LiveWaveIcon active={voiceDockOpen} className="w-4 h-4" />
              <span className="hidden sm:inline">{voiceDockOpen ? "লাইভ ভয়েস চলছে" : "ইরা (ভয়েস)"}</span>
            </button>
            <button
              type="button"
              onClick={() => openPdfExport(adminTab)}
              aria-label="PDF রিপোর্ট"
              className="min-h-[40px] min-w-[40px] px-2.5 sm:px-3 py-2 bg-[#D6AE55] hover:bg-[#E2C070] text-[#080E1C] text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 shadow"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">PDF</span>
            </button>
          </div>
        </div>

        {adminTab === "overview" && (
          <DashboardOverviewPanel
            adminDb={adminDb}
            authToken={authToken}
            currentUser={currentUser}
            refreshData={() => fetchAdminData(authToken)}
            onNavigateTab={selectErpTab}
            onOpenPdf={openPdfExport}
            onActivateVoice={activateVoiceAgent}
          />
        )}

        {adminTab === "projects" && (
          <ProjectsAndFloorsPanel
            adminDb={adminDb}
            authToken={authToken}
            currentUser={currentUser}
            refreshData={() => fetchAdminData(authToken)}
            onNavigateTab={selectErpTab}
            onOpenPdf={openPdfExport}
            onActivateVoice={activateVoiceAgent}
            uiDirective={activeUiDirective}
            onScreenContextChange={updateScreenContext}
          />
        )}

        {adminTab === "tasks" && (
          <TasksWorkflowPanel
            adminDb={adminDb}
            authToken={authToken}
            currentUser={currentUser}
            refreshData={() => fetchAdminData(authToken)}
            onNavigateTab={selectErpTab}
            onOpenPdf={openPdfExport}
            onActivateVoice={activateVoiceAgent}
            uiDirective={activeUiDirective}
          />
        )}

        {(adminTab === "employees" || adminTab === "attendance") && (
          <div className="space-y-6">
            <HrEmployeesPanel
              key={adminTab}
              initialSubTab={adminTab === "attendance" ? "attendance" : "directory"}
              adminDb={adminDb}
              authToken={authToken}
              currentUser={currentUser}
              refreshData={() => fetchAdminData(authToken)}
              onNavigateTab={selectErpTab}
              onOpenPdf={openPdfExport}
              onActivateVoice={activateVoiceAgent}
              onSelectEmpForId={(emp) => setSelectedEmpForId(emp)}
              uiDirective={activeUiDirective}
            />

            {selectedEmpForId && (
              <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
                <div className="erp-glass-card border border-[#D6AE55]/50 rounded-2xl max-w-sm w-full p-6 space-y-4 relative">
                  <button
                    type="button"
                    onClick={() => setSelectedEmpForId(null)}
                    className="absolute top-4 right-4 text-slate-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                  <div className="text-center border-b border-white/10 pb-4">
                    <img src={OFFICIAL_LOGO} alt="Logo" className="w-12 h-12 object-contain mx-auto mb-2 rounded border border-[#D6AE55]/60" />
                    <h3 className="text-sm font-bold text-white">রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস</h3>
                    <p className="text-[11px] text-[#D6AE55]">অম্বিকাপুর, ফরিদপুর · কর্মী পরিচয়পত্র</p>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between"><span className="text-slate-400">আইডি:</span><span className="font-mono-tabular font-bold">{selectedEmpForId.id}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">নাম:</span><span className="font-bold">{selectedEmpForId.name}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">পদবি:</span><span>{selectedEmpForId.designation}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">ফোন:</span><span className="font-mono-tabular">{selectedEmpForId.phone}</span></div>
                  </div>
                  <div className="bg-[#080E1C] p-4 rounded-xl flex flex-col items-center border border-white/10">
                    <QrCodeImage value={`EMP:${selectedEmpForId.id}|${selectedEmpForId.name}|${selectedEmpForId.phone}`} size={116} />
                    <div className="text-[10px] text-slate-400 mt-2">Verified ID: {selectedEmpForId.id}</div>
                  </div>
                  <button type="button" onClick={() => window.print()} className="w-full min-h-[44px] py-2 bg-[#D6AE55] text-[#080E1C] text-xs font-bold rounded-xl">
                    প্রিন্ট / PDF সেভ করুন
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {(adminTab === "inventory" || adminTab === "procurement") && (
          <InventoryAndProcurementPanel
            key={adminTab}
            initialSubTab={adminTab === "procurement" ? "procurement" : "inventory"}
            adminDb={adminDb}
            authToken={authToken}
            currentUser={currentUser}
            refreshData={() => fetchAdminData(authToken)}
            onNavigateTab={selectErpTab}
            onOpenPdf={openPdfExport}
            onActivateVoice={activateVoiceAgent}
            uiDirective={activeUiDirective}
          />
        )}

        {(adminTab === "accounts" || adminTab === "quotations") && (
          <FinanceAccountsPanel
            key={adminTab}
            initialSubTab={adminTab === "quotations" ? "quotations" : "accounts"}
            adminDb={adminDb}
            authToken={authToken}
            currentUser={currentUser}
            refreshData={() => fetchAdminData(authToken)}
            onNavigateTab={selectErpTab}
            onOpenPdf={openPdfExport}
            onActivateVoice={activateVoiceAgent}
          />
        )}

        {adminTab === "quality" && (
          <QualityInspectionPanel
            adminDb={adminDb}
            authToken={authToken}
            currentUser={currentUser}
            refreshData={() => fetchAdminData(authToken)}
            onNavigateTab={selectErpTab}
            onOpenPdf={openPdfExport}
            onActivateVoice={activateVoiceAgent}
          />
        )}

        {adminTab === "documents" && (
          <DocumentsCenterPanel
            adminDb={adminDb}
            authToken={authToken}
            currentUser={currentUser}
            refreshData={() => fetchAdminData(authToken)}
            onNavigateTab={selectErpTab}
            onOpenPdf={openPdfExport}
            onActivateVoice={activateVoiceAgent}
            uiDirective={activeUiDirective}
          />
        )}

        {adminTab === "clients" && (
          <ClientsCrmPanel
            adminDb={adminDb}
            authToken={authToken}
            currentUser={currentUser}
            refreshData={() => fetchAdminData(authToken)}
            onNavigateTab={selectErpTab}
            onOpenPdf={openPdfExport}
            onActivateVoice={activateVoiceAgent}
          />
        )}

        {adminTab === "reports" && (
          <DailyReportsPanel
            adminDb={adminDb}
            authToken={authToken}
            currentUser={currentUser}
            refreshData={() => fetchAdminData(authToken)}
            onNavigateTab={selectErpTab}
            onOpenPdf={openPdfExport}
            onActivateVoice={activateVoiceAgent}
            uiDirective={activeUiDirective}
          />
        )}

        {adminTab === "ai" && (
          <AiControlCenterPanel
            adminDb={adminDb}
            authToken={authToken}
            currentUser={currentUser}
            refreshData={() => fetchAdminData(authToken)}
            onNavigateTab={selectErpTab}
            onOpenPdf={openPdfExport}
            onActivateVoice={activateVoiceAgent}
            currentScreenTab={adminTab}
            screenContext={screenContext}
            onApplyLiveAction={applyLiveUiAction}
          />
        )}

        {adminTab === "mp_technicians" && (
          <AdminMarketplacePanel
            mode="technicians"
            authToken={authToken}
            currentUser={currentUser}
            onRefreshParent={async () => {
              await fetchAdminData(authToken);
              refreshPublic();
            }}
            onOpenPdf={openPdfExport}
          />
        )}

        {adminTab === "mp_bookings" && (
          <AdminMarketplacePanel
            mode="bookings"
            authToken={authToken}
            currentUser={currentUser}
            onRefreshParent={async () => {
              await fetchAdminData(authToken);
              refreshPublic();
            }}
            onOpenPdf={openPdfExport}
          />
        )}

        {adminTab === "mp_referrals" && (
          <AdminMarketplacePanel
            mode="referrals"
            authToken={authToken}
            currentUser={currentUser}
            onRefreshParent={async () => {
              await fetchAdminData(authToken);
              refreshPublic();
            }}
            onOpenPdf={openPdfExport}
          />
        )}

        {adminTab === "urls" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-white">ইনভারমেন্ট ভেরিয়েবল, টেলিগ্রাম/ইমেইল সিক্রেট ও ক্লাউড সেটআপ</h2>
              <p className="text-xs text-slate-300">টেলিগ্রাম বট টোকেন, চ্যাট আইডি, ইমেইল এড্রেস সিক্রেট সংরক্ষণ এবং Firebase Cloud Firestore সিঙ্ক</p>
            </div>

            {/* ENVIRONMENT VARIABLES & TELEGRAM/EMAIL SECRETS PANEL */}
            <div className="surface-multilayer border border-sky-400/40 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-sky-300 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#D9B66F]" />
                    <span>ইনভারমেন্ট ভেরিয়েবল ও সিক্রেট ভল্ট (Environment Variables & Secrets)</span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    সকল গোপন টোকেন ও ডিসপ্যাচ চ্যানেল সার্ভারে নিরাপদ ও এনক্রিপ্টেড/মাস্কড অবস্থায় সংরক্ষিত থাকে।
                  </p>
                </div>
                <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 font-mono">
                  Server-Side Secured
                </span>
              </div>

              {/* Active Environment Variables Table */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {(envVarsList.length > 0
                  ? envVarsList
                  : [
                      {
                        key: "TELEGRAM_BOT_TOKEN",
                        label: "টেলিগ্রাম বট সিক্রেট টোকেন (@BotFather)",
                        configured: Boolean(envTgBotMasked),
                        source: envTgBotMasked ? "Secret Vault" : "Not Set",
                        preview: envTgBotMasked || "অনির্ধারিত",
                      },
                      {
                        key: "TELEGRAM_CHAT_ID",
                        label: "টেলিগ্রাম চ্যাট আইডি / চ্যানেল",
                        configured: Boolean(envTgChatId),
                        source: "Configured",
                        preview: envTgChatId,
                      },
                      {
                        key: "NOTIFICATION_EMAIL",
                        label: "রিপোর্ট ও সতর্কতা ইমেইল এড্রেস",
                        configured: Boolean(envNotifEmail),
                        source: "Configured",
                        preview: envNotifEmail,
                      },
                      {
                        key: "GEMINI_API_KEY",
                        label: "ভয়েস ও এআই ইঞ্জিন (GEMINI_API_KEY)",
                        configured: true,
                        source: "AI Studio Runtime Secret",
                        preview: "••••••••সক্রিয়",
                      },
                    ]
                ).map((ev) => (
                  <div
                    key={ev.key}
                    className="p-3.5 rounded-xl bg-[#091120] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] font-bold text-[#D9B66F]">{ev.key}</div>
                      <div className="text-[11px] text-slate-300 truncate">{ev.label}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">উৎস: {ev.source}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          ev.configured
                            ? "bg-emerald-950/80 text-emerald-300 border border-emerald-500/40"
                            : "bg-amber-950/80 text-amber-300 border border-amber-500/40"
                        }`}
                      >
                        {ev.configured ? "সক্রিয়" : "ফাঁকা"}
                      </span>
                      <div className="font-mono text-[11px] text-white mt-1 max-w-[160px] truncate">{ev.preview}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add / Update Secret Form */}
              <form onSubmit={handleSaveIntegrationEnv} className="space-y-4 pt-2 border-t border-white/10">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">
                      টেলিগ্রাম চ্যাট আইডি (`TELEGRAM_CHAT_ID`)
                    </label>
                    <input
                      type="text"
                      value={envTgChatId}
                      onChange={(e) => setEnvTgChatId(e.target.value)}
                      placeholder="@rashid_tiles_admin অথবা 123456789"
                      className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white focus:border-[#D9B66F] focus:outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">
                      টেলিগ্রাম বট সিক্রেট (`TELEGRAM_BOT_TOKEN`)
                    </label>
                    <div className="relative">
                      <input
                        type={showTgTokenInput ? "text" : "password"}
                        value={envTgBotToken}
                        onChange={(e) => setEnvTgBotToken(e.target.value)}
                        placeholder={envTgBotMasked ? `বর্তমান: ${envTgBotMasked} (বদলাতে লিখুন)` : "123456789:ABCdef..."}
                        className="w-full pl-3 pr-9 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white focus:border-[#D9B66F] focus:outline-none font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowTgTokenInput((s) => !s)}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white"
                        title={showTgTokenInput ? "লুকান" : "দেখুন"}
                      >
                        {showTgTokenInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">
                      রিপোর্ট ইমেইল এড্রেস (`NOTIFICATION_EMAIL`)
                    </label>
                    <input
                      type="email"
                      value={envNotifEmail}
                      onChange={(e) => setEnvNotifEmail(e.target.value)}
                      placeholder="rdiswk3@gmail.com"
                      className="w-full px-3 py-2.5 bg-[#091120] border border-white/15 rounded-lg text-white focus:border-[#D9B66F] focus:outline-none"
                    />
                  </div>
                </div>

                {envMsg && (
                  <div
                    className={`p-3 rounded-lg text-xs font-semibold ${
                      envMsg.type === "success"
                        ? "bg-emerald-950/70 border border-emerald-500/40 text-emerald-200"
                        : "bg-red-950/70 border border-red-500/40 text-red-200"
                    }`}
                  >
                    {envMsg.text}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={envAutoDaily}
                        onChange={(e) => setEnvAutoDaily(e.target.checked)}
                        className="rounded border-white/20 bg-[#091120] text-[#D9B66F]"
                      />
                      <span>দৈনিক রিপোর্ট অটো-সেন্ড</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={envAutoAlerts}
                        onChange={(e) => setEnvAutoAlerts(e.target.checked)}
                        className="rounded border-white/20 bg-[#091120] text-[#D9B66F]"
                      />
                      <span>অগ্রাধিকার সতর্কতা অটো-সেন্ড</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={dispatchingReport}
                      onClick={() =>
                        dispatchReportViaTelegramAndEmail(
                          "overview",
                          "টেস্ট কনফিগারেশন — টেলিগ্রাম বট, চ্যাট আইডি এবং ইমেইল সংযোগ সফলভাবে যাচাই করা হয়েছে।",
                          "রশিদ টাইলস — টেস্ট সংযোগ বার্তা"
                        )
                      }
                      className="px-3.5 py-2 bg-[#121B30] hover:bg-[#192644] border border-sky-400/50 text-sky-200 text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>টেস্ট ডিসপ্যাচ পাঠান</span>
                    </button>
                    <button
                      type="submit"
                      disabled={envSaving}
                      className="px-5 py-2 bg-[#D9B66F] hover:bg-[#E7C888] disabled:opacity-50 text-[#090E1A] text-xs font-bold rounded-lg inline-flex items-center gap-1.5 shadow"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>{envSaving ? "সংরক্ষণ হচ্ছে..." : "সিক্রেট ও ভেরিয়েবল সেভ করুন"}</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>

            <div className="surface-multilayer border border-[#D9B66F]/40 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-[#D9B66F] flex items-center gap-2">
                    <Cloud className="w-4 h-4" />
                    <span>Firebase Cloud Firestore সিঙ্ক ও Google অ্যাডমিন Auth</span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    প্রজেক্ট, কোটেশন, কাস্টমার এবং ক্যাটালগ সরাসরি Cloud Firestore (asia-east1)-এ ব্যাকআপ রাখুন।
                  </p>
                </div>

                {firebaseAuthReady && firebaseUser ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-200 bg-[#091120] border border-white/15 px-3 py-1.5 rounded-lg">
                      {firebaseUser.email}
                      {isFirebaseAdminUser(firebaseUser) ? " (Admin)" : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => signOutFirebase()}
                      className="px-3 py-1.5 bg-red-950/60 hover:bg-red-900/70 border border-red-800/40 text-xs text-red-200 rounded-lg"
                    >
                      সাইন আউট
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      setCloudSyncError("");
                      setCloudSyncMsg("");
                      try {
                        await signInWithGoogle();
                      } catch (err: any) {
                        setCloudSyncError(err?.message || "Google sign-in failed");
                      }
                    }}
                    className="px-4 py-2 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    <span>Google অ্যাডমিন সাইন-ইন ({ADMIN_EMAIL})</span>
                  </button>
                )}
              </div>

              {firebaseUser && !isFirebaseAdminUser(firebaseUser) && (
                <div className="p-3 bg-amber-950/60 border border-amber-500/40 rounded-lg text-xs text-amber-200">
                  অ্যাডমিন ক্লাউড সিঙ্ক করার জন্য অনুমোদিত ইমেইল (<strong>{ADMIN_EMAIL}</strong>) দিয়ে Google সাইন-ইন করুন।
                </div>
              )}

              {cloudSyncMsg && (
                <div className="p-3 bg-emerald-950/70 border border-emerald-500/40 rounded-lg text-xs text-emerald-200">
                  {cloudSyncMsg}
                </div>
              )}
              {cloudSyncError && (
                <div className="p-3 bg-red-950/70 border border-red-500/40 rounded-lg text-xs text-red-200">
                  {cloudSyncError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={cloudSyncing || !isFirebaseAdminUser(firebaseUser)}
                  onClick={async () => {
                    if (!firebaseUser) return;
                    setCloudSyncing(true);
                    setCloudSyncMsg("");
                    setCloudSyncError("");
                    try {
                      const counts = await syncAdminRecordsToCloud(firebaseUser, adminDb);
                      setCloudSyncMsg(
                        `ক্লাউড সিঙ্ক সম্পন্ন: ${counts.customersCount} কাস্টমার, ${counts.quotationsCount} কোটেশন, ${counts.projectsCount} প্রজেক্ট এবং ${counts.catalogCount} ক্যাটালগ আইটেম সংরক্ষিত হয়েছে।`
                      );
                    } catch (err: any) {
                      setCloudSyncError(err?.message || "Cloud sync failed");
                    } finally {
                      setCloudSyncing(false);
                    }
                  }}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-bold rounded-lg inline-flex items-center gap-2"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>{cloudSyncing ? "সিঙ্ক হচ্ছে..." : "সব ডাটা Cloud Firestore-এ সিঙ্ক করুন"}</span>
                </button>
              </div>
            </div>

            <div className="surface-multilayer border border-white/10 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-bold text-[#D9B66F]">গুরুত্বপূর্ণ সিস্টেম ইউআরএলসমূহ</h3>
              <div className="space-y-2 text-xs">
                <div className="flex flex-wrap justify-between items-center bg-[#091120] p-3 rounded-lg border border-[#D9B66F]/30">
                  <div>
                    <span className="font-bold text-[#D9B66F]">কাস্টমাইজড প্রাইভেট অ্যাডমিন ইউআরএল:</span>{" "}
                    <span className="font-mono-tabular text-white">{origin}/{adminDb.customAdminSlug || "rt-admin"}</span>
                  </div>
                  <button onClick={() => handleCopyUrl(`${origin}/${adminDb.customAdminSlug || "rt-admin"}`, "c-admin")} className="text-[#D9B66F] inline-flex items-center gap-1">
                    {copiedSlug === "c-admin" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSlug === "c-admin" ? "Copied" : "Copy"}</span>
                  </button>
                </div>

                <div className="flex flex-wrap justify-between items-center bg-[#091120] p-3 rounded-lg border border-white/10">
                  <div>
                    <span className="font-bold text-white">মালিকের QR প্রোফাইল ইউআরএল:</span>{" "}
                    <span className="font-mono-tabular text-slate-300">{origin}/rashid</span>{" "}
                    <span className="text-slate-400">·</span>{" "}
                    <span className="font-mono-tabular text-slate-300">{origin}/owner.html</span>
                  </div>
                  <button onClick={() => handleCopyUrl(`${origin}/rashid`, "owner-url")} className="text-[#D9B66F] inline-flex items-center gap-1">
                    {copiedSlug === "owner-url" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSlug === "owner-url" ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>

              <h4 className="text-sm font-bold text-white pt-2">নতুন শর্ট লিংক তৈরি করুন (`/s/your-slug`)</h4>
              <form onSubmit={createShortLink} className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={slugInput}
                  onChange={e => setSlugInput(e.target.value)}
                  placeholder="slug (e.g. tower-quote)"
                  className="px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-xs text-white"
                />
                <input
                  type="text"
                  required
                  value={targetInput}
                  onChange={e => setTargetInput(e.target.value)}
                  placeholder="/q/QT-001 or /p/PRJ-001"
                  className="px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-xs text-white"
                />
                <input
                  type="text"
                  value={labelInput}
                  onChange={e => setLabelInput(e.target.value)}
                  placeholder="বিবরণ (Label)"
                  className="px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-xs text-white"
                />
                <button type="submit" className="px-4 py-2 bg-[#C49336] text-[#090E1A] text-xs font-bold rounded-lg">
                  শর্ট লিংক তৈরি করুন
                </button>
              </form>

              <div className="space-y-2 pt-2">
                {(adminDb.shortLinks || []).map((s: any) => (
                  <div key={s.slug} className="flex flex-wrap justify-between items-center bg-[#091120] p-3 rounded-lg border border-white/5 text-xs">
                    <div>
                      <div className="font-bold text-white">{s.label}</div>
                      <div className="font-mono-tabular text-slate-400">{origin}/s/{s.slug} → {s.target}</div>
                    </div>
                    <button onClick={() => handleCopyUrl(`${origin}/s/${s.slug}`, s.slug)} className="text-[#D9B66F] inline-flex items-center gap-1">
                      {copiedSlug === s.slug ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSlug === s.slug ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="surface-multilayer border border-white/10 rounded-xl p-6 space-y-3 text-xs">
                <div className="flex items-center gap-2 font-bold text-sm text-[#D9B66F]">
                  <CloudUpload className="w-4 h-4" />
                  <span>Direct Google Cloud Run & GitHub Push</span>
                </div>
                <pre className="bg-[#091120] p-3 rounded-lg border border-white/10 overflow-x-auto font-mono-tabular text-[11px] text-slate-200">
{`git init && git add . && git commit -m "Rashid Tiles"
git branch -M main && git push -u origin main

gcloud run deploy rashid-tiles-platform \\
  --source . --region asia-south1 --allow-unauthenticated`}
                </pre>
              </div>

              <div className="surface-multilayer border border-white/10 rounded-xl p-6 space-y-3 text-xs">
                <div className="flex items-center gap-2 font-bold text-sm text-[#D9B66F]">
                  <Globe className="w-4 h-4" />
                  <span>ফ্রি ডোমেইন রেজিস্ট্রেশন ও ফ্রি SSL</span>
                </div>
                <ul className="space-y-2 text-slate-300 leading-relaxed list-disc pl-4">
                  <li>DigitalPlat (<code className="text-white">dpdns.org</code>), <code className="text-white">eu.org</code> বা <code className="text-white">duckdns.org</code> থেকে ফ্রি ডোমেইন নিন।</li>
                  <li>Cloudflare Free Plan-এ CNAME রেকর্ড যুক্ত করে ফ্রি HTTPS/SSL চালু করুন।</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {adminTab === "owner" && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-white">মালিকের ছবি, কাস্টম অ্যাডমিন ইউআরএল ও অডিট</h2>

            <div className="surface-multilayer border border-white/10 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-bold text-[#D9B66F]">মালিকের প্রোফাইল ছবি ও প্রাইভেট অ্যাডমিন ইউআরএল কাস্টমাইজ</h3>
              {profileSaveMsg && <div className="text-xs text-emerald-400 font-semibold">{profileSaveMsg}</div>}
              <form onSubmit={saveOwnerSettings} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="block text-slate-300 mb-1.5 font-medium">মালিকের ছবি আপলোড করুন (প্রোফাইল কার্ডে দেখাবে)</label>
                    <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#102B4E] hover:bg-[#173B6B] text-white rounded-lg cursor-pointer border border-white/15">
                      <Upload className="w-3.5 h-3.5 text-[#D9B66F]" />
                      <span>ছবি নির্বাচন করুন</span>
                      <input type="file" accept="image/*" onChange={handleOwnerPhotoFile} className="hidden" />
                    </label>
                    {ownerPhotoPreview && (
                      <div className="mt-3 flex items-center gap-3">
                        <img src={ownerPhotoPreview} alt="Owner Preview" className="w-16 h-16 rounded-xl object-cover object-top border border-[#C49336]" />
                        <button type="button" onClick={() => setOwnerPhotoPreview(DEFAULT_OWNER_PHOTO)} className="text-[#D9B66F] hover:underline">ডিফল্ট ছবি</button>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-slate-300 mb-1.5 font-medium">কাস্টম গোপন অ্যাডমিন পাথ (যেমন: rt-admin)</label>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400 font-mono-tabular">/</span>
                      <input
                        type="text"
                        value={customAdminInput}
                        onChange={e => setCustomAdminInput(e.target.value)}
                        className="flex-1 px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
                      />
                    </div>
                  </div>
                </div>
                <button type="submit" className="px-5 py-2.5 bg-[#C49336] text-[#090E1A] font-bold rounded-lg">
                  সেটিংস সংরক্ষণ করুন
                </button>
              </form>
            </div>

            <div className="surface-multilayer border border-white/10 rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-2 font-bold text-sm text-[#D9B66F]">
                <KeyRound className="w-4 h-4" />
                <span>অ্যাকাউন্ট পাসওয়ার্ড পরিবর্তন</span>
              </div>
              {pwMsg && <div className="text-xs text-[#D9B66F]">{pwMsg}</div>}
              <form onSubmit={handleChangePassword} className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="password"
                  required
                  value={currentPw}
                  onChange={e => setCurrentPw(e.target.value)}
                  placeholder="বর্তমান পাসওয়ার্ড"
                  className="px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-xs text-white"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPw}
                  onChange={e => setNewPw(e.target.value)}
                  placeholder="নতুন পাসওয়ার্ড (৮+ অক্ষর)"
                  className="px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-xs text-white"
                />
                <button type="submit" className="px-4 py-2 bg-[#C49336] text-[#090E1A] text-xs font-bold rounded-lg">
                  পাসওয়ার্ড আপডেট করুন
                </button>
              </form>
            </div>

            {currentUser.role === "Owner" && Array.isArray(adminDb.users) && adminDb.users.length > 0 && (
              <div className="erp-glass-card rounded-2xl p-6 space-y-4">
                <div>
                  <h3 className="text-base font-bold text-[#D6AE55]">ইউজার অনুমতি (RBAC) ও স্টাফ পাসওয়ার্ড রিসেট</h3>
                  <p className="text-xs text-[#A7B2C7]">শুধুমাত্র মালিক স্টাফদের রোল, সক্রিয় অবস্থা এবং পাসওয়ার্ড নিয়ন্ত্রণ করতে পারবেন।</p>
                </div>
                {userAdminMsg && <div className="text-xs text-emerald-300 font-semibold">{userAdminMsg}</div>}
                <div className="space-y-3 text-xs">
                  {adminDb.users.map((u: any) => (
                    <div key={u.id} className="bg-[#080E1C] p-3.5 rounded-xl border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-white">{u.name} · <span className="font-mono-tabular text-[#D6AE55]">{u.phone}</span></div>
                        <div className="text-[#A7B2C7]">{u.id} · Status: {u.active !== false ? "Active" : "Suspended"}</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={u.role}
                          onChange={(e) => handleUpdateUserRoleOrActive(u.id, { role: e.target.value })}
                          className="min-h-[38px] px-2.5 bg-[#121B30] border border-white/15 rounded-lg text-white"
                        >
                          {["Owner", "Manager", "Accountant", "Project Supervisor", "Permanent Employee"].map((r) => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleUpdateUserRoleOrActive(u.id, { active: u.active === false })}
                          className={`min-h-[38px] px-3 rounded-lg font-semibold ${
                            u.active !== false ? "bg-amber-950 text-amber-200 border border-amber-500/40" : "bg-emerald-800 text-white"
                          }`}
                        >
                          {u.active !== false ? "স্থগিত" : "সক্রিয়"}
                        </button>
                        <input
                          type="password"
                          value={staffResetPw[u.id] || ""}
                          onChange={(e) => setStaffResetPw((p) => ({ ...p, [u.id]: e.target.value }))}
                          placeholder="নতুন পাসওয়ার্ড (৮+)"
                          className="min-h-[38px] w-36 px-2.5 bg-[#121B30] border border-white/15 rounded-lg text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleResetStaffPassword(u.id)}
                          className="min-h-[38px] px-3 bg-[#D6AE55] text-[#080E1C] font-bold rounded-lg"
                        >
                          রিসেট
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="erp-glass-card rounded-2xl p-6 space-y-3">
              <h3 className="text-base font-bold text-white">অডিট লগ (Audit Trail)</h3>
              {adminDb.auditLogs.length === 0 ? (
                <p className="text-xs text-slate-400">শুধুমাত্র Owner সম্পূর্ণ অডিট লগ দেখতে পারবেন।</p>
              ) : (
                adminDb.auditLogs.map((log: any) => (
                  <div key={log.id} className="flex justify-between text-xs border-b border-white/5 pb-2">
                    <div>
                      <span className="font-bold text-[#D6AE55]">{log.user} ({log.role}):</span>{" "}
                      <span className="text-slate-200">{log.action} — {log.details}</span>
                    </div>
                    <span className="font-mono-tabular text-slate-400">{log.timestamp}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {adminTab === "catalog_cms" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-white">ওয়েবসাইট ক্যাটালগ ও লাইভ কনটেন্ট কন্ট্রোল (CMS)</h2>
                <p className="text-xs text-slate-300">
                  এখান থেকে (অথবা ভয়েস এজেন্টের মাধ্যমে) পাবলিক ক্যাটালগে নতুন ডিজাইন/ছবি আপলোড, কভার স্লাইড, লেখা ও রেট পরিবর্তন করুন।
                </p>
              </div>
              <a
                href="/catalog"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-[#102B4E] hover:bg-[#173B6B] border border-[#D9B66F]/40 text-xs font-bold text-white rounded-lg inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#D9B66F]" />
                <span>পাবলিক ক্যাটালগ দেখুন (/catalog)</span>
              </a>
            </div>

            {cmsMsg && (
              <div className="p-3 bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-xs font-semibold rounded-lg">
                {cmsMsg}
              </div>
            )}

            {/* 1. ADD / EDIT CATALOG ITEM */}
            <div className="surface-multilayer border border-[#D9B66F]/30 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-base font-bold text-[#D9B66F]">
                  {editingCatalogId ? `ডিজাইন এডিট করুন (${editingCatalogId})` : "নতুন ডিজাইন ক্যাটালগে যোগ করুন"}
                </h3>
                {editingCatalogId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatalogId("");
                      setCatTitleBn("");
                      setCatTitleEn("");
                      setCatSuggestionBn("");
                    }}
                    className="text-xs text-slate-300 hover:text-white"
                  >
                    নতুন ফর্ম খুলুন
                  </button>
                )}
              </div>

              <form onSubmit={saveCatalogItem} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-slate-300 mb-1">ডিজাইনের নাম (বাংলা) *</label>
                  <input
                    type="text"
                    required
                    value={catTitleBn}
                    onChange={e => setCatTitleBn(e.target.value)}
                    placeholder="যেমন: আধুনিক অ্যান্টি-স্কিড মাস্টার ওয়াশরুম"
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">Title (English)</label>
                  <input
                    type="text"
                    value={catTitleEn}
                    onChange={e => setCatTitleEn(e.target.value)}
                    placeholder="Modern Anti-Skid Master Washroom"
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">ক্যাটাগরি (Category)</label>
                  <select
                    value={catCategory}
                    onChange={e => setCatCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
                  >
                    <option value="Washroom">Washroom (ওয়াশরুম ও বাথরুম)</option>
                    <option value="Living/Dining">Living/Dining (ড্রয়িং ও ডাইনিং)</option>
                    <option value="Kitchen & Balcony">Kitchen & Balcony (কিচেন ও ব্যালকনি)</option>
                    <option value="Staircase">Staircase (সিঁড়ি ও লবি)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">রুম / ব্যবহার (Room Type)</label>
                  <input
                    type="text"
                    value={catRoomType}
                    onChange={e => setCatRoomType(e.target.value)}
                    placeholder="বাথরুম / ওয়াশরুম"
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">টাইলস সাইজ (Size)</label>
                  <input
                    type="text"
                    value={catTileSize}
                    onChange={e => setCatTileSize(e.target.value)}
                    placeholder="600×600 mm / 300×600 mm"
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">ফিনিশ ও গ্রেড (Finish)</label>
                  <input
                    type="text"
                    value={catFinish}
                    onChange={e => setCatFinish(e.target.value)}
                    placeholder="Anti-Skid Matte + Glossy Wall"
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">ম্যাটেরিয়াল ব্র্যান্ড/গ্রেড</label>
                  <input
                    type="text"
                    value={catMaterialGrade}
                    onChange={e => setCatMaterialGrade(e.target.value)}
                    placeholder="RAK / DBL / Akij Porcelain"
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">আনুমানিক দর (৳ / বর্গফুট)</label>
                  <input
                    type="number"
                    min={0}
                    value={catPricePerSqFt}
                    onChange={e => setCatPricePerSqFt(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">হাই-রেজুলেশন ছবি আপলোড বা পাথ</label>
                  <div className="flex items-center gap-2">
                    <label className="px-3 py-2 bg-[#102B4E] hover:bg-[#173B6B] text-white rounded-lg cursor-pointer border border-[#D9B66F]/40 inline-flex items-center gap-1.5 shrink-0">
                      <ImagePlus className="w-3.5 h-3.5 text-[#D9B66F]" />
                      <span>{catUploading ? "আপলোড হচ্ছে..." : "ছবি আপলোড"}</span>
                      <input type="file" accept="image/*" onChange={handleCatalogFileChange} className="hidden" />
                    </label>
                    <input
                      type="text"
                      value={catImageUrl}
                      onChange={e => setCatImageUrl(e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-2 bg-[#091120] border border-white/15 rounded-lg text-[11px] text-slate-300 font-mono-tabular"
                    />
                  </div>
                </div>
                <div className="md:col-span-2 lg:col-span-3">
                  <label className="block text-slate-300 mb-1">বাংলাদেশি আবহাওয়া ও নির্মাণ পরামর্শ (Architectural Suggestion)</label>
                  <textarea
                    rows={2}
                    value={catSuggestionBn}
                    onChange={e => setCatSuggestionBn(e.target.value)}
                    placeholder="যেমন: ওয়াশরুমে কখনো গ্লসি ফ্লোর টাইলস ব্যবহার করবেন না — ম্যাট অ্যান্টি-স্কিড ফ্লোর ও ইপক্সি গ্রাউট ব্যবহার করুন।"
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <div className="md:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {catImageUrl && (
                      <img src={catImageUrl} alt="Preview" className="w-16 h-12 object-cover rounded border border-[#C49336]/50" />
                    )}
                    <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300">
                      <input
                        type="checkbox"
                        checked={catFeatured}
                        onChange={e => setCatFeatured(e.target.checked)}
                        className="accent-[#C49336]"
                      />
                      <span>হোমপেজে হাইলাইট করুন (Featured)</span>
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={cmsSaving || catUploading}
                    className="px-5 py-2.5 bg-[#C49336] hover:bg-[#D9B66F] disabled:opacity-50 text-[#090E1A] font-bold rounded-lg"
                  >
                    {editingCatalogId ? "ডিজাইন আপডেট করুন" : "ক্যাটালগে প্রকাশ করুন"}
                  </button>
                </div>
              </form>
            </div>

            {/* 2. EXISTING CATALOG LIST */}
            <div className="surface-multilayer border border-white/10 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-bold text-white">প্রকাশিত ক্যাটালগ ডিজাইন ({(adminDb.catalog || []).length}টি)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(adminDb.catalog || []).map((item: any) => (
                  <div key={item.id} className="bg-[#091120] border border-white/10 rounded-xl overflow-hidden flex flex-col">
                    <div className="relative h-40 bg-black">
                      <img src={item.imageUrl} alt={item.titleBn} className="w-full h-full object-cover" />
                      <span className="absolute top-2 left-2 px-2 py-0.5 text-[10px] font-bold bg-[#091120]/90 text-[#D9B66F] border border-[#D9B66F]/40 rounded">
                        {item.id} · {item.category}
                      </span>
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="font-bold text-white">{item.titleBn}</div>
                        <div className="text-slate-400">{item.tileSize} · ৳{item.pricePerSqFt}/বর্গফুট</div>
                        <p className="text-[11px] text-slate-300 line-clamp-2">{item.suggestionBn}</p>
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() => editCatalogItem(item)}
                          className="px-2.5 py-1 bg-[#102B4E] hover:bg-[#173B6B] text-white rounded inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3 text-[#D9B66F]" />
                          <span>এডিট</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCatalogItem(item.id)}
                          className="px-2.5 py-1 bg-red-950/70 hover:bg-red-900 text-red-200 rounded inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>মুছুন</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. WEBSITE TEXTS + COVER SHOWCASE SLIDES + SERVICE RATES */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form onSubmit={saveSiteTexts} className="surface-multilayer border border-white/10 rounded-xl p-6 space-y-3 text-xs">
                <h3 className="text-base font-bold text-[#D9B66F]">হোমপেজ ও নীতিমালা কনটেন্ট এডিট</h3>
                <div>
                  <label className="block text-slate-300 mb-1">হিরো শিরোনাম (বাংলা)</label>
                  <input
                    type="text"
                    value={cmsHeroTitleBn}
                    onChange={e => setCmsHeroTitleBn(e.target.value)}
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">ট্যাগলাইন</label>
                  <input
                    type="text"
                    value={cmsHeroTaglineBn}
                    onChange={e => setCmsHeroTaglineBn(e.target.value)}
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">আমাদের অঙ্গীকার / সততা শিরোনাম</label>
                  <input
                    type="text"
                    value={cmsEthosHeadlineBn}
                    onChange={e => setCmsEthosHeadlineBn(e.target.value)}
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">বিস্তারিত বার্তা</label>
                  <textarea
                    rows={3}
                    value={cmsEthosBodyBn}
                    onChange={e => setCmsEthosBodyBn(e.target.value)}
                    className="w-full px-3 py-2 bg-[#091120] border border-white/15 rounded-lg text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={cmsSaving}
                  className="px-4 py-2 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] font-bold rounded-lg"
                >
                  ওয়েবসাইট লেখা সংরক্ষণ করুন
                </button>
              </form>

              <div className="surface-multilayer border border-white/10 rounded-xl p-6 space-y-4 text-xs">
                <h3 className="text-base font-bold text-[#D9B66F]">কভার শোকেস ছবি ও সার্ভিস রেট</h3>

                <form onSubmit={addCoverShowcaseSlide} className="space-y-2.5 bg-[#091120] p-3.5 rounded-lg border border-white/10">
                  <div className="font-semibold text-white">হোমপেজ কভার ভিডিও রিল-এ নতুন ছবি যুক্ত করুন</div>
                  <div className="flex items-center gap-2">
                    <label className="px-3 py-1.5 bg-[#102B4E] hover:bg-[#173B6B] text-white rounded cursor-pointer border border-[#D9B66F]/40 inline-flex items-center gap-1.5">
                      <ImagePlus className="w-3.5 h-3.5 text-[#D9B66F]" />
                      <span>{slideUploading ? "আপলোড হচ্ছে..." : "ছবি নির্বাচন"}</span>
                      <input type="file" accept="image/*" onChange={handleSlideFileChange} className="hidden" />
                    </label>
                    {newSlideSrc && (
                      <img src={newSlideSrc} alt="New Slide" className="w-12 h-9 object-cover rounded border border-[#C49336]" />
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    value={newSlideTitleBn}
                    onChange={e => setNewSlideTitleBn(e.target.value)}
                    placeholder="স্লাইড শিরোনাম (যেমন: ফরিদপুর টাওয়ার ফ্লোরিং)"
                    className="w-full px-2.5 py-1.5 bg-[#0E182B] border border-white/15 rounded text-white"
                  />
                  <input
                    type="text"
                    value={newSlideCaptionBn}
                    onChange={e => setNewSlideCaptionBn(e.target.value)}
                    placeholder="সংক্ষিপ্ত ক্যাপশন..."
                    className="w-full px-2.5 py-1.5 bg-[#0E182B] border border-white/15 rounded text-white"
                  />
                  <button
                    type="submit"
                    disabled={!newSlideSrc || cmsSaving}
                    className="px-3.5 py-1.5 bg-[#C49336] disabled:opacity-50 text-[#090E1A] font-bold rounded"
                  >
                    কভারে যোগ করুন
                  </button>
                </form>

                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {(adminDb.siteContent?.reelScenes || REEL_SCENES).map((sc: any, i: number) => (
                    <div key={i} className="flex items-center justify-between gap-2 bg-[#091120] px-2.5 py-1.5 rounded border border-white/5">
                      <div className="flex items-center gap-2 min-w-0">
                        <img src={sc.src} alt="" className="w-8 h-6 object-cover rounded shrink-0" />
                        <span className="truncate text-slate-200">{sc.titleBn}</span>
                      </div>
                      <button type="button" onClick={() => removeCoverSlide(i)} className="text-red-300 hover:text-red-200">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="border-t border-white/10 pt-3 space-y-2">
                  <div className="font-semibold text-white">লাইভ রেট কার্ড আপডেট (৳ / বর্গফুট)</div>
                  {(adminDb.rates || []).map((r: any) => (
                    <div key={r.category} className="flex items-center justify-between gap-2 bg-[#091120] p-2 rounded border border-white/5">
                      <span className="text-slate-200 truncate">{r.category}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          value={rateDrafts[r.category] ?? r.rate}
                          onChange={e => setRateDrafts(prev => ({ ...prev, [r.category]: Number(e.target.value) || 0 }))}
                          className="w-20 px-2 py-1 bg-[#0E182B] border border-white/15 rounded text-white font-mono-tabular text-right"
                        />
                        <button
                          type="button"
                          onClick={() => saveServiceRate(r.category)}
                          className="px-2.5 py-1 bg-[#C49336] text-[#090E1A] font-bold rounded"
                        >
                          সেভ
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ANDROID THUMB-FRIENDLY FIXED BOTTOM NAVIGATION */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 pb-safe bg-[#080E1C]/95 backdrop-blur-xl border-t border-[#D6AE55]/30 px-2 pt-1.5 flex items-center justify-around">
        {[
          { id: "overview", label: "ওভারভিউ", icon: Layers },
          { id: "projects", label: "প্রজেক্ট", icon: Building2 },
          { id: "ai", label: "AI সেন্টার", icon: Bot },
          { id: "inventory", label: "ইনভেন্টরি", icon: Package },
        ].map((item) => {
          const active = adminTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectErpTab(item.id)}
              className={`min-h-[46px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold ${
                active ? "text-[#D6AE55]" : "text-[#A7B2C7]"
              }`}
            >
              <item.icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="min-h-[46px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold text-[#A7B2C7]"
        >
          <Menu className="w-4 h-4" />
          <span>সকল মডিউল</span>
        </button>
      </nav>

      {/* ANDROID COMPACT AI LIVE WORKSPACE + VOICE LAUNCHER */}
      {!voiceDockOpen && (
        <CompactAiWorkspace
          open={workspaceOpen}
          onToggleOpen={() => setWorkspaceOpen((o) => !o)}
          screenContext={screenContext}
          steps={workspaceSteps}
          history={workspaceHistory}
          busy={workspaceBusy}
          errorText={workspaceError}
          pendingConfirm={pendingConfirmAction}
          onSendCommand={sendCompactWorkspaceCommand}
          onConfirmAction={handleConfirmPendingAction}
          onCancelConfirm={() => setPendingConfirmAction(null)}
          onActivateLiveVoice={activateVoiceAgent}
          voiceLiveActive={voiceDockOpen}
          onNavigateTab={selectErpTab}
          onResetWorkspace={() => {
            setWorkspaceError("");
            setWorkspaceSteps([]);
            setPendingConfirmAction(null);
          }}
        />
      )}

      <LiveVoiceOrbHUD
        open={voiceDockOpen}
        onClose={() => {
          activeAudioRef.current?.pause?.();
          window.speechSynthesis?.cancel?.();
          setVoiceListening(false);
          setVoiceDockOpen(false);
        }}
        authToken={authToken}
        activeTab={adminTab}
        screenContext={screenContext}
        pendingVoiceImageUrl={pendingVoiceImageUrl}
        onClearPendingImage={() => setPendingVoiceImageUrl("")}
        onVoiceImageSelect={handleVoiceImageSelect}
        voiceImageUploading={voiceImageUploading}
        onUiAction={applyLiveUiAction}
        onFallbackTextCommand={sendVoiceCommand}
        pendingConfirm={pendingConfirmAction}
        onConfirmAction={handleConfirmPendingAction}
        onCancelConfirm={() => setPendingConfirmAction(null)}
        messages={voiceMessages}
        setMessages={setVoiceMessages}
        fallbackThinking={voiceThinking}
        fallbackSpeaking={voiceSpeaking}
        muted={voiceMuted}
        onOpenPdfExport={openPdfExport}
        onToggleMute={() => {
          setVoiceMuted(m => !m);
          if (!voiceMuted) {
            activeAudioRef.current?.pause?.();
            window.speechSynthesis?.cancel?.();
          }
        }}
      />

      {/* UNIVERSAL BRANDED PDF EXPORT MODAL & PRINT SHEET */}
      {pdfExportData && (
        <div className="fixed inset-0 z-[70] bg-black/80 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div id="letterhead-sheet-container" className="relative print-only-sheet bg-white text-slate-900 rounded-2xl max-w-4xl w-full p-4 sm:p-6 md:p-8 max-h-[96vh] overflow-y-auto print:max-h-none print:overflow-visible shadow-2xl space-y-5 sm:space-y-6">
            {/* Background Branding Watermark */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.06] z-0">
              <img src={OFFICIAL_LOGO} alt="" className="w-[320px] sm:w-[420px] h-[320px] sm:h-[420px] object-contain select-none" />
            </div>

            <div className="no-print relative z-10 flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 pb-4">
              <div className="text-sm font-bold text-[#102B4E]">অফিসিয়াল লেটারহেড ও প্রিভিউ</div>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  disabled={dispatchingReport}
                  onClick={() => dispatchReportViaTelegramAndEmail()}
                  className="min-h-[38px] px-3 sm:px-4 py-2 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 shadow disabled:opacity-50 transition-all"
                  title="টেলিগ্রাম ও ইমেইল (rdiswk3@gmail.com)-এ এই রিপোর্টটি সরাসরি পাঠিয়ে দিন"
                >
                  <Send className={`w-3.5 h-3.5 ${dispatchingReport ? "animate-pulse" : ""}`} />
                  <span>{dispatchingReport ? "পাঠানো হচ্ছে..." : "📲 টেলিগ্রাম ও ইমেইলে পাঠান"}</span>
                </button>
                <button
                  type="button"
                  onClick={downloadPdfReportPng}
                  className="min-h-[38px] px-3 sm:px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5 shadow"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>সেভ PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[38px] px-3 sm:px-4 py-2 bg-[#102B4E] hover:bg-[#173B6B] text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>প্রিন্ট / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={downloadPdfReportHtml}
                  className="min-h-[38px] px-3 sm:px-4 py-2 bg-[#C49336] hover:bg-[#D9B66F] text-[#090E1A] text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ডাউনলোড (.html)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPdfExportData(null)}
                  className="min-h-[38px] px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>

            {dispatchNotification && (
              <div
                className={`no-print relative z-10 p-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 shadow-sm ${
                  dispatchNotification.type === "success"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-300"
                    : "bg-red-50 text-red-800 border border-red-300"
                }`}
              >
                <span>{dispatchNotification.text}</span>
                <button
                  type="button"
                  onClick={() => setDispatchNotification(null)}
                  className="text-xs opacity-70 hover:opacity-100 font-bold"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Official Letterhead Header */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#C49336] pb-4">
              <div className="flex items-center gap-3">
                <img src={OFFICIAL_LOGO} alt="Logo" className="w-14 h-14 object-contain rounded-lg bg-[#140A12] p-1 border border-[#C49336]" />
                <div>
                  <h2 className="text-xl font-bold text-[#102B4E]">রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস</h2>
                  <p className="text-xs text-slate-600">অম্বিকাপুর, ফরিদপুর, বাংলাদেশ · মোবাইল: +8801721942124 · ডিজাইন • নির্মাণ • স্থায়িত্ব</p>
                </div>
              </div>
              <div className="text-right text-xs text-slate-500">
                <div className="font-bold text-slate-800">{pdfExportData.title}</div>
                <div>{pdfExportData.generatedAt}</div>
              </div>
            </div>

            <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {pdfExportData.kpis.map((k, idx) => (
                <div key={idx} className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                  <div className="text-[11px] text-slate-500">{k.label}</div>
                  <div className="text-base font-bold text-[#102B4E] font-mono-tabular mt-0.5">{k.value}</div>
                </div>
              ))}
            </div>

            <div className="relative z-10 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-[#102B4E] text-white">
                    {pdfExportData.columns.map((col, idx) => (
                      <th key={idx} className="px-3 py-2 border border-slate-300 font-semibold">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pdfExportData.rows.map((row, rIdx) => (
                    <tr key={rIdx} className={rIdx % 2 === 0 ? "bg-white" : "bg-slate-50"}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 border border-slate-300 text-slate-800">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pdfExportData.summaryNote && (
              <div className="relative z-10 p-3.5 rounded-lg bg-amber-50 border border-[#C49336]/50 text-xs text-slate-800">
                <strong className="text-[#102B4E]">ভয়েস / নির্বাহী নোট:</strong> {pdfExportData.summaryNote}
              </div>
            )}

            <div className="relative z-10 pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-[11px] text-slate-600">
              <div className="space-y-1">
                <div>প্রস্তুতকারী: <strong className="text-slate-900">{currentUser.name} ({currentUser.role})</strong></div>
                <div>স্বত্বাধিকারী ও সিইও: <strong className="text-slate-900">মোঃ রশিদ আহমেদ (+8801721942124)</strong></div>
                <div className="text-emerald-700 font-mono-tabular font-bold">ডকুমেন্ট সিরিয়াল নং: RT-DOC-{Date.now().toString().slice(-8)} · ফায়ারওয়াল ভেরিফায়েড</div>
              </div>
              <div className="flex items-center gap-3 bg-slate-50 border border-slate-300 p-2.5 rounded-xl shadow-sm">
                <div className="w-14 h-14 bg-white p-1 border border-slate-300 rounded-lg flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 24 24" fill="currentColor" className="w-full h-full text-[#102B4E]">
                    <path d="M2 2h8v8H2V2zm2 2v4h4V4H4zm10-2h8v8h-8V2zm2 2v4h4V4h-4zM2 14h8v8H2v-8zm2 2v4h4v-4H4zm12-2h2v2h-2v-2zm4 0h2v2h-2v-2zm-4 4h2v2h-2v-2zm4 0h2v2h-2v-2zm-2 2h2v2h-2v-2z" />
                  </svg>
                </div>
                <div className="text-[10px] leading-tight text-slate-700">
                  <div className="font-bold text-[#102B4E]">অফিসিয়াল QR ভেরিফিকেশন</div>
                  <div>রশিদ টাইলস ERP ও সিকিউরিটি</div>
                  <div className="text-[#C49336] font-mono">SCAN TO VERIFY</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
