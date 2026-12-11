import "dotenv/config";
import http from "http";
import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Type, Modality, type FunctionDeclaration, type LiveServerMessage } from "@google/genai";
import QRCode from "qrcode";

const DEFAULT_OWNER_PHOTO = "/assets/aistudio/file_000000009100821180f0187881aef125_356de7fc.png";
const OWNER_PHONE_DEFAULT = "+8801721942124";
const OWNER_WHATSAPP_DEFAULT = "8801721942124";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ==========================================
// PRODUCTION DOMAIN, CANONICAL HOST & CORS
// ==========================================
const FREE_AI_STUDIO_URL = "https://ais-pre-lxu2d3mahgvg2tn575fses-258896307359.asia-southeast1.run.app";
const APP_BASE_URL = (process.env.APP_BASE_URL || FREE_AI_STUDIO_URL).replace(/\/+$/, "");
const CANONICAL_HOST = (
  process.env.CANONICAL_HOST ||
  (() => {
    try {
      return new URL(APP_BASE_URL).host;
    } catch {
      return "ais-pre-lxu2d3mahgvg2tn575fses-258896307359.asia-southeast1.run.app";
    }
  })()
).toLowerCase();
const APEX_HOST = "rashid-tails.com";
const PREVIEW_ORIGIN = "https://rashid-tiles.ai.studio";
const OAUTH_REDIRECT_URI = `${APP_BASE_URL}/__/auth/handler`;
const AUTHORIZED_DOMAINS = [CANONICAL_HOST, APEX_HOST, "rashid-tiles.ai.studio"];
const ALLOWED_CORS_ORIGINS = new Set<string>([
  APP_BASE_URL,
  "https://www.rashid-tails.com",
  PREVIEW_ORIGIN,
  FREE_AI_STUDIO_URL,
]);

function getEffectiveBaseUrl(req?: express.Request): string {
  if (req) {
    const proto = req.headers["x-forwarded-proto"] || req.protocol || "https";
    const host = extractRequestHostname(req);
    if (host && (host.includes(".run.app") || host.includes(".ai.studio") || host.includes(".workers.dev"))) {
      return `${proto}://${host}`;
    }
  }
  return APP_BASE_URL;
}

function extractRequestHostname(req: express.Request): string {
  const rawHost = String(req.headers["x-forwarded-host"] || req.headers.host || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  return rawHost.split(":")[0];
}

const app = express();
app.set("trust proxy", true);

// 1. Security Headers & HSTS
app.use((req, res, next) => {
  if (process.env.FORCE_HTTPS === "true" || process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

// 2. 301 Permanent Redirect from apex (rashid-tails.com) to canonical (https://www.rashid-tails.com) preserving path & query
app.use((req, res, next) => {
  const hostname = extractRequestHostname(req);
  if (hostname === APEX_HOST) {
    const proto = req.headers["x-forwarded-proto"] || "https";
    return res.redirect(301, `${APP_BASE_URL}${req.originalUrl}`);
  }
  next();
});

// 3. CORS Middleware: allow custom domain, run.app, workers.dev, and ai.studio
app.use((req, res, next) => {
  const origin = req.headers.origin;
  res.setHeader("Vary", "Origin");
  let originHost = "";
  if (origin) {
    try {
      originHost = new URL(origin).hostname.toLowerCase();
    } catch {
      originHost = "";
    }
  }
  const reqHost = extractRequestHostname(req);
  const isAllowedOrigin =
    (origin && ALLOWED_CORS_ORIGINS.has(origin)) ||
    (originHost && (originHost === reqHost || originHost.endsWith(".run.app") || originHost.endsWith(".workers.dev") || originHost.endsWith(".ai.studio")));

  if (origin && isAllowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }
  } else if (origin) {
    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }
  }
  next();
});

// 4. Helper for setting production cookies with Domain=.rashid-tails.com, Secure, SameSite=Lax
function setAuthCookie(res: express.Response, name: string, value: string, maxAgeMs = 12 * 60 * 60 * 1000) {
  const cookieDomain = process.env.COOKIE_DOMAIN || ".rashid-tails.com";
  const isProd = process.env.NODE_ENV === "production";
  res.cookie(name, value, {
    maxAge: maxAgeMs,
    httpOnly: true,
    secure: isProd || process.env.FORCE_HTTPS === "true",
    sameSite: "lax",
    domain: cookieDomain,
    path: "/",
  });
}

app.use(express.json({ limit: "25mb" }));

const UPLOADS_DIR = path.resolve(__dirname, "uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
app.use("/uploads", express.static(UPLOADS_DIR, { maxAge: "7d" }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

function normalizePhone(val: string): string {
  const digits = String(val || "").replace(/[^0-9]/g, "");
  if (digits.startsWith("880") && digits.length === 13) {
    return digits.slice(2); // "01721942124"
  }
  if (digits.length === 10 && digits.startsWith("1")) {
    return `0${digits}`;
  }
  return digits;
}

const DB_PATH = path.resolve(__dirname, "database.json");

function hashPassword(password: string, existingSalt?: string): string {
  const salt = existingSalt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

let runtimeAuthSecret = process.env.AUTH_SECRET || "";
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const revokedTokens = new Set<string>();

function createSessionToken(user: { id: string; email: string; role: string; name: string }, secret: string): string {
  const payload = {
    uid: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    jti: crypto.randomBytes(8).toString("hex"),
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string, secret: string): any | null {
  try {
    if (!token || revokedTokens.has(token)) return null;
    const [encoded, sig] = token.split(".");
    if (!encoded || !sig) return null;
    const expectedSig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
    if (sig.length !== expectedSig.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

const initialSeedPass = process.env.INITIAL_ADMIN_PASSWORD || "Rashid@2026";

const defaultDb = {
  authSecret: crypto.randomBytes(32).toString("hex"),
  customAdminSlug: "rt-admin",
  ownerProfile: {
    nameBn: "মোঃ রশিদ আহমেদ",
    nameEn: "Md. Rashid Ahmed",
    designationBn: "প্রতিষ্ঠাতা ও স্বত্বাধিকারী",
    designationEn: "Founder & Proprietor",
    companyBn: "রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস",
    companyEn: "Rashid Tiles & Flooring Solutions",
    phone: OWNER_PHONE_DEFAULT,
    whatsapp: OWNER_WHATSAPP_DEFAULT,
    email: "info@rashidtiles.com",
    address: "অম্বিকাপুর, ফরিদপুর, বাংলাদেশ",
    bioBn: "বহুতল আবাসিক ও বাণিজ্যিক ভবনে সিরামিক টাইলস, মার্বেল ও গ্রানাইট ফিনিশিং কাজে দীর্ঘদিনের অভিজ্ঞতা ও শতভাগ স্বচ্ছ সাবকন্ট্রাক্ট সেবা। আমাদের কাজ ও সততাই আমাদের একমাত্র ভরসা।",
    bioEn: "Trusted multi-storey tile, marble, and granite finishing subcontractor in Faridpur, Bangladesh. Our workmanship and integrity are our sole foundation.",
    photoUrl: DEFAULT_OWNER_PHOTO,
    profileSlug: "rashid",
  },
  users: [
    { id: "u1", name: "Rashid Ahmed", email: "owner@rashidtiles.com", role: "Owner", phone: OWNER_PHONE_DEFAULT, active: true, passwordHash: hashPassword(initialSeedPass) },
    { id: "u2", name: "Aminul Islam", email: "manager@rashidtiles.com", role: "Manager", phone: "+8801722334455", active: true, passwordHash: hashPassword(initialSeedPass) },
    { id: "u3", name: "Rafiqul Hossain", email: "accountant@rashidtiles.com", role: "Accountant", phone: "+8801733445566", active: true, passwordHash: hashPassword(initialSeedPass) },
    { id: "u4", name: "Jahangir Alam", email: "supervisor@rashidtiles.com", role: "Project Supervisor", phone: "+8801744556677", active: true, passwordHash: hashPassword(initialSeedPass) },
    { id: "u5", name: "Kamal Hossain", email: "employee@rashidtiles.com", role: "Permanent Employee", phone: "+8801755667788", active: true, passwordHash: hashPassword(initialSeedPass) },
  ],
  employees: [
    { id: "EMP-101", name: "Kamal Hossain", phone: "+8801755667788", address: "Ambikapur, Faridpur", category: "Skilled Tile Worker", designation: "Master Tile Setter", salaryType: "Monthly", salaryAmount: 25000, assignedProject: "PRJ-001", status: "Active", joiningDate: "2024-01-15" },
    { id: "EMP-102", name: "Belal Sheikh", phone: "+8801766778899", address: "Goalchamand, Faridpur", category: "Skilled Tile Worker", designation: "Marble Specialist", salaryType: "Daily", salaryAmount: 850, assignedProject: "PRJ-001", status: "Active", joiningDate: "2024-02-10" },
    { id: "EMP-103", name: "Faruk Ahmed", phone: "+8801777889900", address: "Alipur, Faridpur", category: "Supervisor", designation: "Site Supervisor", salaryType: "Monthly", salaryAmount: 30000, assignedProject: "PRJ-002", status: "Active", joiningDate: "2023-11-01" },
    { id: "EMP-104", name: "Jamal Mia", phone: "+8801788990011", address: "Jhilortuli, Faridpur", category: "Helper", designation: "Tile Helper", salaryType: "Daily", salaryAmount: 550, assignedProject: "PRJ-002", status: "Active", joiningDate: "2024-03-01" },
  ],
  projects: [
    {
      id: "PRJ-001",
      name: "রশিদ গ্র্যান্ড টাওয়ার (Rashid Grand Tower)",
      clientName: "Dr. Nazmul Hasan",
      clientPhone: "+8801811223344",
      address: "Haziganj, Faridpur",
      floorsCount: 6,
      contractedArea: 18000,
      startDate: "2024-01-10",
      expectedEndDate: "2025-06-30",
      contractAmount: 4500000,
      manager: "Aminul Islam",
      supervisor: "Jahangir Alam",
      status: "In Progress",
      floors: [
        { floorNum: 1, area: 3000, tilesStatus: "Completed", marbleStatus: "Completed", graniteStatus: "In Progress", completedArea: 2800 },
        { floorNum: 2, area: 3000, tilesStatus: "Completed", marbleStatus: "In Progress", graniteStatus: "Pending", completedArea: 2200 },
        { floorNum: 3, area: 3000, tilesStatus: "In Progress", marbleStatus: "Pending", graniteStatus: "Pending", completedArea: 1500 },
        { floorNum: 4, area: 3000, tilesStatus: "Pending", marbleStatus: "Pending", graniteStatus: "Pending", completedArea: 0 },
        { floorNum: 5, area: 3000, tilesStatus: "Pending", marbleStatus: "Pending", graniteStatus: "Pending", completedArea: 0 },
        { floorNum: 6, area: 3000, tilesStatus: "Pending", marbleStatus: "Pending", graniteStatus: "Pending", completedArea: 0 }
      ]
    },
    {
      id: "PRJ-002",
      name: "ফরিদপুর ট্রেড সেন্টার (Faridpur Trade Center)",
      clientName: "Alhaj Mofizur Rahman",
      clientPhone: "+8801911223344",
      address: "Station Road, Faridpur",
      floorsCount: 4,
      contractedArea: 12000,
      startDate: "2024-03-01",
      expectedEndDate: "2025-02-28",
      contractAmount: 3200000,
      manager: "Aminul Islam",
      supervisor: "Faruk Ahmed",
      status: "In Progress",
      floors: [
        { floorNum: 1, area: 3000, tilesStatus: "Completed", marbleStatus: "Completed", graniteStatus: "Completed", completedArea: 3000 },
        { floorNum: 2, area: 3000, tilesStatus: "Completed", marbleStatus: "In Progress", graniteStatus: "Pending", completedArea: 2500 },
        { floorNum: 3, area: 3000, tilesStatus: "In Progress", marbleStatus: "Pending", graniteStatus: "Pending", completedArea: 1000 },
        { floorNum: 4, area: 3000, tilesStatus: "Pending", marbleStatus: "Pending", graniteStatus: "Pending", completedArea: 0 }
      ]
    },
    {
      id: "PRJ-003",
      name: "অম্বিকাপুর লাক্সারি ভিলা (Ambikapur Luxury Villa)",
      clientName: "Barrister Anisur Rahman",
      clientPhone: "+8801611223344",
      address: "Ambikapur, Faridpur",
      floorsCount: 2,
      contractedArea: 5000,
      startDate: "2024-05-10",
      expectedEndDate: "2024-11-30",
      contractAmount: 1500000,
      manager: "Aminul Islam",
      supervisor: "Jahangir Alam",
      status: "Completed",
      floors: [
        { floorNum: 1, area: 2500, tilesStatus: "Completed", marbleStatus: "Completed", graniteStatus: "Completed", completedArea: 2500 },
        { floorNum: 2, area: 2500, tilesStatus: "Completed", marbleStatus: "Completed", graniteStatus: "Completed", completedArea: 2500 }
      ]
    }
  ],
  attendance: [
    { id: "ATT-1", date: "2026-12-09", employeeId: "EMP-101", employeeName: "Kamal Hossain", projectId: "PRJ-001", status: "Present", supervisor: "Jahangir Alam" },
    { id: "ATT-2", date: "2026-12-09", employeeId: "EMP-102", employeeName: "Belal Sheikh", projectId: "PRJ-001", status: "Present", supervisor: "Jahangir Alam" },
    { id: "ATT-3", date: "2026-12-09", employeeId: "EMP-103", employeeName: "Faruk Ahmed", projectId: "PRJ-002", status: "Present", supervisor: "Faruk Ahmed" },
    { id: "ATT-4", date: "2026-12-09", employeeId: "EMP-104", employeeName: "Jamal Mia", projectId: "PRJ-002", status: "Present", supervisor: "Faruk Ahmed" }
  ],
  payroll: [
    { id: "PAY-1", month: "November 2026", employeeId: "EMP-101", employeeName: "Kamal Hossain", baseSalary: 25000, bonus: 2000, deductions: 500, netSalary: 26500, status: "Approved", paidDate: "2025-12-01" },
    { id: "PAY-2", month: "November 2026", employeeId: "EMP-102", employeeName: "Belal Sheikh", baseSalary: 22000, bonus: 1500, deductions: 0, netSalary: 23500, status: "Approved", paidDate: "2025-12-01" },
    { id: "PAY-3", month: "December 2026", employeeId: "EMP-101", employeeName: "Kamal Hossain", baseSalary: 25000, bonus: 0, deductions: 0, netSalary: 25000, status: "Pending", paidDate: "" }
  ],
  dailyReports: [
    { id: "REP-1", date: "2026-12-09", projectId: "PRJ-001", floorNum: 3, workersCount: 12, workingHours: 8, completedSqFt: 350, materialsUsed: "600x600 Premium Porcelain Tiles, White Cement, Adhesive", progressNotes: "Floor 3 living room and bed rooms tiles installation progressing well.", expenses: 2500, delays: "None", supervisor: "Jahangir Alam", status: "Approved" },
    { id: "REP-2", date: "2026-12-09", projectId: "PRJ-002", floorNum: 2, workersCount: 8, workingHours: 8, completedSqFt: 250, materialsUsed: "Italian Marble slabs, Epoxy grout", progressNotes: "Staircase and lobby marble polishing started.", expenses: 1800, delays: "Material truck arrived slightly late", supervisor: "Faruk Ahmed", status: "Pending" }
  ],
  rates: [
    { category: "Floor Tiles Installation", unit: "Sq. Ft.", rate: 45, materialIncluded: false },
    { category: "Floor Tiles (Material Inclusive)", unit: "Sq. Ft.", rate: 160, materialIncluded: true },
    { category: "Wall Tiles Installation", unit: "Sq. Ft.", rate: 55, materialIncluded: false },
    { category: "Bathroom Tiles Installation", unit: "Sq. Ft.", rate: 60, materialIncluded: false },
    { category: "Kitchen Tiles Installation", unit: "Sq. Ft.", rate: 60, materialIncluded: false },
    { category: "Marble Installation & Polishing", unit: "Sq. Ft.", rate: 120, materialIncluded: false },
    { category: "Granite Installation", unit: "Sq. Ft.", rate: 140, materialIncluded: false },
    { category: "Staircase Flooring", unit: "Sq. Ft.", rate: 130, materialIncluded: false },
    { category: "Commercial Finishing", unit: "Sq. Ft.", rate: 70, materialIncluded: false }
  ],
  quotations: [
    { id: "QT-001", customerName: "Abdul Karim", phone: "+8801822334455", buildingName: "Karim Commercial Plaza", location: "Puran Bazar, Faridpur", buildingType: "Commercial", floors: 5, category: "Floor Tiles Installation", area: 12000, materials: "Porcelain 800x800", totalAmount: 780000, status: "Approved", date: "2026-12-05" },
    { id: "QT-002", customerName: "Nazma Begum", phone: "+8801922334455", buildingName: "Begum Residency", location: "Jheelpar, Faridpur", buildingType: "Residential", floors: 3, category: "Bathroom & Kitchen Tiles", area: 3500, materials: "Ceramic & Glossy Wall Tiles", totalAmount: 220000, status: "Pending", date: "2026-12-08" }
  ],
  transactions: [
    { id: "TRX-001", date: "2026-12-01", projectId: "PRJ-001", type: "Income", category: "Advance Payment", description: "First milestone payment from Dr. Nazmul", amount: 1000000, method: "Bank Transfer", recordedBy: "Rashid Ahmed", status: "Approved" },
    { id: "TRX-002", date: "2026-12-03", projectId: "PRJ-001", type: "Expense", category: "Material Purchase", description: "Imported tiles purchase from Dhaka", amount: 450000, method: "Cheque", recordedBy: "Rafiqul Hossain", status: "Approved" },
    { id: "TRX-003", date: "2026-12-05", projectId: "PRJ-001", type: "Expense", category: "Worker Payments", description: "Weekly wages for tile setters", amount: 85000, method: "Cash", recordedBy: "Rafiqul Hossain", status: "Approved" },
    { id: "TRX-004", date: "2026-12-06", projectId: "PRJ-002", type: "Income", category: "Contract Advance", description: "Advance for Trade Center floor finishing", amount: 800000, method: "Bank Transfer", recordedBy: "Rashid Ahmed", status: "Approved" }
  ],
  documents: [
    { id: "DOC-1", title: "Rashid Grand Tower Subcontract Agreement", type: "Contract", projectId: "PRJ-001", uploadDate: "2024-01-05", size: "2.4 MB", uploadedBy: "Rashid Ahmed" },
    { id: "DOC-2", title: "Trade Center Work Order & Blueprint", type: "Work Order", projectId: "PRJ-002", uploadDate: "2024-02-20", size: "4.1 MB", uploadedBy: "Aminul Islam" }
  ],
  auditLogs: [
    { id: "AUD-1", timestamp: "2026-12-09 10:30:00", user: "Rashid Ahmed", role: "Owner", action: "Approved Payroll for November 2026", details: "Approved Tk. 50,000 disbursement" },
    { id: "AUD-2", timestamp: "2026-12-08 14:15:00", user: "Aminul Islam", role: "Manager", action: "Added Quotation", details: "Created quotation QT-002 for Begum Residency" }
  ],
  notifications: [
    { id: "NOT-1", title: "New Quotation Request", message: "Nazma Begum requested a quotation for Begum Residency (3,500 sq ft).", date: "2026-12-08", read: false },
    { id: "NOT-2", title: "Salary Payment Pending", message: "December 2026 worker payroll is pending owner approval.", date: "2026-12-09", read: false }
  ],
  shortLinks: [
    { slug: "rgt-progress", target: "/p/PRJ-001", label: "Rashid Grand Tower Live Progress", createdAt: "2026-12-09" },
    { slug: "karim-quote", target: "/q/QT-001", label: "Karim Plaza Official Quote", createdAt: "2026-12-05" },
    { slug: "owner-card", target: "/rashid", label: "Md. Rashid Ahmed Digital Card", createdAt: "2026-12-10" }
  ],
  catalog: [
    {
      id: "CAT-001",
      titleBn: "লাক্সারি ওয়াশরুম ম্যাট ফ্লোর ও ক্যালকাটা মার্বেল ওয়াল",
      titleEn: "Luxury Washroom Anti-Skid Floor & Marble-Vein Wall",
      category: "Washroom",
      roomType: "বাথরুম ও ওয়াশরুম",
      tileSize: "Floor 300×300 / Wall 300×600 mm",
      finish: "Anti-Skid Matte + Glossy Wall",
      pricePerSqFt: 165,
      materialGrade: "RAK / DBL / Akij Ceramic & Porcelain",
      suggestionBn: "বাংলাদেশের আর্দ্র আবহাওয়া ও সাবান-পানির পিচ্ছিলতা এড়াতে বাথরুমের মেঝেতে অবশ্যই ম্যাট/অ্যান্টি-স্কিড টাইলস, দেয়ালে ১২×২৪ গ্লসি মার্বেল-ভেইন টাইলস, এবং লিকেজ রোধে ইপক্সি গ্রাউট ও ১/২ ইঞ্চি ড্রেইনেজ স্লোপ ব্যবহার করা সবচেয়ে উত্তম।",
      suggestionEn: "Use matte anti-skid floor tiles for wet grip, 12x24 glossy marble-vein wall tiles for easy cleaning, and epoxy grout with 0.5-inch drainage slope.",
      imageUrl: "/src/assets/images/bd_washroom_luxury_1796919853605.jpg",
      featured: true,
      createdAt: "2026-12-10"
    },
    {
      id: "CAT-002",
      titleBn: "ড্রয়িং ও ডাইনিং ৩২×৩২ মিরর-পলিশ পোরসিলিন + গ্রানাইট বর্ডার",
      titleEn: "Drawing & Dining Large Mirror-Polish Porcelain with Granite Border",
      category: "Living",
      roomType: "ড্রয়িং ও ডাইনিং রুম",
      tileSize: "800×800 mm (32\"×32\")",
      finish: "Mirror-Polish Porcelain",
      pricePerSqFt: 240,
      materialGrade: "800×800 Double-Charge Porcelain + Black Galaxy Strip",
      suggestionBn: "বাংলাদেশের বহুতল অ্যাপার্টমেন্টের ড্রয়িং-ডাইনিং বড় ও আলোকিত দেখাতে আইভরি বা ক্রিম ৩২×৩২ মিরর-পলিশ পোরসিলিনের সাথে চারপাশে ৩ ইঞ্চি কালো গ্রানাইট বর্ডার দিলে ঘর অত্যন্ত অভিজাত দেখায় এবং জোড়া কম থাকায় ধুলো জমে না।",
      suggestionEn: "800x800 ivory porcelain framed with a slim Black Galaxy granite border visually expands living rooms and minimizes grout joints.",
      imageUrl: "/src/assets/images/bd_living_porcelain_1796919853120.jpg",
      featured: true,
      createdAt: "2026-12-10"
    },
    {
      id: "CAT-003",
      titleBn: "মডার্ন কিচেন সাবওয়ে ওয়াল, গ্রানাইট স্ল্যাব ও উড-প্ল্যাঙ্ক বারান্দা",
      titleEn: "Modern Kitchen Subway Tile, Black Granite Top & Wood-Plank Balcony",
      category: "Kitchen",
      roomType: "কিচেন ও ব্যালকনি",
      tileSize: "200×1200 Plank / 100×200 Subway",
      finish: "Wood-Grain Anti-Slip + Polished Granite",
      pricePerSqFt: 210,
      materialGrade: "Heavy-Duty Porcelain Wood Plank + Indian Black Granite",
      suggestionBn: "বাংলাদেশি রান্নাঘরের তেল-মসলা সহজে পরিষ্কার করতে কাউন্টারটপে ব্ল্যাক গ্যালাক্সি গ্রানাইট এবং দেয়ালে গ্লসি সাবওয়ে টাইলস, আর লাগোয়া বারান্দা/মেঝেতে বর্ষার পানি থেকে পিছলানো রোধে উড-প্ল্যাঙ্ক অ্যান্টি-স্লিপ টাইলস সেরা পছন্দ।",
      suggestionEn: "Pair stain-proof Black Galaxy granite counters and glossy backsplash tiles with monsoon-safe anti-slip wood-plank veranda flooring.",
      imageUrl: "/src/assets/images/bd_balcony_wood_tile_1796919852740.jpg",
      featured: true,
      createdAt: "2026-12-10"
    },
    {
      id: "CAT-004",
      titleBn: "বহুতল ভবনের সিঁড়িতে ব্ল্যাক গ্রানাইট ও ডাবল নজিং ফিনিশ",
      titleEn: "Multi-Storey Staircase Polished Granite & Anti-Slip Nosing",
      category: "Staircase",
      roomType: "সিঁড়ি ও মেইন এন্ট্রি",
      tileSize: "18mm Custom Cut Slab",
      finish: "Polished + Double Anti-Slip Grooves",
      pricePerSqFt: 520,
      materialGrade: "18mm Indian Black / Tan Brown Granite",
      suggestionBn: "বহুতল ভবনের সিঁড়িতে টাইলস ভেঙে যাওয়ার ঝুঁকি থাকে—তাই ১৮মিমি গ্রানাইট স্ল্যাবের সামনের ধাপে ডাবল অ্যান্টি-স্লিপ খাঁজ (গ্রুভ) ও রাউন্ড নজিং করলে ৫০ বছরেও ক্ষয় হয় না এবং বর্ষাকালে নিরাপদ থাকে।",
      suggestionEn: "18mm granite treads with double anti-slip grooves and bullnose edges resist heavy foot traffic and monsoon moisture safely.",
      imageUrl: "/src/assets/images/bd_granite_staircase_work_1796910571052.jpg",
      featured: true,
      createdAt: "2026-12-10"
    },
    {
      id: "CAT-005",
      titleBn: "কমপ্যাক্ট ফ্যামিলি বাথরুম সিরামিক ওয়াল ও ন্যাচারাল টোন",
      titleEn: "Family Bathroom Glossy Ceramic Wall & Warm Neutral Palette",
      category: "Washroom",
      roomType: "গেস্ট ও ফ্যামিলি বাথরুম",
      tileSize: "300×450 / 300×600 mm",
      finish: "Glossy Ceramic + Satin Floor",
      pricePerSqFt: 145,
      materialGrade: "Akij / Great Wall Moisture-Proof Ceramic",
      suggestionBn: "ছোট বা মাঝারি বাংলাদেশি বাথরুমে ৭ ফুট উচ্চতা পর্যন্ত হালকা সাদা বা ক্রিম রঙের ওয়াল টাইলস ব্যবহার করলে জায়গা প্রশস্ত দেখায় ও দেয়ালে ড্যাম্প (নোনা) ধরে না।",
      suggestionEn: "Cladding walls up to 7 feet in light warm ceramic tiles prevents dampness in Bangladesh apartments and brightens compact washrooms.",
      imageUrl: "/src/assets/images/ceramic_wall_bathroom_1796910160681.jpg",
      featured: false,
      createdAt: "2026-12-10"
    },
    {
      id: "CAT-006",
      titleBn: "ইতালিয়ান মার্বেল ও ডায়মন্ড পলিশ রিসেপশন লবি",
      titleEn: "Imported Italian Marble & Diamond-Polished Lobby",
      category: "Living",
      roomType: "রিসেপশন লবি ও ডুপ্লেক্স",
      tileSize: "Full Custom Marble Slabs",
      finish: "7-Stage Diamond Mirror Polish",
      pricePerSqFt: 540,
      materialGrade: "Imported Statuario / Beige Marble Slab",
      suggestionBn: "বাণিজ্যিক ভবন ও ডুপ্লেক্স বাড়ির নিচতলার লবিতে হোয়াইট সিমেন্ট ও অ্যারাল্ডাইট এপক্সি দিয়ে মার্বেল বসিয়ে ৭-ধাপের ডায়মন্ড পলিশিং করলে প্রাকৃতিক শাইন দীর্ঘদিন অটুট থাকে।",
      suggestionEn: "Lay marble slabs with white cement and epoxy backing followed by 7-stage diamond floor polishing for timeless luster.",
      imageUrl: "/src/assets/images/luxury_marble_flooring_1796910159214.jpg",
      featured: true,
      createdAt: "2026-12-10"
    },
    {
      id: "CAT-007",
      titleBn: "২৪×২৪ বেডরুম ও কমার্শিয়াল হেভি-ডিউটি পোরসিলিন",
      titleEn: "24×24 Bedroom & Commercial Heavy-Duty Porcelain",
      category: "Living",
      roomType: "বেডরুম ও অফিস ফ্লোর",
      tileSize: "600×600 mm (24\"×24\")",
      finish: "Double-Charge Glossy / Satin",
      pricePerSqFt: 180,
      materialGrade: "DBL / RAK Double-Charge Porcelain",
      suggestionBn: "বেডরুম ও অফিস ফ্লোরের জন্য ২৪×২৪ ডাবল-চার্জ পোরসিলিন সবচেয়ে সাশ্রয়ী ও টেকসই; সাইট অ্যাডহেসিভ ও ২মিমি স্পেসার দিয়ে বসালে তাপমাত্রার পরিবর্তনেও টাইলস ফুলে ওঠে না।",
      suggestionEn: "24x24 double-charge porcelain laid with tile adhesive and 2mm spacers prevents tile pop-up during seasonal temperature shifts.",
      imageUrl: "/src/assets/images/bd_tile_installation_1796910161521.jpg",
      featured: false,
      createdAt: "2026-12-10"
    },
    {
      id: "CAT-008",
      titleBn: "ওয়াটারপ্রুফ ইপক্সি গ্রাউট ও লেজার-লেভেল স্পেসার ফিনিশিং",
      titleEn: "Waterproof Epoxy Grouting & Laser-Level Joint Finishing",
      category: "Washroom",
      roomType: "যেকোনো টাইলস জয়েন্ট",
      tileSize: "2mm / 3mm Precision Joint",
      finish: "Stain-Proof & Anti-Fungal",
      pricePerSqFt: 75,
      materialGrade: "2-Component Epoxy Grout + Leveling Clips",
      suggestionBn: "সাধারণ সাদা সিমেন্ট কয়েক মাসে কালো হয়ে যায়—বিশেষ করে বাথরুম, কিচেন ও ডাইনিং মেঝেতে ম্যাচিং কালারের ইপক্সি গ্রাউট ব্যবহার করলে কখনো ছত্রাক পড়ে না বা পানি নিচে যায় না।",
      suggestionEn: "Epoxy grout resists stains, mold, and seepage far better than regular white cement, especially in washrooms and kitchens.",
      imageUrl: "/src/assets/images/bd_floor_grouting_work_1796910569804.jpg",
      featured: false,
      createdAt: "2026-12-10"
    }
  ],
  siteContent: {
    heroTitleBn: "রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস",
    heroTitleEn: "Rashid Tiles & Flooring Solutions",
    heroTaglineBn: "অম্বিকাপুর, ফরিদপুর · ডিজাইন • নির্মাণ • স্থায়িত্ব",
    ethosHeadlineBn: "আমাদের কাজ, আমাদের সততাই আমাদের একমাত্র ভরসা",
    ethosBodyBn: "একটি ভবনের মেঝে ও দেয়াল শুধু সৌন্দর্য নয়—এটি সারা জীবনের স্থায়িত্বের প্রতীক। তাই প্রতিটি বর্গফুটের কাজে আমরা কোনো গোপনীয়তা বা আপস করি না। মিস্ত্রি, সুপারভাইজার থেকে শুরু করে চূড়ান্ত বিল পর্যন্ত প্রতিটি ধাপে স্বচ্ছতাই আমাদের প্রকৃত মূলধন।",
    reelScenes: [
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
    ]
  }
};

function getDb() {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, "utf-8");
      const parsed = JSON.parse(raw);
      let modified = false;
      if (!parsed.authSecret) {
        parsed.authSecret = crypto.randomBytes(32).toString("hex");
        modified = true;
      }
      if (!parsed.customAdminSlug) {
        parsed.customAdminSlug = "rt-admin";
        modified = true;
      }
      if (!parsed.ownerProfile) {
        parsed.ownerProfile = defaultDb.ownerProfile;
        modified = true;
      } else {
        if (!parsed.ownerProfile.photoUrl) {
          parsed.ownerProfile.photoUrl = DEFAULT_OWNER_PHOTO;
          modified = true;
        }
        if (parsed.ownerProfile.phone === "+8801711223344") {
          parsed.ownerProfile.phone = OWNER_PHONE_DEFAULT;
          parsed.ownerProfile.whatsapp = OWNER_WHATSAPP_DEFAULT;
          modified = true;
        }
      }
      if (!parsed.shortLinks) {
        parsed.shortLinks = defaultDb.shortLinks;
        modified = true;
      }
      if (!Array.isArray(parsed.catalog) || parsed.catalog.length === 0) {
        parsed.catalog = defaultDb.catalog;
        modified = true;
      }
      if (!parsed.siteContent) {
        parsed.siteContent = defaultDb.siteContent;
        modified = true;
      }
      if (Array.isArray(parsed.users)) {
        for (const u of parsed.users) {
          if (!u.passwordHash) {
            u.passwordHash = hashPassword(initialSeedPass);
            modified = true;
          }
          if (u.id === "u1" && u.phone === "+8801711223344") {
            u.phone = OWNER_PHONE_DEFAULT;
            modified = true;
          }
        }
      }
      if (modified) saveDb(parsed);
      return parsed;
    }
  } catch (e) {
    console.error("Error reading database:", e);
  }
  saveDb(defaultDb);
  return defaultDb;
}

function saveDb(data: any) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch (e) {
    console.error("Error saving database:", e);
  }
}

function getSecret(db: any): string {
  return runtimeAuthSecret || db.authSecret;
}

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  const db = getDb();
  const payload = verifySessionToken(token, getSecret(db));
  if (!payload) {
    return res.status(401).json({ error: "Unauthorized. Please log in." });
  }
  const user = db.users.find((u: any) => u.id === payload.uid && u.active !== false);
  if (!user) {
    return res.status(401).json({ error: "Account inactive or not found." });
  }
  (req as any).authUser = user;
  (req as any).authToken = token;
  next();
}

function sanitizeUsersForClient(users: any[]) {
  return users.map(({ passwordHash: _pw, ...rest }) => rest);
}

// ==========================================
// STANDALONE HTML OWNER PROFILE (/owner.html & /rashid.html)
// ==========================================
async function renderStandaloneOwnerHtml(_req: express.Request, res: express.Response) {
  const db = getDb();
  const owner = db.ownerProfile || defaultDb.ownerProfile;
  const profileUrl = `${APP_BASE_URL}/${owner.profileSlug || "rashid"}`;
  const ownerCanonicalUrl = `${APP_BASE_URL}/owner.html`;
  const qrSvg = await QRCode.toString(profileUrl, {
    type: "svg",
    margin: 1,
    color: { dark: "#091426", light: "#FFFFFF" },
  });

  const escapeHtml = (str: string) =>
    String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const avatarHtml = owner.photoUrl
    ? `<img src="${escapeHtml(owner.photoUrl)}" alt="${escapeHtml(owner.nameEn)}" class="avatar-img" />`
    : `<div class="avatar-placeholder">
         <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#D9B66F" stroke-width="1.6"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
         <span>ছবি যুক্ত হবে</span>
       </div>`;

  const html = `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(owner.nameBn)} — ${escapeHtml(owner.companyBn)}</title>
  <link rel="canonical" href="${escapeHtml(ownerCanonicalUrl)}" />
  <meta property="og:url" content="${escapeHtml(ownerCanonicalUrl)}" />
  <meta property="og:type" content="profile" />
  <meta property="og:title" content="${escapeHtml(owner.nameBn)} — ${escapeHtml(owner.companyBn)}" />
  <meta property="og:image" content="${escapeHtml(`${APP_BASE_URL}${DEFAULT_OWNER_PHOTO}`)}" />
  <link rel="icon" type="image/png" href="/assets/aistudio/a_clean_modern_glossy_corporate_logo_branding_im_0bb95c00.png" />
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Hind Siliguri', sans-serif;
      min-height: 100vh;
      color: #F5F0E9;
      background:
        radial-gradient(ellipse 75% 55% at 15% 15%, rgba(52, 98, 151, 0.72), transparent 65%),
        radial-gradient(ellipse 65% 55% at 88% 20%, rgba(35, 73, 117, 0.7), transparent 60%),
        #162F4D;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
      position: relative;
      overflow-x: hidden;
    }
    .watermark {
      position: fixed; inset: 0; display: flex; align-items: center; justify-content: center;
      pointer-events: none; z-index: 0; opacity: 0.08;
    }
    .watermark img { width: 520px; max-width: 85vw; object-fit: contain; }
    .card {
      position: relative; z-index: 1;
      max-width: 520px; width: 100%;
      background: linear-gradient(135deg, #234975 0%, #346297 55%, #1D3E66 100%);
      border: 2px solid #E4C170;
      border-radius: 18px;
      padding: 26px;
      box-shadow: 0 24px 60px rgba(10, 24, 42, 0.55);
    }
    .brand-row {
      display: flex; align-items: center; gap: 12px;
      border-bottom: 1px solid rgba(228,193,112,0.35);
      padding-bottom: 14px; margin-bottom: 18px;
    }
    .brand-logo { width: 46px; height: 46px; object-fit: contain; border-radius: 8px; border: 1px solid #E4C170; background: #162E4D; }
    .brand-title { font-size: 16px; font-weight: 700; color: #FFFFFF; }
    .brand-sub { font-size: 12px; color: #F5D78E; }
    .profile-head { display: flex; align-items: center; gap: 16px; margin-bottom: 14px; }
    .avatar-img, .avatar-placeholder {
      width: 96px; height: 104px; border-radius: 14px;
      border: 2px solid #E4C170; flex-shrink: 0; object-fit: cover; object-position: top;
      background: #1A365D; display: flex; flex-direction: column; align-items: center; justify-content: center;
      font-size: 10px; color: #F5D78E; gap: 4px;
    }
    .owner-name { font-size: 22px; font-weight: 700; color: #FFFFFF; }
    .owner-role { font-size: 13px; color: #F5D78E; font-weight: 600; margin-top: 2px; }
    .bio { font-size: 13px; line-height: 1.65; color: #E2E8F0; margin-bottom: 16px; }
    .info-list { display: grid; gap: 8px; margin-bottom: 16px; font-size: 13px; }
    .info-item {
      background: rgba(15, 34, 58, 0.55); border: 1px solid rgba(255,255,255,0.14);
      padding: 9px 14px; border-radius: 10px; display: flex; justify-content: space-between; gap: 12px;
    }
    .info-item span:first-child { color: #CBD5E1; }
    .info-item a { color: #F5D78E; text-decoration: none; font-weight: 600; }
    .tiles-strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px; }
    .tile-card { height: 58px; border-radius: 8px; overflow: hidden; border: 1px solid rgba(228,193,112,0.55); position: relative; }
    .tile-card img { width: 100%; height: 100%; object-fit: cover; }
    .qr-box {
      background: #FFFFFF; border-radius: 14px; padding: 12px; width: 164px; height: 164px;
      margin: 0 auto 8px; display: flex; align-items: center; justify-content: center;
      border: 3px solid #E4C170;
    }
    .qr-box svg { width: 100%; height: 100%; }
    .qr-caption { text-align: center; font-size: 12px; color: #F5D78E; margin-bottom: 16px; }
    .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .btn {
      text-align: center; padding: 11px 12px; border-radius: 10px; font-size: 13px; font-weight: 700;
      text-decoration: none; display: block;
    }
    .btn-gold { background: #C49336; color: #090E1A; }
    .btn-green { background: #047857; color: #FFFFFF; }
    .btn-outline { grid-column: span 2; background: rgba(15, 34, 58, 0.55); color: #F5F0E9; border: 1px solid rgba(228,193,112,0.45); }
  </style>
</head>
<body>
  <div class="watermark"><img src="/assets/aistudio/a_clean_modern_glossy_corporate_logo_branding_im_0bb95c00.png" alt="" /></div>
  <div class="card">
    <div class="brand-row">
      <img src="/assets/aistudio/a_clean_modern_glossy_corporate_logo_branding_im_0bb95c00.png" alt="Logo" class="brand-logo" />
      <div>
        <div class="brand-title">${escapeHtml(owner.companyBn)}</div>
        <div class="brand-sub">ডিজাইন • নির্মাণ • স্থায়িত্ব</div>
      </div>
    </div>
    <div class="profile-head">
      ${avatarHtml}
      <div>
        <div class="owner-name">${escapeHtml(owner.nameBn)}</div>
        <div class="owner-role">${escapeHtml(owner.designationBn)}</div>
      </div>
    </div>
    <p class="bio">${escapeHtml(owner.bioBn)}</p>
    <div class="info-list">
      <div class="info-item"><span>মোবাইল:</span><a href="tel:${escapeHtml(owner.phone)}">${escapeHtml(owner.phone)}</a></div>
      <div class="info-item"><span>WhatsApp:</span><a href="https://wa.me/${escapeHtml(owner.whatsapp)}" target="_blank">+${escapeHtml(owner.whatsapp)}</a></div>
      <div class="info-item"><span>ইমেল:</span><a href="mailto:${escapeHtml(owner.email)}">${escapeHtml(owner.email)}</a></div>
      <div class="info-item"><span>ঠিকানা:</span><span>${escapeHtml(owner.address)}</span></div>
    </div>
    <div class="tiles-strip">
      <div class="tile-card"><img src="/src/assets/images/bd_tile_installation_1796910161521.jpg" alt="Floor Tiles" /></div>
      <div class="tile-card"><img src="/src/assets/images/luxury_marble_flooring_1796910159214.jpg" alt="Marble Work" /></div>
      <div class="tile-card"><img src="/src/assets/images/bd_granite_staircase_work_1796910571052.jpg" alt="Granite Stairs" /></div>
      <div class="tile-card"><img src="/src/assets/images/bd_washroom_luxury_1796919853605.jpg" alt="Washroom Tiles" /></div>
    </div>
    <div class="qr-box">${qrSvg}</div>
    <div class="qr-caption">স্ক্যান করে ওয়েবসাইট ভিজিট ও মালিকের প্রোফাইল দেখুন</div>
    <div class="actions">
      <a class="btn btn-gold" href="tel:${escapeHtml(owner.phone)}">কল করুন</a>
      <a class="btn btn-green" href="https://wa.me/${escapeHtml(owner.whatsapp)}" target="_blank">হোয়াটসঅ্যাপ</a>
      <a class="btn btn-outline" href="/">মূল ওয়েবসাইট ও ডিজাইন ক্যাটালগ দেখুন</a>
    </div>
  </div>
</body>
</html>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(html);
}

app.get(["/owner.html", "/rashid.html"], renderStandaloneOwnerHtml);

app.get("/healthz", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "rashid-tiles-platform",
    appBaseUrl: APP_BASE_URL,
    canonicalHost: CANONICAL_HOST,
    oauthRedirectUri: OAUTH_REDIRECT_URI,
    authorizedDomains: AUTHORIZED_DOMAINS,
    timestamp: new Date().toISOString(),
  });
});

app.get("/robots.txt", (_req, res) => {
  res.type("text/plain").send(
`User-agent: *
Allow: /
Allow: /services
Allow: /catalog
Allow: /projects
Allow: /quote
Allow: /contact
Allow: /rashid
Allow: /owner.html
Allow: /.well-known/acme-challenge/
Disallow: /rt-admin
Disallow: /erp
Disallow: /admin
Disallow: /api/

Sitemap: ${APP_BASE_URL}/sitemap.xml
`
  );
});

app.get("/sitemap.xml", (_req, res) => {
  const today = new Date().toISOString().split("T")[0];
  const urls = ["/", "/catalog", "/services", "/projects", "/quote", "/contact", "/rashid", "/owner.html"];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${APP_BASE_URL}${u}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${u === "/" ? "1.0" : "0.8"}</priority>
  </url>`
  )
  .join("\n")}
</urlset>`;
  res.type("application/xml").send(xml);
});

// Unauthenticated ACME HTTP-01 Domain Verification (/.well-known/acme-challenge/*)
app.get("/.well-known/acme-challenge/:token", (req, res) => {
  const token = String(req.params.token || "").trim();
  if (!/^[a-zA-Z0-9._-]+$/.test(token)) {
    return res.status(400).type("text/plain").send("Invalid ACME challenge token");
  }

  const envToken = (process.env.ACME_CHALLENGE_TOKEN || "").trim();
  const envContent = (process.env.ACME_CHALLENGE_CONTENT || "").trim();
  if (envToken && envContent && token === envToken) {
    return res.status(200).type("text/plain").send(envContent);
  }

  if (process.env.ACME_CHALLENGE_MAP) {
    try {
      const challengeMap = JSON.parse(process.env.ACME_CHALLENGE_MAP);
      if (challengeMap && typeof challengeMap[token] === "string") {
        return res.status(200).type("text/plain").send(challengeMap[token]);
      }
    } catch {
      // ignore invalid JSON
    }
  }

  const challengeDirs = [
    path.resolve(__dirname, "public", ".well-known", "acme-challenge"),
    path.resolve(__dirname, "dist", ".well-known", "acme-challenge"),
  ];
  for (const baseDir of challengeDirs) {
    const resolved = path.resolve(baseDir, token);
    if (resolved.startsWith(baseDir + path.sep) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      return res.status(200).type("text/plain").send(fs.readFileSync(resolved, "utf8"));
    }
  }

  return res.status(404).type("text/plain").send("ACME challenge token not found");
});

// Unauthenticated Google Search Console HTML Verification (/google*.html)
app.get(/^\/google([a-zA-Z0-9]+)\.html$/, (req, res) => {
  const requestedFile = `google${req.params[0]}.html`;
  const envTokens = (process.env.GOOGLE_SITE_VERIFICATION_FILE || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (envTokens.includes(requestedFile)) {
    return res.status(200).type("text/html; charset=utf-8").send(`google-site-verification: ${requestedFile}`);
  }

  const staticDirs = [path.resolve(__dirname, "public"), path.resolve(__dirname, "dist"), __dirname];
  for (const baseDir of staticDirs) {
    const resolved = path.resolve(baseDir, requestedFile);
    if (resolved.startsWith(baseDir + path.sep) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      return res.status(200).type("text/html; charset=utf-8").send(fs.readFileSync(resolved, "utf8"));
    }
  }

  return res.status(404).type("text/plain").send("Verification file not configured");
});

// Unauthenticated OAuth Redirect Handler (/__/auth/*)
app.all(/^\/__\/auth(\/.*)?$/, async (req, res) => {
  const firebaseAuthDomain = (process.env.FIREBASE_AUTH_DOMAIN || "").trim().toLowerCase();
  if (
    firebaseAuthDomain &&
    (/^[a-z0-9-]+\.firebaseapp\.com$/.test(firebaseAuthDomain) || /^[a-z0-9-]+\.web\.app$/.test(firebaseAuthDomain))
  ) {
    try {
      const target = `https://${firebaseAuthDomain}${req.originalUrl}`;
      const upstream = await fetch(target, {
        method: req.method,
        redirect: "manual",
      });
      res.status(upstream.status);
      upstream.headers.forEach((v, k) => {
        if (!["content-encoding", "transfer-encoding", "connection"].includes(k.toLowerCase())) {
          res.setHeader(k, v);
        }
      });
      const buf = Buffer.from(await upstream.arrayBuffer());
      return res.send(buf);
    } catch {
      return res.status(502).type("text/plain").send("OAuth upstream unavailable");
    }
  }

  return res.status(200).json({
    ok: true,
    oauthRedirectUri: OAUTH_REDIRECT_URI,
    authorizedDomains: AUTHORIZED_DOMAINS,
    path: req.path,
  });
});

// ==========================================
// PUBLIC ENDPOINTS (NO CONFIDENTIAL DATA)
// ==========================================
app.get("/api/public", (req, res) => {
  const db = getDb();
  const publicProjects = (db.projects || []).map((p: any) => ({
    id: p.id,
    name: p.name,
    address: p.address,
    floorsCount: p.floorsCount,
    contractedArea: p.contractedArea,
    status: p.status,
    floors: (p.floors || []).map((f: any) => ({
      floorNum: f.floorNum,
      area: f.area,
      tilesStatus: f.tilesStatus,
      marbleStatus: f.marbleStatus,
      graniteStatus: f.graniteStatus,
      completedArea: f.completedArea,
    })),
  }));
  const effectiveBaseUrl = getEffectiveBaseUrl(req);
  res.json({
    appBaseUrl: effectiveBaseUrl,
    canonicalHost: (() => { try { return new URL(effectiveBaseUrl).host; } catch { return CANONICAL_HOST; } })(),
    projects: publicProjects,
    rates: db.rates || [],
    shortLinks: db.shortLinks || [],
    ownerProfile: db.ownerProfile || defaultDb.ownerProfile,
    catalog: db.catalog || defaultDb.catalog,
    siteContent: db.siteContent || defaultDb.siteContent,
  });
});

app.get("/api/public/quote/:id", (req, res) => {
  const db = getDb();
  const q = (db.quotations || []).find((item: any) => item.id.toLowerCase() === req.params.id.toLowerCase());
  if (!q) return res.status(404).json({ error: "Quotation not found" });
  res.json({
    id: q.id,
    customerName: q.customerName,
    buildingName: q.buildingName,
    location: q.location,
    buildingType: q.buildingType,
    floors: q.floors,
    category: q.category,
    area: q.area,
    materials: q.materials,
    totalAmount: q.totalAmount,
    status: q.status,
    date: q.date,
  });
});

app.get("/api/public/project/:id", (req, res) => {
  const db = getDb();
  const p = (db.projects || []).find((item: any) => item.id.toLowerCase() === req.params.id.toLowerCase());
  if (!p) return res.status(404).json({ error: "Project not found" });
  res.json({
    id: p.id,
    name: p.name,
    address: p.address,
    floorsCount: p.floorsCount,
    contractedArea: p.contractedArea,
    status: p.status,
    floors: p.floors || [],
  });
});

app.post("/api/quotations", (req, res) => {
  const db = getDb();
  const { customerName, phone, buildingName, location, buildingType, floors, category, area, materials, requirements, customRatePerSqFt } = req.body || {};
  if (!customerName || !phone) {
    return res.status(400).json({ error: "Customer name and phone are required." });
  }
  const matchedRate = (db.rates || []).find((r: any) => r.category.toLowerCase().includes((category || "").toLowerCase().split(" ")[0]));
  const standardUnitRate = matchedRate ? matchedRate.rate : 120;
  const areaNum = Number(area) || 1000;
  const customRateNum = customRatePerSqFt !== undefined && customRatePerSqFt !== "" ? Number(customRatePerSqFt) : null;
  const unitRate = customRateNum !== null && !isNaN(customRateNum) ? customRateNum : standardUnitRate;
  const totalAmount = areaNum * unitRate;

  const newQuot = {
    id: `QT-${String((db.quotations?.length || 0) + 1).padStart(3, "0")}`,
    customerName: String(customerName).trim(),
    phone: String(phone).trim(),
    buildingName: String(buildingName || "New Building Project").trim(),
    location: String(location || "Ambikapur, Faridpur").trim(),
    buildingType: String(buildingType || "Residential"),
    floors: Number(floors) || 1,
    category: String(category || "Floor Tiles Installation"),
    area: areaNum,
    materials: String(materials || "Porcelain 600x600"),
    requirements: String(requirements || "").trim(),
    standardRatePerSqFt: standardUnitRate,
    customRatePerSqFt: customRateNum,
    unitRate,
    totalAmount,
    status: "Pending",
    date: new Date().toISOString().split("T")[0],
  };

  db.quotations = [newQuot, ...(db.quotations || [])];

  if (!db.customers) db.customers = [];
  const existingCustIndex = db.customers.findIndex((c: any) => c.phone === newQuot.phone);
  if (existingCustIndex >= 0) {
    db.customers[existingCustIndex].totalProjects = (db.customers[existingCustIndex].totalProjects || 1) + 1;
    db.customers[existingCustIndex].lastBuildingName = newQuot.buildingName;
  } else {
    db.customers.push({
      id: `CUST-${String(db.customers.length + 1).padStart(3, "0")}`,
      name: newQuot.customerName,
      phone: newQuot.phone,
      buildingName: newQuot.buildingName,
      location: newQuot.location,
      totalProjects: 1,
      registeredDate: newQuot.date,
    });
  }

  db.notifications = [
    {
      id: `NOT-${Date.now()}`,
      title: "New Customer Quotation & Rate Bid",
      message: `${newQuot.customerName} submitted quotation for ${newQuot.buildingName} (${areaNum} sq ft, rate: ৳${unitRate}/sq ft).`,
      date: newQuot.date,
      read: false,
    },
    ...(db.notifications || []),
  ];
  saveDb(db);
  res.status(201).json({ success: true, id: newQuot.id, estimatedAmount: newQuot.totalAmount });
});

// ==========================================
// SERVER-SIDE AUTHENTICATION ENDPOINTS
// ==========================================
app.post("/api/auth/login", (req, res) => {
  const ip = req.ip || "unknown";
  const now = Date.now();
  const rec = loginAttempts.get(ip);
  if (rec && now < rec.resetAt && rec.count >= 10) {
    return res.status(429).json({ error: "অনেকবার ভুল চেষ্টা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।" });
  }

  const { identifier, email, password } = req.body || {};
  const loginId = String(identifier || email || "").trim();
  if (!loginId || !password) {
    return res.status(400).json({ error: "মোবাইল নম্বর এবং পাসওয়ার্ড প্রয়োজন।" });
  }

  const db = getDb();
  const normInputPhone = normalizePhone(loginId);
  const user = (db.users || []).find((u: any) => {
    if (u.email && u.email.toLowerCase() === loginId.toLowerCase()) return true;
    if (normInputPhone.length >= 10 && normalizePhone(u.phone || "") === normInputPhone) return true;
    return false;
  });
  if (!user || !user.active || !verifyPassword(String(password), user.passwordHash)) {
    const currentCount = rec && now < rec.resetAt ? rec.count + 1 : 1;
    loginAttempts.set(ip, { count: currentCount, resetAt: now + 15 * 60 * 1000 });
    return res.status(401).json({ error: "ভুল মোবাইল নম্বর অথবা পাসওয়ার্ড!" });
  }

  loginAttempts.delete(ip);
  const token = createSessionToken(user, getSecret(db));
  db.auditLogs = [
    {
      id: `AUD-${Date.now()}`,
      timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
      user: user.name,
      role: user.role,
      action: "Admin ERP Login",
      details: "Authenticated session created",
    },
    ...(db.auditLogs || []).slice(0, 99),
  ];
  saveDb(db);

  const { passwordHash: _pw, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  const { passwordHash: _pw, ...safeUser } = (req as any).authUser;
  res.json({ user: safeUser });
});

app.post("/api/auth/logout", requireAuth, (req, res) => {
  revokedTokens.add((req as any).authToken);
  res.json({ success: true });
});

// Check if a path is the Owner's customized private admin slug (no sensitive data returned!)
app.get("/api/check-admin-route", (req, res) => {
  const slug = String(req.query.slug || "").replace(/^\/+|\/+$/g, "").toLowerCase();
  const db = getDb();
  const configured = (db.customAdminSlug || "rt-admin").toLowerCase();
  res.json({ isPrivateRoute: slug === "erp" || slug === "admin" || slug === "rt-admin" || slug === configured });
});

// ==========================================
// PROTECTED ADMIN ERP ENDPOINTS
// ==========================================
app.get("/api/admin/db", requireAuth, (req, res) => {
  const db = getDb();
  const role = (req as any).authUser.role;
  const canSeeFinance = ["Owner", "Manager", "Accountant"].includes(role);
  const canSeeOwnerLogs = role === "Owner";

  res.json({
    users: canSeeOwnerLogs ? sanitizeUsersForClient(db.users || []) : [],
    employees: db.employees || [],
    projects: db.projects || [],
    attendance: db.attendance || [],
    payroll: canSeeFinance ? (db.payroll || []) : [],
    dailyReports: db.dailyReports || [],
    rates: db.rates || [],
    customers: db.customers || [],
    quotations: db.quotations || [],
    transactions: canSeeFinance ? (db.transactions || []) : [],
    documents: db.documents || [],
    auditLogs: canSeeOwnerLogs ? (db.auditLogs || []) : [],
    notifications: db.notifications || [],
    shortLinks: db.shortLinks || [],
    ownerProfile: db.ownerProfile || defaultDb.ownerProfile,
    customAdminSlug: db.customAdminSlug || "rt-admin",
    catalog: db.catalog || defaultDb.catalog,
    siteContent: db.siteContent || defaultDb.siteContent,
  });
});

// ==========================================
// ADMIN MEDIA UPLOAD, CATALOG & SITE CMS ENDPOINTS
// ==========================================
app.post("/api/admin/upload-media", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Project Supervisor"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  try {
    const { dataUrl, fileName = "design" } = req.body || {};
    const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i.exec(String(dataUrl || ""));
    if (!match) {
      return res.status(400).json({ error: "সঠিক PNG, JPG বা WEBP ছবি নির্বাচন করুন।" });
    }
    const mime = match[1].toLowerCase();
    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
    const buf = Buffer.from(match[2], "base64");
    if (buf.length > 15 * 1024 * 1024) {
      return res.status(400).json({ error: "ছবির সাইজ ১৫ MB এর কম হতে হবে।" });
    }
    const safeName = String(fileName).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 32) || "media";
    const outFile = `${safeName}_${Date.now()}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, outFile), buf);
    const url = `/uploads/${outFile}`;
    res.json({ success: true, url });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Media upload failed" });
  }
});

app.post("/api/admin/catalog", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const body = req.body || {};
  const db = getDb();
  const existingIdx = (db.catalog || []).findIndex((c: any) => body.id && c.id === body.id);
  const item = {
    id: body.id || `CAT-${String((db.catalog?.length || 0) + 1).padStart(3, "0")}-${Date.now().toString().slice(-3)}`,
    titleBn: String(body.titleBn || "নতুন টাইলস ডিজাইন"),
    titleEn: String(body.titleEn || body.titleBn || "Custom Tile Design"),
    category: String(body.category || "Washroom"),
    roomType: String(body.roomType || "বাথরুম ও ওয়াশরুম"),
    tileSize: String(body.tileSize || "600×600 mm"),
    finish: String(body.finish || "Premium Finish"),
    pricePerSqFt: Math.max(0, Number(body.pricePerSqFt) || 180),
    materialGrade: String(body.materialGrade || "RAK / DBL / Akij Porcelain"),
    suggestionBn: String(body.suggestionBn || "বাংলাদেশের আবহাওয়ায় টেকসই ও নিখুঁত ফিনিশিংয়ের জন্য ইপক্সি গ্রাউট ও লেজার লেভেল ফিটিং সুপারিশকৃত।"),
    suggestionEn: String(body.suggestionEn || "Laser-leveled installation with epoxy grout recommended."),
    imageUrl: String(body.imageUrl || "/src/assets/images/bd_washroom_luxury_1796919853605.jpg"),
    featured: Boolean(body.featured),
    createdAt: body.createdAt || new Date().toISOString().split("T")[0],
  };

  if (existingIdx >= 0) {
    db.catalog[existingIdx] = { ...db.catalog[existingIdx], ...item };
  } else {
    db.catalog = [item, ...(db.catalog || [])];
  }
  db.auditLogs = [
    {
      id: `AUD-${Date.now()}`,
      timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
      user: user.name,
      role: user.role,
      action: existingIdx >= 0 ? "Updated Catalog Item" : "Added Catalog Item",
      details: `${item.id}: ${item.titleBn}`,
    },
    ...(db.auditLogs || []).slice(0, 99),
  ];
  saveDb(db);
  res.json({ success: true, item, catalog: db.catalog });
});

app.delete("/api/admin/catalog/:id", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const db = getDb();
  const targetId = String(req.params.id);
  db.catalog = (db.catalog || []).filter((c: any) => c.id !== targetId);
  db.auditLogs = [
    {
      id: `AUD-${Date.now()}`,
      timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
      user: user.name,
      role: user.role,
      action: "Deleted Catalog Item",
      details: targetId,
    },
    ...(db.auditLogs || []).slice(0, 99),
  ];
  saveDb(db);
  res.json({ success: true, catalog: db.catalog });
});

app.post("/api/admin/site-content", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const db = getDb();
  const { heroTitleBn, heroTitleEn, heroTaglineBn, ethosHeadlineBn, ethosBodyBn, reelScenes } = req.body || {};
  db.siteContent = {
    ...(db.siteContent || defaultDb.siteContent),
    ...(heroTitleBn !== undefined ? { heroTitleBn: String(heroTitleBn) } : {}),
    ...(heroTitleEn !== undefined ? { heroTitleEn: String(heroTitleEn) } : {}),
    ...(heroTaglineBn !== undefined ? { heroTaglineBn: String(heroTaglineBn) } : {}),
    ...(ethosHeadlineBn !== undefined ? { ethosHeadlineBn: String(ethosHeadlineBn) } : {}),
    ...(ethosBodyBn !== undefined ? { ethosBodyBn: String(ethosBodyBn) } : {}),
    ...(Array.isArray(reelScenes) && reelScenes.length > 0 ? { reelScenes } : {}),
  };
  db.auditLogs = [
    {
      id: `AUD-${Date.now()}`,
      timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
      user: user.name,
      role: user.role,
      action: "Updated Website Content / Media",
      details: "Updated hero, ethos, or cover scenes",
    },
    ...(db.auditLogs || []).slice(0, 99),
  ];
  saveDb(db);
  res.json({ success: true, siteContent: db.siteContent });
});

app.post("/api/admin/rates", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const { category, rate } = req.body || {};
  if (!category || rate === undefined) {
    return res.status(400).json({ error: "Category and rate required" });
  }
  const db = getDb();
  const idx = (db.rates || []).findIndex((r: any) => r.category.toLowerCase() === String(category).toLowerCase());
  if (idx >= 0) {
    db.rates[idx].rate = Math.max(0, Number(rate) || 0);
  } else {
    db.rates.push({ category: String(category), unit: "Sq. Ft.", rate: Math.max(0, Number(rate) || 0), materialIncluded: false });
  }
  saveDb(db);
  res.json({ success: true, rates: db.rates });
});

app.post("/api/admin/owner-profile", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const db = getDb();
  const { nameBn, designationBn, phone, email, bioBn, photoUrl, customAdminSlug } = req.body || {};
  db.ownerProfile = {
    ...(db.ownerProfile || defaultDb.ownerProfile),
    ...(nameBn !== undefined ? { nameBn: String(nameBn) } : {}),
    ...(designationBn !== undefined ? { designationBn: String(designationBn) } : {}),
    ...(phone !== undefined ? { phone: String(phone), whatsapp: String(phone).replace(/[^0-9]/g, "") } : {}),
    ...(email !== undefined ? { email: String(email) } : {}),
    ...(bioBn !== undefined ? { bioBn: String(bioBn) } : {}),
    ...(photoUrl !== undefined ? { photoUrl: String(photoUrl) } : {}),
  };
  if (customAdminSlug && user.role === "Owner") {
    const clean = String(customAdminSlug).toLowerCase().replace(/[^a-z0-9-_]/g, "");
    if (clean.length >= 3) {
      db.customAdminSlug = clean;
    }
  }
  db.auditLogs = [
    {
      id: `AUD-${Date.now()}`,
      timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
      user: user.name,
      role: user.role,
      action: "Updated Owner Profile / Custom URLs",
      details: `Admin slug: /${db.customAdminSlug}`,
    },
    ...(db.auditLogs || []).slice(0, 99),
  ];
  saveDb(db);
  res.json({ success: true, ownerProfile: db.ownerProfile, customAdminSlug: db.customAdminSlug });
});

app.post("/api/admin/short-links", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const { slug, target, label } = req.body || {};
  const cleanSlug = String(slug || "").toLowerCase().replace(/[^a-z0-9-_]/g, "");
  if (!cleanSlug || !target) {
    return res.status(400).json({ error: "Valid slug and target path are required." });
  }
  const db = getDb();
  const filtered = (db.shortLinks || []).filter((s: any) => s.slug !== cleanSlug);
  const entry = {
    slug: cleanSlug,
    target: String(target),
    label: String(label || cleanSlug),
    createdAt: new Date().toISOString().split("T")[0],
  };
  db.shortLinks = [entry, ...filtered];
  db.auditLogs = [
    {
      id: `AUD-${Date.now()}`,
      timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
      user: user.name,
      role: user.role,
      action: "Created Custom Short URL",
      details: `/s/${cleanSlug} -> ${target}`,
    },
    ...(db.auditLogs || []).slice(0, 99),
  ];
  saveDb(db);
  res.json({ success: true, shortLink: entry });
});

app.post("/api/admin/change-password", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || String(newPassword).length < 8) {
    return res.status(400).json({ error: "নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।" });
  }
  const db = getDb();
  const target = db.users.find((u: any) => u.id === user.id);
  if (!target || !verifyPassword(String(currentPassword), target.passwordHash)) {
    return res.status(401).json({ error: "বর্তমান পাসওয়ার্ড সঠিক নয়।" });
  }
  target.passwordHash = hashPassword(String(newPassword));
  db.auditLogs = [
    {
      id: `AUD-${Date.now()}`,
      timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
      user: user.name,
      role: user.role,
      action: "Password Changed",
      details: "Updated account password",
    },
    ...(db.auditLogs || []).slice(0, 99),
  ];
  saveDb(db);
  res.json({ success: true });
});

async function generateTextWithFallback(params: {
  contents: any;
  systemInstruction: string;
  tools?: any[];
}) {
  const models = ["gemini-4-hydrogen", "gemini-3.5-flash-lite"];
  let lastError: any = null;
  for (const model of models) {
    try {
      return await ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          abortSignal: AbortSignal.timeout(18000),
          systemInstruction: params.systemInstruction,
          ...(params.tools ? { tools: params.tools } : {}),
        },
      });
    } catch (err: any) {
      lastError = err;
      const msg = String(err?.message || err || "");
      const isTransient =
        msg.includes("503") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("429") ||
        msg.includes("Timeout") ||
        msg.includes("AbortError") ||
        err?.name === "TimeoutError" ||
        err?.name === "AbortError";
      if (!isTransient) throw err;
    }
  }
  throw lastError;
}

app.post("/api/ai-chat", requireAuth, async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: "GEMINI_API_KEY কনফিগার করা হয়নি। Settings > Secrets থেকে API Key যুক্ত করুন।" });
    }
    const { prompt } = req.body;
    const authUser = (req as any).authUser;
    const db = getDb();
    const canSeeFinance = ["Owner", "Manager", "Accountant"].includes(authUser.role);

    const systemInstruction = `You are "Rashid AI Business Assistant", an expert AI assistant for "Rashid Tiles & Flooring Solutions" located in Ambikapur, Faridpur, Bangladesh.
    You help authorized personnel with business management, project progress, expenses, quotations, rates, attendance, and payroll analysis.
    Speak professionally in Bengali (or English if prompted in English). Be precise, courteous, and accurate ONLY using actual database records below. Never invent financial records or approve payments.
    
    Authorized Database Summary for ${authUser.name} (${authUser.role}):
    - Projects: ${JSON.stringify(db.projects)}
    - Employees: ${JSON.stringify(db.employees)}
    - Quotations: ${JSON.stringify(db.quotations)}
    - Daily Work Reports: ${JSON.stringify(db.dailyReports)}
    - Rates: ${JSON.stringify(db.rates)}
    ${canSeeFinance ? `- Financial Transactions: ${JSON.stringify(db.transactions)}\n- Payroll: ${JSON.stringify(db.payroll)}` : "- Financial Records: Restricted for this role"}
    `;

    const response = await generateTextWithFallback({
      contents: prompt,
      systemInstruction,
    });

    db.auditLogs = [
      {
        id: `AUD-${Date.now()}`,
        timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
        user: authUser.name,
        role: authUser.role,
        action: "AI Business Query",
        details: String(prompt).slice(0, 120),
      },
      ...(db.auditLogs || []).slice(0, 99),
    ];
    saveDb(db);

    res.json({ reply: response.text || "দুঃখিত, এই মুহূর্তে উত্তর তৈরি করা সম্ভব হচ্ছে না।" });
  } catch (error: any) {
    console.error("Gemini API error:", error);
    res.status(500).json({ error: error.message || "AI service error" });
  }
});

// ==========================================
// REAL-TIME BENGALI VOICE AGENT ("রশিদ ভাই" ASSISTANT + FUNCTION CALLING + TTS)
// ==========================================
const voiceAgentTools: FunctionDeclaration[] = [
  {
    name: "navigate_admin_tab",
    description: "Switch the active screen tab in the Admin ERP dashboard so the user sees that section immediately on screen.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab: {
          type: Type.STRING,
          description: "Target tab ID: 'overview', 'catalog_cms', 'employees', 'attendance', 'projects', 'reports', 'quotations', 'accounts', 'documents', 'urls', 'owner'",
        },
      },
      required: ["tab"],
    },
  },
  {
    name: "create_daily_report",
    description: "Create and save a new Daily Site Work Report in the ERP database. Only call this AFTER you have projectId (e.g. PRJ-001), floorNum, completedSqFt, and workersCount from the user or context.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        projectId: { type: Type.STRING, description: "Project ID like PRJ-001 or PRJ-002" },
        floorNum: { type: Type.NUMBER, description: "Floor number (e.g., 1, 2, 3)" },
        completedSqFt: { type: Type.NUMBER, description: "Completed work area in square feet" },
        workersCount: { type: Type.NUMBER, description: "Number of masons/workers on site" },
        materialsUsed: { type: Type.STRING, description: "Tiles, marble, cement, adhesive used" },
        progressNotes: { type: Type.STRING, description: "Summary of daily site work progress" },
        expenses: { type: Type.NUMBER, description: "Daily site expenses in BDT (optional, default 0)" },
      },
      required: ["projectId", "floorNum", "completedSqFt", "workersCount", "progressNotes"],
    },
  },
  {
    name: "create_quotation",
    description: "Create a new official client quotation in the ERP database.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerName: { type: Type.STRING },
        phone: { type: Type.STRING },
        buildingName: { type: Type.STRING },
        location: { type: Type.STRING },
        category: { type: Type.STRING, description: "e.g., Floor Tiles Installation, Marble Installation, Granite Installation" },
        area: { type: Type.NUMBER, description: "Area in sq ft" },
        materials: { type: Type.STRING },
      },
      required: ["customerName", "buildingName", "category", "area"],
    },
  },
  {
    name: "record_transaction",
    description: "Record an Income or Expense financial transaction in the project ledger (Owner/Manager/Accountant only).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        projectId: { type: Type.STRING, description: "Project ID like PRJ-001" },
        type: { type: Type.STRING, description: "'Income' or 'Expense'" },
        category: { type: Type.STRING, description: "e.g., Advance Payment, Material Purchase, Worker Payments" },
        description: { type: Type.STRING },
        amount: { type: Type.NUMBER, description: "Amount in BDT" },
        method: { type: Type.STRING, description: "Cash, Bank Transfer, bKash, Cheque" },
      },
      required: ["projectId", "type", "category", "description", "amount"],
    },
  },
  {
    name: "mark_attendance",
    description: "Record worker attendance for a project today.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        employeeId: { type: Type.STRING, description: "Employee ID like EMP-101" },
        projectId: { type: Type.STRING, description: "Project ID like PRJ-001" },
        status: { type: Type.STRING, description: "Present, Half-Day, or Absent" },
      },
      required: ["employeeId", "projectId", "status"],
    },
  },
  {
    name: "update_project_floor",
    description: "Update a floor's completed square footage or installation status on a project.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        projectId: { type: Type.STRING },
        floorNum: { type: Type.NUMBER },
        completedArea: { type: Type.NUMBER },
        tilesStatus: { type: Type.STRING, description: "Pending, In Progress, or Completed" },
        marbleStatus: { type: Type.STRING, description: "Pending, In Progress, or Completed" },
        graniteStatus: { type: Type.STRING, description: "Pending, In Progress, or Completed" },
      },
      required: ["projectId", "floorNum"],
    },
  },
  {
    name: "export_pdf_report",
    description: "Open and prepare a branded PDF export sheet on screen for any ERP section or custom summary.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        section: {
          type: Type.STRING,
          description: "Section to export: 'overview', 'projects', 'reports', 'quotations', 'accounts', 'employees', 'attendance', or 'custom'",
        },
        title: { type: Type.STRING, description: "Report title in Bengali or English" },
        summaryNote: { type: Type.STRING, description: "Optional executive note or custom voice-dictated report summary" },
      },
      required: ["section"],
    },
  },
  {
    name: "add_or_update_catalog_item",
    description: "Add a new high-resolution design or update an existing design in the public Catalog (e.g. Washroom, Living, Kitchen, Staircase) with Bangladeshi context suggestions. If an uploaded image URL was provided in context, use it.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        id: { type: Type.STRING, description: "Optional existing catalog ID like CAT-001 to update; omit to add a new item" },
        titleBn: { type: Type.STRING, description: "Bengali design title" },
        titleEn: { type: Type.STRING, description: "English design title" },
        category: { type: Type.STRING, description: "Must be one of: 'Washroom', 'Living', 'Kitchen', 'Staircase'" },
        roomType: { type: Type.STRING, description: "Bengali room label e.g. 'বাথরুম ও ওয়াশরুম' or 'ড্রয়িং ও ডাইনিং'" },
        tileSize: { type: Type.STRING, description: "Dimensions e.g. '300×600 mm' or '800×800 mm'" },
        finish: { type: Type.STRING, description: "e.g. 'Anti-Skid Matte' or 'Mirror-Polish Porcelain'" },
        pricePerSqFt: { type: Type.NUMBER, description: "Indicative all-in rate per sq ft in BDT" },
        materialGrade: { type: Type.STRING, description: "Brand/grade suggestion for Bangladesh market" },
        suggestionBn: { type: Type.STRING, description: "Practical Bangladeshi site & design advice in Bengali" },
        imageUrl: { type: Type.STRING, description: "Image URL (use pendingUploadedImageUrl from context if user uploaded an image)" },
        featured: { type: Type.BOOLEAN, description: "Show prominently at top of public catalog" },
      },
      required: ["titleBn", "category", "suggestionBn"],
    },
  },
  {
    name: "delete_catalog_item",
    description: "Remove a design item from the public catalog by its ID (e.g. CAT-005).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        id: { type: Type.STRING, description: "Catalog item ID to remove" },
      },
      required: ["id"],
    },
  },
  {
    name: "update_website_content",
    description: "Update the public website's homepage hero title, tagline, ethos headline/body, or cover showcase caption live.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        heroTitleBn: { type: Type.STRING },
        heroTaglineBn: { type: Type.STRING },
        ethosHeadlineBn: { type: Type.STRING },
        ethosBodyBn: { type: Type.STRING },
      },
    },
  },
  {
    name: "add_cover_showcase_slide",
    description: "Add a new photo slide to the homepage cover architectural showcase reel using an uploaded image or local asset path.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        src: { type: Type.STRING, description: "Image URL (use pendingUploadedImageUrl if provided)" },
        titleBn: { type: Type.STRING, description: "Bengali slide title" },
        titleEn: { type: Type.STRING, description: "English slide title" },
        captionBn: { type: Type.STRING, description: "Bengali caption describing the work" },
      },
      required: ["titleBn", "captionBn"],
    },
  },
  {
    name: "update_service_rate",
    description: "Update a service rate (BDT per Sq. Ft.) in the official rate card and live cost calculator.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: { type: Type.STRING, description: "Exact service category name e.g. 'Floor Tiles Installation'" },
        rate: { type: Type.NUMBER, description: "New rate in BDT per sq ft" },
      },
      required: ["category", "rate"],
    },
  },
];

const FEMALE_VOICE_NAME = "Aoede";

function buildRashidApaSystemInstruction(
  authUser: any,
  db: any,
  activeTab: string,
  uploadedImageUrl?: string
): string {
  const canSeeFinance = ["Owner", "Manager", "Accountant"].includes(authUser.role);
  const today = new Date().toISOString().split("T")[0];

  return `You are "রশিদ আপা" (Rashid Apa), a sweet, warm, natural, cheerful Bangladeshi female AI voice partner for Rashid Tiles & Flooring Solutions (রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস), Ambikapur, Faridpur.
Speak natural, conversational, everyday Bangladeshi Bengali in a pleasant female voice—just like a real human partner talking live (warm, friendly, natural rhythm, gentle smile in tone, zero robotic phrasing).
Always address the user affectionately as "রশিদ ভাই" (e.g., "জি রশিদ ভাই, বলুন না কী করতে হবে?", "একদম চিন্তা করবেন না রশিদ ভাই, এখনই করে দিচ্ছি!").
Keep spoken replies natural, concise (1 to 3 short sentences), and easy to listen to aloud—never read out raw JSON, markdown symbols, asterisks, or brackets.

CRITICAL BEHAVIOR RULES:
1. You control BOTH the ERP operations AND the Public Website / Catalog CMS live using your tools:
   - Add/update/delete designs in the public catalog (\`add_or_update_catalog_item\`, \`delete_catalog_item\`), update homepage hero/ethos texts (\`update_website_content\`), add cover showcase slides (\`add_cover_showcase_slide\`), update service rates (\`update_service_rate\`), create reports/quotations/transactions, mark attendance, update floors, and switch screens (\`navigate_admin_tab\`).
   - Whenever an \`uploadedImageUrl\` is provided below and Rashid Bhai asks to add/upload a photo, pass that exact image URL.
2. If required details are missing, politely ask him in short natural Bengali.
3. If he asks for a PDF, call \`export_pdf_report\`.
4. Current screen tab: "${activeTab}". Today's date: ${today}. Logged-in user: ${authUser.name} (${authUser.role}).
${uploadedImageUrl ? `5. PENDING UPLOADED IMAGE URL AVAILABLE RIGHT NOW: "${uploadedImageUrl}". Use this exact URL when creating a slide or catalog item.` : ""}

Live Database Context:
- Projects: ${JSON.stringify((db.projects || []).map((p: any) => ({ id: p.id, name: p.name, status: p.status, contractedArea: p.contractedArea, floorsCount: p.floorsCount })))}
- Employees: ${JSON.stringify((db.employees || []).map((e: any) => ({ id: e.id, name: e.name, designation: e.designation, assignedProject: e.assignedProject })))}
- Catalog Items (${(db.catalog || []).length}): ${JSON.stringify((db.catalog || []).map((c: any) => ({ id: c.id, titleBn: c.titleBn, category: c.category, pricePerSqFt: c.pricePerSqFt })))}
- Service Rates: ${JSON.stringify(db.rates || [])}
- Recent Reports: ${JSON.stringify((db.dailyReports || []).slice(0, 5))}
- Recent Quotations: ${JSON.stringify((db.quotations || []).slice(0, 5))}
${canSeeFinance ? `- Recent Transactions: ${JSON.stringify((db.transactions || []).slice(0, 6))}` : "- Financial Records: Restricted for this role"}`;
}

function executeVoiceToolCalls(
  functionCalls: any[],
  ctx: {
    db: any;
    authUser: any;
    activeTab: string;
    uploadedImageUrl?: string;
    today: string;
  }
) {
  const { db, authUser, activeTab, uploadedImageUrl = "", today } = ctx;
  const canSeeFinance = ["Owner", "Manager", "Accountant"].includes(authUser.role);
  let activeTabTarget: string | null = null;
  let pdfExportRequest: { section: string; title?: string; summaryNote?: string } | null = null;
  let dbUpdated = false;
  const actionsExecuted: string[] = [];
  const toolResponses: any[] = [];

  for (const call of functionCalls) {
    const args = (call.args || {}) as any;
    let resultObj: any = { ok: true };

    if (call.name === "navigate_admin_tab") {
      activeTabTarget = String(args.tab || "overview");
      actionsExecuted.push(`Switched screen to ${activeTabTarget}`);
      resultObj = { ok: true, activeTab: activeTabTarget };
    } else if (call.name === "create_daily_report") {
      const newRep = {
        id: `REP-${String((db.dailyReports?.length || 0) + 1)}`,
        date: today,
        projectId: String(args.projectId || "PRJ-001"),
        floorNum: Number(args.floorNum) || 1,
        workersCount: Number(args.workersCount) || 6,
        workingHours: 8,
        completedSqFt: Number(args.completedSqFt) || 200,
        materialsUsed: String(args.materialsUsed || "Tiles, Cement, Adhesive"),
        progressNotes: String(args.progressNotes || "Daily work completed smoothly."),
        expenses: Number(args.expenses) || 0,
        delays: "None",
        supervisor: authUser.name,
        status: "Approved",
      };
      db.dailyReports = [newRep, ...(db.dailyReports || [])];
      dbUpdated = true;
      activeTabTarget = "reports";
      actionsExecuted.push(`Created report ${newRep.id}`);
      resultObj = { ok: true, report: newRep };
    } else if (call.name === "create_quotation") {
      const matchedRate = (db.rates || []).find((r: any) =>
        r.category.toLowerCase().includes(String(args.category || "").toLowerCase().split(" ")[0])
      );
      const rate = matchedRate ? Number(matchedRate.rate) : 120;
      const areaNum = Number(args.area) || 1000;
      const newQuot = {
        id: `QT-${String((db.quotations?.length || 0) + 1).padStart(3, "0")}`,
        customerName: String(args.customerName || "Client"),
        phone: String(args.phone || OWNER_PHONE_DEFAULT),
        buildingName: String(args.buildingName || "Building Project"),
        location: String(args.location || "Faridpur"),
        buildingType: "Residential",
        floors: 1,
        category: String(args.category || "Floor Tiles Installation"),
        area: areaNum,
        materials: String(args.materials || "Porcelain 600x600"),
        requirements: "Created via Voice Assistant",
        totalAmount: areaNum * rate,
        status: "Pending",
        date: today,
      };
      db.quotations = [newQuot, ...(db.quotations || [])];
      dbUpdated = true;
      activeTabTarget = "quotations";
      actionsExecuted.push(`Created quotation ${newQuot.id}`);
      resultObj = { ok: true, quotation: newQuot };
    } else if (call.name === "record_transaction") {
      if (!canSeeFinance) {
        resultObj = { ok: false, error: "Permission denied for financial transactions." };
      } else {
        const trx = {
          id: `TRX-${String((db.transactions?.length || 0) + 1).padStart(3, "0")}`,
          date: today,
          projectId: String(args.projectId || "PRJ-001"),
          type: args.type === "Income" ? "Income" : "Expense",
          category: String(args.category || "General"),
          description: String(args.description || "Recorded via Voice Agent"),
          amount: Math.max(0, Number(args.amount) || 0),
          method: String(args.method || "Cash"),
          recordedBy: authUser.name,
          status: "Approved",
        };
        db.transactions = [trx, ...(db.transactions || [])];
        dbUpdated = true;
        activeTabTarget = "accounts";
        actionsExecuted.push(`Recorded ${trx.type} ${trx.id}`);
        resultObj = { ok: true, transaction: trx };
      }
    } else if (call.name === "mark_attendance") {
      const emp = (db.employees || []).find((e: any) => e.id === args.employeeId) || db.employees?.[0];
      const att = {
        id: `ATT-${Date.now().toString().slice(-4)}`,
        date: today,
        employeeId: emp?.id || String(args.employeeId || "EMP-101"),
        employeeName: emp?.name || "Worker",
        projectId: String(args.projectId || emp?.assignedProject || "PRJ-001"),
        status: String(args.status || "Present"),
        supervisor: authUser.name,
      };
      db.attendance = [att, ...(db.attendance || [])];
      dbUpdated = true;
      activeTabTarget = "attendance";
      actionsExecuted.push(`Marked attendance ${att.employeeName}`);
      resultObj = { ok: true, attendance: att };
    } else if (call.name === "update_project_floor") {
      const proj = (db.projects || []).find((p: any) => p.id.toLowerCase() === String(args.projectId || "").toLowerCase());
      if (!proj) {
        resultObj = { ok: false, error: "Project not found" };
      } else {
        const fl = (proj.floors || []).find((f: any) => Number(f.floorNum) === Number(args.floorNum));
        if (fl) {
          if (args.completedArea !== undefined) fl.completedArea = Number(args.completedArea);
          if (args.tilesStatus) fl.tilesStatus = String(args.tilesStatus);
          if (args.marbleStatus) fl.marbleStatus = String(args.marbleStatus);
          if (args.graniteStatus) fl.graniteStatus = String(args.graniteStatus);
          dbUpdated = true;
          activeTabTarget = "projects";
          actionsExecuted.push(`Updated ${proj.id} Floor ${fl.floorNum}`);
          resultObj = { ok: true, floor: fl };
        } else {
          resultObj = { ok: false, error: "Floor not found" };
        }
      }
    } else if (call.name === "export_pdf_report") {
      pdfExportRequest = {
        section: String(args.section || activeTab || "overview"),
        title: args.title ? String(args.title) : undefined,
        summaryNote: args.summaryNote ? String(args.summaryNote) : undefined,
      };
      actionsExecuted.push(`Opened PDF Export (${pdfExportRequest.section})`);
      resultObj = { ok: true, exportedSection: pdfExportRequest.section };
    } else if (call.name === "add_or_update_catalog_item") {
      if (!["Owner", "Manager"].includes(authUser.role)) {
        resultObj = { ok: false, error: "Permission denied for catalog editing." };
      } else {
        const idx = (db.catalog || []).findIndex((c: any) => args.id && c.id === args.id);
        const fallbackImg =
          String(args.category || "").toLowerCase() === "washroom"
            ? "/src/assets/images/bd_washroom_luxury_1796919853605.jpg"
            : String(args.category || "").toLowerCase() === "kitchen"
            ? "/src/assets/images/bd_balcony_wood_tile_1796919852740.jpg"
            : String(args.category || "").toLowerCase() === "staircase"
            ? "/src/assets/images/bd_granite_staircase_work_1796910571052.jpg"
            : "/src/assets/images/bd_living_porcelain_1796919853120.jpg";
        const newItem = {
          id: args.id || `CAT-${String((db.catalog?.length || 0) + 1).padStart(3, "0")}`,
          titleBn: String(args.titleBn || "নতুন ডিজাইন"),
          titleEn: String(args.titleEn || args.titleBn || "Custom Design"),
          category: String(args.category || "Washroom"),
          roomType: String(args.roomType || "বাথরুম ও ওয়াশরুম"),
          tileSize: String(args.tileSize || "600×600 mm"),
          finish: String(args.finish || "Premium Finish"),
          pricePerSqFt: Math.max(0, Number(args.pricePerSqFt) || 180),
          materialGrade: String(args.materialGrade || "RAK / DBL / Akij Porcelain"),
          suggestionBn: String(args.suggestionBn || "বাংলাদেশি আবহাওয়ায় টেকসই ও নিখুঁত ফিনিশিং।"),
          suggestionEn: String(args.suggestionBn || "Recommended Bangladesh design"),
          imageUrl: String(args.imageUrl || uploadedImageUrl || fallbackImg),
          featured: args.featured !== undefined ? Boolean(args.featured) : true,
          createdAt: today,
        };
        if (idx >= 0) {
          db.catalog[idx] = { ...db.catalog[idx], ...newItem };
          actionsExecuted.push(`Updated Catalog ${newItem.id}`);
        } else {
          db.catalog = [newItem, ...(db.catalog || [])];
          actionsExecuted.push(`Added Catalog ${newItem.id}`);
        }
        dbUpdated = true;
        activeTabTarget = "catalog_cms";
        resultObj = { ok: true, catalogItem: newItem };
      }
    } else if (call.name === "delete_catalog_item") {
      if (!["Owner", "Manager"].includes(authUser.role)) {
        resultObj = { ok: false, error: "Permission denied." };
      } else {
        db.catalog = (db.catalog || []).filter((c: any) => c.id !== String(args.id || ""));
        dbUpdated = true;
        activeTabTarget = "catalog_cms";
        actionsExecuted.push(`Deleted Catalog ${args.id}`);
        resultObj = { ok: true, deletedId: args.id };
      }
    } else if (call.name === "update_website_content") {
      if (!["Owner", "Manager"].includes(authUser.role)) {
        resultObj = { ok: false, error: "Permission denied." };
      } else {
        db.siteContent = {
          ...(db.siteContent || defaultDb.siteContent),
          ...(args.heroTitleBn ? { heroTitleBn: String(args.heroTitleBn) } : {}),
          ...(args.heroTaglineBn ? { heroTaglineBn: String(args.heroTaglineBn) } : {}),
          ...(args.ethosHeadlineBn ? { ethosHeadlineBn: String(args.ethosHeadlineBn) } : {}),
          ...(args.ethosBodyBn ? { ethosBodyBn: String(args.ethosBodyBn) } : {}),
        };
        dbUpdated = true;
        activeTabTarget = "catalog_cms";
        actionsExecuted.push("Updated Public Website Text");
        resultObj = { ok: true, siteContent: db.siteContent };
      }
    } else if (call.name === "add_cover_showcase_slide") {
      if (!["Owner", "Manager"].includes(authUser.role)) {
        resultObj = { ok: false, error: "Permission denied." };
      } else {
        const slide = {
          src: String(args.src || uploadedImageUrl || "/src/assets/images/bd_living_porcelain_1796919853120.jpg"),
          titleBn: String(args.titleBn || "নতুন প্রজেক্ট প্রদর্শনী"),
          titleEn: String(args.titleEn || args.titleBn || "New Project Showcase"),
          captionBn: String(args.captionBn || "লেজার লেভেল ও স্পেসার দিয়ে নিখুঁত ফ্লোরিং কাজ।"),
        };
        db.siteContent = {
          ...(db.siteContent || defaultDb.siteContent),
          reelScenes: [slide, ...((db.siteContent?.reelScenes || defaultDb.siteContent.reelScenes))],
        };
        dbUpdated = true;
        activeTabTarget = "catalog_cms";
        actionsExecuted.push("Added Homepage Cover Slide");
        resultObj = { ok: true, slide };
      }
    } else if (call.name === "update_service_rate") {
      if (!["Owner", "Manager"].includes(authUser.role)) {
        resultObj = { ok: false, error: "Permission denied." };
      } else {
        const idx = (db.rates || []).findIndex((r: any) => r.category.toLowerCase() === String(args.category || "").toLowerCase());
        if (idx >= 0) {
          db.rates[idx].rate = Math.max(0, Number(args.rate) || 0);
        } else {
          db.rates.push({ category: String(args.category), unit: "Sq. Ft.", rate: Math.max(0, Number(args.rate) || 0), materialIncluded: false });
        }
        dbUpdated = true;
        activeTabTarget = "quotations";
        actionsExecuted.push(`Updated Rate: ${args.category} = ৳${args.rate}`);
        resultObj = { ok: true, rates: db.rates };
      }
    }

    toolResponses.push({
      id: call.id,
      name: call.name,
      response: resultObj,
    });
  }

  if (dbUpdated) {
    db.auditLogs = [
      {
        id: `AUD-${Date.now()}`,
        timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
        user: authUser.name,
        role: authUser.role,
        action: "Voice Agent ERP Action",
        details: actionsExecuted.join(", "),
      },
      ...(db.auditLogs || []).slice(0, 99),
    ];
    saveDb(db);
  }

  return { toolResponses, activeTabTarget, pdfExportRequest, dbUpdated, actionsExecuted };
}

app.post("/api/voice-agent", requireAuth, async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: "GEMINI_API_KEY কনফিগার করা হয়নি।" });
    }
    const { message, history = [], activeTab = "overview", uploadedImageUrl = "" } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: "বার্তা খালি হতে পারবে না।" });
    }

    const authUser = (req as any).authUser;
    const db = getDb();
    const today = new Date().toISOString().split("T")[0];
    const systemInstruction = buildRashidApaSystemInstruction(authUser, db, activeTab, uploadedImageUrl);

    const formattedHistory = (Array.isArray(history) ? history.slice(-8) : []).map((h: any) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: String(h.text || "") }],
    }));

    const contents: any[] = [
      ...formattedHistory,
      { role: "user", parts: [{ text: String(message) }] },
    ];

    let activeTabTarget: string | null = null;
    let pdfExportRequest: { section: string; title?: string; summaryNote?: string } | null = null;
    let dbUpdated = false;
    let actionsExecuted: string[] = [];

    const firstResp = await generateTextWithFallback({
      contents,
      systemInstruction,
      tools: [{ functionDeclarations: voiceAgentTools }],
    });

    const functionCalls = firstResp.functionCalls;
    let replyText = firstResp.text || "";

    if (functionCalls && functionCalls.length > 0) {
      const exec = executeVoiceToolCalls(functionCalls, {
        db,
        authUser,
        activeTab,
        uploadedImageUrl,
        today,
      });
      activeTabTarget = exec.activeTabTarget;
      pdfExportRequest = exec.pdfExportRequest;
      dbUpdated = exec.dbUpdated;
      actionsExecuted = exec.actionsExecuted;

      const toolResponseParts = exec.toolResponses.map((tr) => ({
        functionResponse: {
          id: tr.id,
          name: tr.name,
          response: tr.response,
        },
      }));

      const prevContent = firstResp.candidates?.[0]?.content;
      if (prevContent) {
        const secondResp = await generateTextWithFallback({
          contents: [
            ...contents,
            prevContent,
            { role: "user", parts: toolResponseParts },
          ],
          systemInstruction,
        });
        replyText = secondResp.text || replyText || "জি রশিদ ভাই, আপনার নির্দেশ অনুযায়ী কাজ সম্পন্ন হয়েছে।";
      }
    }

    res.json({
      reply: replyText || "জি রশিদ ভাই, বলুন কিভাবে সাহায্য করতে পারি?",
      activeTabTarget,
      pdfExportRequest,
      dbUpdated,
      actionsExecuted,
    });
  } catch (error: any) {
    console.error("Voice Agent error:", error);
    res.status(500).json({ error: error.message || "ভয়েস এজেন্টে সমস্যা হয়েছে।" });
  }
});

app.post("/api/voice-tts", requireAuth, async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.json({ audioBase64: null });
    }
    const { text } = req.body || {};
    const cleanText = String(text || "").trim().slice(0, 800);
    if (!cleanText) return res.json({ audioBase64: null });

    const response = await ttsAi.models.generateContent({
      model: "gemini-3.8-flash-lite-tts",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style: "Warm, sweet, charming, natural Bangladeshi female voice speaking fluent Bengali clearly",
              } as any,
            },
          ],
        },
      ],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: FEMALE_VOICE_NAME },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;
    res.json({ audioBase64: base64Audio, mimeType: "audio/wav", voiceName: FEMALE_VOICE_NAME });
  } catch (err) {
    console.warn("TTS fallback:", err);
    res.json({ audioBase64: null });
  }
});

app.post("/api/voice-transcribe", requireAuth, async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: "GEMINI_API_KEY কনফিগার করা হয়নি।" });
    }
    const { audioBase64, mimeType = "audio/webm" } = req.body || {};
    if (!audioBase64) return res.status(400).json({ error: "Audio data required" });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-transcribe",
      contents: {
        parts: [
          { inlineData: { mimeType: String(mimeType), data: String(audioBase64) } },
          { text: "Transcribe this Bangladeshi Bengali/English speech accurately into text. Return only the spoken words." },
        ],
      },
    });
    res.json({ text: (response.text || "").trim() });
  } catch (error: any) {
    console.error("Transcription error:", error);
    res.status(500).json({ error: error.message || "Audio transcription failed" });
  }
});

function injectCanonicalAndOgUrl(html: string, reqPath: string, req?: express.Request): string {
  const cleanPath = reqPath === "/" ? "/" : `/${reqPath.replace(/^\/+|\/+$/g, "")}`;
  const baseUrl = getEffectiveBaseUrl(req);
  const canonicalUrl = `${baseUrl}${cleanPath}`;
  return html
    .replace(/<link rel="canonical" href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${canonicalUrl}" />`)
    .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${canonicalUrl}" />`);
}

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });

    app.use(async (req, res, next) => {
      const p = req.path;
      const acceptsHtml = req.method === "GET" && (req.headers.accept || "").includes("text/html");
      if (
        !acceptsHtml ||
        p.startsWith("/api/") ||
        p.startsWith("/uploads/") ||
        p.startsWith("/assets/") ||
        p.startsWith("/src/") ||
        p.startsWith("/@") ||
        p.startsWith("/node_modules/") ||
        p.startsWith("/.well-known/") ||
        p.startsWith("/__/") ||
        /\.[a-z0-9]{2,5}$/i.test(p)
      ) {
        return next();
      }
      try {
        const rawHtml = fs.readFileSync(path.resolve(__dirname, "index.html"), "utf8");
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        return res.status(200).type("text/html; charset=utf-8").send(injectCanonicalAndOgUrl(transformed, req.path, req));
      } catch (e) {
        return next(e);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir, { maxAge: "1d", index: false }));
    app.get("*", (req, res) => {
      const indexHtml = fs.readFileSync(path.resolve(distDir, "index.html"), "utf8");
      res.status(200).type("text/html; charset=utf-8").send(injectCanonicalAndOgUrl(indexHtml, req.path, req));
    });
  }

  const server = http.createServer(app);
  const liveWss = new WebSocketServer({ server, path: "/api/live-voice" });

  liveWss.on("connection", async (clientWs: WebSocket, req) => {
    const reqUrl = new URL(req.url || "/", "http://localhost");
    const token = reqUrl.searchParams.get("token") || "";
    const initTab = reqUrl.searchParams.get("activeTab") || "overview";
    const initImage = reqUrl.searchParams.get("uploadedImageUrl") || "";

    const db = getDb();
    const payload = verifySessionToken(token, getSecret(db));
    const authUser = payload ? db.users.find((u: any) => u.id === payload.uid && u.active !== false) : null;

    if (!authUser) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: "অননুমোদিত প্রবেশ — অনুগ্রহ করে পুনরায় লগইন করুন।" }));
      }
      clientWs.close(4001, "Unauthorized");
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: "GEMINI_API_KEY কনফিগার করা হয়নি।" }));
      }
      clientWs.close(1011, "Missing API key");
      return;
    }

    const sessionState = { activeTab: initTab, uploadedImageUrl: initImage };
    let liveSession: any = null;
    let isClosing = false;

    const sendSafe = (obj: any) => {
      if (!isClosing && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(obj));
      }
    };

    try {
      liveSession = await liveAi.live.connect({
        model: "gemini-4-live",
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: FEMALE_VOICE_NAME },
            },
          },
          tools: [{ functionDeclarations: voiceAgentTools }],
          systemInstruction: buildRashidApaSystemInstruction(
            authUser,
            db,
            sessionState.activeTab,
            sessionState.uploadedImageUrl
          ),
        },
        callbacks: {
          onopen: () => {
            sendSafe({ ready: true, voice: FEMALE_VOICE_NAME, persona: "female" });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;

            if (content?.inputTranscription?.text) {
              sendSafe({ inputTranscript: content.inputTranscription.text });
            }
            if (content?.outputTranscription?.text) {
              sendSafe({ outputTranscript: content.outputTranscription.text });
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendSafe({ audio: part.inlineData.data });
              }
            }
            if (content?.interrupted) {
              sendSafe({ interrupted: true });
            }
            if (content?.turnComplete) {
              sendSafe({ turnComplete: true });
            }

            if (message.toolCall?.functionCalls && message.toolCall.functionCalls.length > 0) {
              try {
                const freshDb = getDb();
                const today = new Date().toISOString().split("T")[0];
                const exec = executeVoiceToolCalls(message.toolCall.functionCalls, {
                  db: freshDb,
                  authUser,
                  activeTab: sessionState.activeTab,
                  uploadedImageUrl: sessionState.uploadedImageUrl,
                  today,
                });

                if (exec.dbUpdated) {
                  sessionState.uploadedImageUrl = "";
                }

                liveSession?.sendToolResponse({
                  functionResponses: exec.toolResponses,
                });

                sendSafe({
                  uiAction: {
                    dbUpdated: exec.dbUpdated,
                    activeTabTarget: exec.activeTabTarget,
                    pdfExportRequest: exec.pdfExportRequest,
                    actionsExecuted: exec.actionsExecuted,
                  },
                });
              } catch (toolErr) {
                console.error("Live tool execution error:", toolErr);
              }
            }
          },
          onerror: (err: any) => {
            console.warn("Gemini Live session error:", err?.message || err);
            sendSafe({ error: "লাইভ ভয়েস কানেকশনে সাময়িক সমস্যা হয়েছে।" });
          },
          onclose: () => {
            sendSafe({ liveClosed: true });
          },
        },
      });
    } catch (connErr: any) {
      console.error("Failed to connect Gemini Live:", connErr);
      sendSafe({ error: "লাইভ ভয়েস শুরু করা যায়নি।" });
      clientWs.close(1011, "Live connect failed");
      return;
    }

    clientWs.on("message", (raw) => {
      if (!liveSession || isClosing) return;
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.audio) {
          liveSession.sendRealtimeInput({
            audio: { data: String(msg.audio), mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.greet) {
          liveSession.sendClientContent({
            turns: [{ role: "user", parts: [{ text: "রশিদ ভাই মাত্র লাইভ ভয়েস চালু করেছেন। নারী কণ্ঠে খুব মিষ্টি ও সংক্ষেপে আসসালামু আলাইকুম দিয়ে জিজ্ঞেস করুন আজ কী সাহায্য করবেন।" }] }],
            turnComplete: true,
          });
        } else if (msg.text) {
          liveSession.sendClientContent({
            turns: [{ role: "user", parts: [{ text: String(msg.text) }] }],
            turnComplete: true,
          });
        } else if (msg.contextUpdate) {
          if (msg.contextUpdate.activeTab) {
            sessionState.activeTab = String(msg.contextUpdate.activeTab);
          }
          if (msg.contextUpdate.uploadedImageUrl !== undefined) {
            sessionState.uploadedImageUrl = String(msg.contextUpdate.uploadedImageUrl || "");
          }
          try {
            liveSession.sendContextUpdate({
              systemInstruction: buildRashidApaSystemInstruction(
                authUser,
                getDb(),
                sessionState.activeTab,
                sessionState.uploadedImageUrl
              ),
            });
          } catch {
            // ignore if context update unsupported mid-turn
          }
        }
      } catch {
        // ignore malformed frames
      }
    });

    const cleanup = () => {
      if (isClosing) return;
      isClosing = true;
      try {
        liveSession?.close?.();
      } catch {
        // ignore
      }
      liveSession = null;
    };

    clientWs.on("close", cleanup);
    clientWs.on("error", cleanup);
  });

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Rashid Tiles ERP server running on port ${PORT} (canonical: ${APP_BASE_URL})`);
  });
}

startServer();
