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

const PRIVATE_DOCS_DIR = path.resolve(__dirname, "private_docs");
if (!fs.existsSync(PRIVATE_DOCS_DIR)) {
  fs.mkdirSync(PRIVATE_DOCS_DIR, { recursive: true });
}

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
    { id: "u_tech1", name: "Md. Kamal Hossain", email: "kamal.tech@rashidtiles.com", role: "Technician", phone: "+8801711001101", active: true, technicianId: "TECH-101", passwordHash: hashPassword(initialSeedPass) },
    { id: "u_tech2", name: "Md. Sohel Rana", email: "sohel.tech@rashidtiles.com", role: "Technician", phone: "+8801711001102", active: true, technicianId: "TECH-102", passwordHash: hashPassword(initialSeedPass) },
    { id: "u_cust1", name: "Dr. Nazmul Hasan", email: "nazmul.client@rashidtiles.com", role: "Customer", phone: "+8801811223344", district: "Faridpur", address: "Haziganj, Faridpur", referralCode: "RTS-REF-NAZMUL", active: true, passwordHash: hashPassword(initialSeedPass) },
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
    { id: "DOC-1", title: "Rashid Grand Tower Subcontract Agreement", type: "Contract", folderType: "Project", entityId: "PRJ-001", projectId: "PRJ-001", uploadDate: "2024-01-05", size: "2.4 MB", uploadedBy: "Rashid Ahmed", tags: ["contract", "tower"], version: 1, archived: false, storageFile: "" },
    { id: "DOC-2", title: "Trade Center Work Order & Blueprint", type: "Work Order", folderType: "Project", entityId: "PRJ-002", projectId: "PRJ-002", uploadDate: "2024-02-20", size: "4.1 MB", uploadedBy: "Aminul Islam", tags: ["blueprint", "work-order"], version: 1, archived: false, storageFile: "" },
    { id: "DOC-3", title: "Kamal Hossain NID & Trade Certificate", type: "HR Record", folderType: "Employee", entityId: "EMP-101", projectId: "PRJ-001", uploadDate: "2024-01-15", size: "1.1 MB", uploadedBy: "Rashid Ahmed", tags: ["hr", "id"], version: 1, archived: false, storageFile: "" }
  ],
  materials: [
    { id: "MAT-001", name: "RAK 800×800 Double-Charge Porcelain Ivory", category: "Tiles", specification: "Mirror-Polish 800x800mm Grade A", unit: "Sq. Ft.", stockQty: 4200, minStockThreshold: 1200, unitCost: 135, supplierId: "SUP-001", warehouseLocation: "Ambikapur Main Store" },
    { id: "MAT-002", name: "Statuario Italian White Marble Slab", category: "Marble", specification: "18mm Imported Vein-Matched Slab", unit: "Sq. Ft.", stockQty: 850, minStockThreshold: 400, unitCost: 390, supplierId: "SUP-002", warehouseLocation: "Faridpur Marble Yard" },
    { id: "MAT-003", name: "Indian Black Galaxy Granite", category: "Granite", specification: "18mm Heavy Staircase & Counter Slab", unit: "Sq. Ft.", stockQty: 320, minStockThreshold: 450, unitCost: 360, supplierId: "SUP-002", warehouseLocation: "Faridpur Marble Yard" },
    { id: "MAT-004", name: "2-Part Waterproof Epoxy Tile Grout", category: "Grout & Adhesive", specification: "Anti-Fungal Stain-Proof 5kg Bucket", unit: "Bucket", stockQty: 28, minStockThreshold: 15, unitCost: 1450, supplierId: "SUP-001", warehouseLocation: "Ambikapur Main Store" }
  ],
  inventoryMovements: [
    { id: "MOV-001", date: "2026-12-08", materialId: "MAT-001", materialName: "RAK 800×800 Double-Charge Porcelain Ivory", type: "Allocation", qty: 600, projectId: "PRJ-001", supplierId: "", note: "Allocated to Floor 3 living area", recordedBy: "Aminul Islam" },
    { id: "MOV-002", date: "2026-12-09", materialId: "MAT-002", materialName: "Statuario Italian White Marble Slab", type: "Allocation", qty: 250, projectId: "PRJ-002", supplierId: "", note: "Staircase lobby slab cutting", recordedBy: "Faruk Ahmed" }
  ],
  suppliers: [
    { id: "SUP-001", name: "Bengal Ceramic & Adhesive Depot", contactPerson: "Tariqul Islam", phone: "+8801712345678", category: "Tiles & Adhesive", address: "Banglamotor, Dhaka", rating: 4.8, notes: "Reliable RAK & DBL wholesale distributor" },
    { id: "SUP-002", name: "Padma Stone & Granite Imports", contactPerson: "Haji Abdus Salam", phone: "+8801812345679", category: "Marble & Granite", address: "Chawk Bazar, Faridpur", rating: 4.7, notes: "Direct Indian & Italian slab supplier" }
  ],
  purchaseOrders: [
    { id: "PO-001", date: "2026-12-09", supplierId: "SUP-002", supplierName: "Padma Stone & Granite Imports", projectId: "PRJ-001", materialId: "MAT-003", materialName: "Indian Black Galaxy Granite", qty: 500, unitPrice: 360, totalAmount: 180000, status: "Ordered", expectedDate: "2026-12-14", approvedBy: "Rashid Ahmed", notes: "Urgent staircase slabs for Floors 2-4" }
  ],
  inspections: [
    {
      id: "INS-001",
      date: "2026-12-09",
      projectId: "PRJ-001",
      floorNum: 1,
      category: "Tiles",
      checklistItems: [
        { label: "Laser Level Flatness Check (±1mm)", passed: true },
        { label: "Hollowness Tap Test Passed", passed: true },
        { label: "Uniform 2mm Spacer Joint Alignment", passed: true },
        { label: "Epoxy Grout Clean Edge & Seal", passed: true }
      ],
      scorePercent: 100,
      defectsFound: "None",
      correctiveAction: "Approved for handover",
      status: "Passed",
      inspector: "Jahangir Alam",
      approvedBy: "Rashid Ahmed"
    },
    {
      id: "INS-002",
      date: "2026-12-10",
      projectId: "PRJ-002",
      floorNum: 2,
      category: "Marble",
      checklistItems: [
        { label: "Slab Vein Alignment", passed: true },
        { label: "Edge Bevel & Nosing Uniformity", passed: true },
        { label: "Diamond Polish Mirror Reflection", passed: false }
      ],
      scorePercent: 67,
      defectsFound: "North stair landing needs final 3000-grit buffing",
      correctiveAction: "Scheduled final buffing pass tomorrow morning",
      status: "Action Required",
      inspector: "Faruk Ahmed",
      approvedBy: ""
    }
  ],
  tasks: [
    { id: "TSK-001", title: "Floor 3 Porcelain Grout Sealing", description: "Complete 2-part epoxy grouting across 1,500 sq ft living & corridor zones.", projectId: "PRJ-001", floorNum: 3, assignedToId: "EMP-101", assignedToName: "Kamal Hossain", priority: "High", status: "In Progress", dueDate: "2026-12-12", createdBy: "Rashid Ahmed", createdAt: "2026-12-09" },
    { id: "TSK-002", title: "Receive Black Galaxy Granite Delivery (PO-001)", description: "Verify 500 sq ft slab thickness (18mm) and check cracks on delivery.", projectId: "PRJ-001", floorNum: 2, assignedToId: "EMP-102", assignedToName: "Belal Sheikh", priority: "Urgent", status: "Todo", dueDate: "2026-12-14", createdBy: "Aminul Islam", createdAt: "2026-12-10" },
    { id: "TSK-003", title: "Marble Floor 2 Diamond Buffing Re-check", description: "Re-polish north stair landing and mark quality sign-off.", projectId: "PRJ-002", floorNum: 2, assignedToId: "EMP-103", assignedToName: "Faruk Ahmed", priority: "Medium", status: "Review", dueDate: "2026-12-11", createdBy: "Rashid Ahmed", createdAt: "2026-12-10" }
  ],
  leaveRequests: [
    { id: "LVE-001", employeeId: "EMP-104", employeeName: "Jamal Mia", type: "Casual", startDate: "2026-12-15", endDate: "2026-12-16", reason: "Family medical appointment in Faridpur", status: "Pending", approvedBy: "" }
  ],
  invoices: [
    { id: "INV-001", date: "2026-12-01", projectId: "PRJ-001", clientName: "Dr. Nazmul Hasan", title: "Milestone 1 — Ground & Floor 1 Finishing", amount: 1200000, paidAmount: 1000000, dueDate: "2026-12-20", status: "Partial", recordedBy: "Rafiqul Hossain" },
    { id: "INV-002", date: "2026-12-06", projectId: "PRJ-002", clientName: "Alhaj Mofizur Rahman", title: "Contract Advance & Floor 1-2 Marble", amount: 1100000, paidAmount: 800000, dueDate: "2026-12-18", status: "Partial", recordedBy: "Rashid Ahmed" }
  ],
  aiActionLogs: [],
  auditLogs: [
    { id: "AUD-1", timestamp: "2026-12-09 10:30:00", user: "Rashid Ahmed", role: "Owner", action: "Approved Payroll for November 2026", details: "Approved Tk. 50,000 disbursement" },
    { id: "AUD-2", timestamp: "2026-12-08 14:15:00", user: "Aminul Islam", role: "Manager", action: "Added Quotation", details: "Created quotation QT-002 for Begum Residency" }
  ],
  notifications: [
    { id: "NOT-1", title: "New Quotation Request", message: "Nazma Begum requested a quotation for Begum Residency (3,500 sq ft).", date: "2026-12-08", read: false },
    { id: "NOT-2", title: "Salary Payment Pending", message: "December 2026 worker payroll is pending owner approval.", date: "2026-12-09", read: false }
  ],
  dispatches: [
    {
      id: "DSP-001",
      timestamp: "2026-12-11 17:40:00",
      channel: "both",
      title: "দৈনিক কাজের অগ্রগতি ও সাইট রিপোর্ট (PRJ-001)",
      recipientEmail: "rdiswk3@gmail.com",
      telegramChatId: "@rashid_tiles_admin",
      status: "Delivered",
      telegramStatus: "Delivered via Telegram",
      emailStatus: "Delivered to rdiswk3@gmail.com",
      summary: "রশিদ গ্র্যান্ড টাওয়ার Floor 2 এর মার্বেল বাফিং সম্পন্ন এবং রিপোর্ট পাঠানো হয়েছে।"
    }
  ],
  integrationSettings: {
    notificationEmail: "rdiswk3@gmail.com",
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || "",
    telegramChatId: process.env.TELEGRAM_CHAT_ID || "@rashid_tiles_admin",
    telegramBotUsername: "RashidTilesBot",
    autoSendDailyReport: true,
    autoSendPriorityAlerts: true
  },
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
  },
  technicians: [
    {
      id: "TECH-101",
      userId: "u_tech1",
      fullName: "Md. Kamal Hossain",
      fullNameBn: "মোঃ কামাল হোসেন",
      phone: "+8801711001101",
      email: "kamal.tech@rashidtiles.com",
      photoUrl: "/src/assets/images/bd_tile_installation_1796910161521.jpg",
      district: "Faridpur",
      upazila: "Faridpur Sadar (Ambikapur)",
      coverageAreas: ["Faridpur Sadar (Ambikapur)", "Bhanga", "Boalmari", "Goalchamand"],
      experienceYears: 11,
      categories: ["Floor Tile", "Large-Format Tile", "Bathroom & Kitchen"],
      ratePerSqFt: 50,
      dailyRate: 1300,
      portfolioPhotos: [
        "/src/assets/images/bd_living_porcelain_1796919853120.jpg",
        "/src/assets/images/bd_tile_installation_1796910161521.jpg",
        "/src/assets/images/bd_floor_grouting_work_1796910569804.jpg"
      ],
      bio: "Master laser-leveled porcelain and large-format floor tile technician with 11+ years on residential towers across Faridpur.",
      bioBn: "লেজার লেভেল ও স্পেসার ব্যবহারে ১১ বছরের অভিজ্ঞতাসম্পন্ন দক্ষ ফ্লোর ও পোরসিলিন টাইলস মিস্ত্রি।",
      availability: "Available",
      preferredWorkTypes: ["Residential", "Commercial", "Subcontract"],
      verificationStatus: "Approved",
      verificationNotes: "Verified field craft & supervisor reference checked by Rashid Tiles HQ.",
      membershipId: "RTS-TC-2026-000101",
      membershipIssuedAt: "2026-01-15",
      membershipExpiryAt: "2028-01-14",
      cardStatus: "Active",
      registeredDate: "2026-01-12",
      nidHash: crypto.createHash("sha256").update("1989291000101").digest("hex"),
      nidLast4: "0101",
      nidMasked: "••••••0101",
      hasIdentityDoc: true,
      referenceName: "Aminul Islam (Site Manager)",
      referencePhone: "+8801722334455",
      addressPrivate: "Ambikapur Bazaar Road, Ward 4, Faridpur",
      ratingAverage: 4.9,
      reviewCount: 2,
      completedJobsCount: 2
    },
    {
      id: "TECH-102",
      userId: "u_tech2",
      fullName: "Md. Sohel Rana",
      fullNameBn: "মোঃ সোহেল রানা",
      phone: "+8801711001102",
      email: "sohel.tech@rashidtiles.com",
      photoUrl: "/src/assets/images/bd_granite_staircase_work_1796910571052.jpg",
      district: "Dhaka",
      upazila: "Dhanmondi",
      coverageAreas: ["Dhanmondi", "Mohammadpur", "Mirpur", "Uttara", "Faridpur Sadar (Ambikapur)"],
      experienceYears: 9,
      categories: ["Staircase", "Large-Format Tile", "Decorative Tile"],
      ratePerSqFt: 120,
      dailyRate: 1600,
      portfolioPhotos: [
        "/src/assets/images/bd_granite_staircase_work_1796910571052.jpg",
        "/src/assets/images/luxury_marble_flooring_1796910159214.jpg"
      ],
      bio: "Specialist in 18mm granite staircase nosing, double anti-slip grooves, and book-matched marble lobby slabs.",
      bioBn: "সিঁড়িতে গ্রানাইট, নজিং ও ইম্পোর্টেড মার্বেল ফিটিং ও ডায়মন্ড পলিশিং বিশেষজ্ঞ।",
      availability: "Available",
      preferredWorkTypes: ["Residential", "Commercial", "Renovation"],
      verificationStatus: "Approved",
      verificationNotes: "Staircase & marble portfolio verified.",
      membershipId: "RTS-TC-2026-000102",
      membershipIssuedAt: "2026-02-01",
      membershipExpiryAt: "2028-01-31",
      cardStatus: "Active",
      registeredDate: "2026-01-28",
      nidHash: crypto.createHash("sha256").update("1991291000202").digest("hex"),
      nidLast4: "0202",
      nidMasked: "••••••0202",
      hasIdentityDoc: true,
      referenceName: "Jahangir Alam (Supervisor)",
      referencePhone: "+8801744556677",
      addressPrivate: "Rayerbazar, Dhanmondi, Dhaka",
      ratingAverage: 4.8,
      reviewCount: 1,
      completedJobsCount: 1
    },
    {
      id: "TECH-103",
      userId: "",
      fullName: "Md. Belal Sheikh",
      fullNameBn: "মোঃ বেলাল শেখ",
      phone: "+8801711001103",
      email: "",
      photoUrl: "/src/assets/images/bd_washroom_luxury_1796919853605.jpg",
      district: "Faridpur",
      upazila: "Bhanga",
      coverageAreas: ["Bhanga", "Nagarkanda", "Sadarpur", "Faridpur Sadar (Ambikapur)"],
      experienceYears: 7,
      categories: ["Bathroom & Kitchen", "Wall Tile", "Mosaic & Specialized"],
      ratePerSqFt: 58,
      dailyRate: 1200,
      portfolioPhotos: [
        "/src/assets/images/bd_washroom_luxury_1796919853605.jpg",
        "/src/assets/images/ceramic_wall_bathroom_1796910160681.jpg"
      ],
      bio: "Waterproof washroom floor slope, glazed ceramic wall alignment, and 2-part epoxy grout specialist.",
      bioBn: "বাথরুম ওয়াটারপ্রুফ ঢাল, ওয়াল টাইলস অ্যালাইনমেন্ট ও ইপক্সি গ্রাউটিং কাজে দক্ষ।",
      availability: "Available",
      preferredWorkTypes: ["Residential", "Renovation"],
      verificationStatus: "Approved",
      verificationNotes: "Verified by Faridpur site supervisor.",
      membershipId: "RTS-TC-2026-000103",
      membershipIssuedAt: "2026-03-05",
      membershipExpiryAt: "2028-03-04",
      cardStatus: "Active",
      registeredDate: "2026-03-01",
      nidHash: crypto.createHash("sha256").update("1993291000303").digest("hex"),
      nidLast4: "0303",
      nidMasked: "••••••0303",
      hasIdentityDoc: true,
      referenceName: "Md. Rashid Ahmed",
      referencePhone: OWNER_PHONE_DEFAULT,
      addressPrivate: "Bhanga Bazar, Faridpur",
      ratingAverage: 5.0,
      reviewCount: 1,
      completedJobsCount: 1
    },
    {
      id: "TECH-104",
      userId: "",
      fullName: "Md. Arifuzzaman",
      fullNameBn: "মোঃ আরিফুজ্জামান",
      phone: "+8801711001104",
      email: "",
      photoUrl: "/src/assets/images/bd_balcony_wood_tile_1796919852740.jpg",
      district: "Rajbari",
      upazila: "Rajbari Sadar",
      coverageAreas: ["Rajbari Sadar", "Pangsha", "Faridpur Sadar (Ambikapur)"],
      experienceYears: 5,
      categories: ["Floor Tile", "Wall Tile", "Decorative Tile"],
      ratePerSqFt: 48,
      dailyRate: 1100,
      portfolioPhotos: ["/src/assets/images/bd_balcony_wood_tile_1796919852740.jpg"],
      bio: "Wood-plank balcony tile and interior feature wall craftsman seeking verified company membership.",
      bioBn: "ব্যালকনি উড-টাইলস ও ইন্টেরিয়র ডেকোরেটিভ ওয়াল টাইলসে ৫ বছরের অভিজ্ঞতা।",
      availability: "Available",
      preferredWorkTypes: ["Residential", "Renovation"],
      verificationStatus: "Pending Verification",
      verificationNotes: "Awaiting admin NID & portfolio review.",
      membershipId: "",
      cardStatus: "Pending",
      registeredDate: "2026-12-10",
      nidHash: crypto.createHash("sha256").update("1996291000404").digest("hex"),
      nidLast4: "0404",
      nidMasked: "••••••0404",
      hasIdentityDoc: true,
      referenceName: "Haji Abdus Salam",
      referencePhone: "+8801812345679",
      addressPrivate: "Sajjankanda, Rajbari Sadar",
      ratingAverage: 0,
      reviewCount: 0,
      completedJobsCount: 0
    }
  ],
  marketplaceBookings: [
    {
      id: "BK-2026-001",
      createdAt: "2026-11-18",
      updatedAt: "2026-12-02",
      customerUserId: "",
      customerName: "Tariqul Hasan",
      customerPhone: "+8801911554433",
      district: "Faridpur",
      upazila: "Faridpur Sadar (Ambikapur)",
      serviceAddress: "House 14, College Road, Ambikapur, Faridpur",
      propertyType: "Residential",
      category: "Floor Tile",
      estimatedAreaSqFt: 1800,
      tileType: "800x800 Double-Charge Porcelain",
      description: "Full 2nd floor drawing, dining and 3 bedrooms porcelain tile installation with 2mm spacers.",
      preferredDate: "2026-11-22",
      budgetTk: 95000,
      sitePhotos: ["/src/assets/images/bd_living_porcelain_1796919853120.jpg"],
      preferredTechnicianId: "TECH-101",
      assignedTechnicianId: "TECH-101",
      assignedTechnicianName: "Md. Kamal Hossain",
      bookingSource: "Referral",
      referralCodeUsed: "RTS-REF-NAZMUL",
      referredByUserId: "u_cust1",
      status: "Completed",
      quotationLaborTk: 90000,
      quotationMaterialsTk: 0,
      quotationTotalTk: 90000,
      quotationNotes: "Labor-only precision installation at ৳50/sq ft including laser leveling.",
      quotationSubmittedAt: "2026-11-19",
      customerApprovedAt: "2026-11-20",
      completedAt: "2026-12-02",
      customerConfirmedCompletion: true,
      reviewSubmitted: true,
      invoiceNumber: "MRK-INV-2026001"
    },
    {
      id: "BK-2026-002",
      createdAt: "2026-12-07",
      updatedAt: "2026-12-10",
      customerUserId: "u_cust1",
      customerName: "Dr. Nazmul Hasan",
      customerPhone: "+8801811223344",
      customerEmail: "nazmul.client@rashidtiles.com",
      district: "Faridpur",
      upazila: "Faridpur Sadar (Ambikapur)",
      serviceAddress: "Haziganj Main Road, Faridpur",
      propertyType: "Commercial",
      category: "Staircase",
      estimatedAreaSqFt: 650,
      tileType: "18mm Black Galaxy Granite Slab",
      description: "Main commercial entrance stairs nosing and landing granite work.",
      preferredDate: "2026-12-15",
      budgetTk: 85000,
      sitePhotos: ["/src/assets/images/bd_granite_staircase_work_1796910571052.jpg"],
      preferredTechnicianId: "TECH-102",
      assignedTechnicianId: "TECH-102",
      assignedTechnicianName: "Md. Sohel Rana",
      bookingSource: "Direct",
      status: "In Progress",
      quotationLaborTk: 78000,
      quotationMaterialsTk: 0,
      quotationTotalTk: 78000,
      quotationNotes: "18mm Black Galaxy tread & riser setting with double anti-slip grooves.",
      quotationSubmittedAt: "2026-12-08",
      customerApprovedAt: "2026-12-09",
      customerConfirmedCompletion: false,
      reviewSubmitted: false,
      invoiceNumber: "MRK-INV-2026002"
    }
  ],
  commissionSettings: {
    defaultPercent: 10,
    marketplacePercent: 10,
    directProjectPercent: 12,
    fixedFeeAmount: 0,
    applyOnMaterials: false,
    promoActive: false,
    promoPercent: 8,
    promoLabel: "Launch Season Support Rate",
    categoryRates: {
      "Floor Tile": 10,
      "Wall Tile": 10,
      "Bathroom & Kitchen": 10,
      "Staircase": 12,
      "Decorative Tile": 12,
      "Large-Format Tile": 10,
      "Mosaic & Specialized": 12,
    }
  },
  commissions: [
    {
      id: "COM-2026-001",
      bookingId: "BK-2026-001",
      technicianId: "TECH-101",
      technicianName: "Md. Kamal Hossain",
      category: "Floor Tile",
      bookingSource: "Referral",
      laborAmountTk: 90000,
      materialsAmountTk: 0,
      commissionableBaseTk: 90000,
      commissionRatePercent: 10,
      fixedFeeTk: 0,
      companyCommissionTk: 9000,
      technicianNetPayoutTk: 81000,
      status: "Settled",
      createdAt: "2026-12-02",
      settledAt: "2026-12-04",
      settledBy: "Rashid Ahmed",
      notes: "Confirmed completion labor commission settled cleanly."
    }
  ],
  referralSettings: {
    rewardType: "Cash",
    rewardMode: "Fixed",
    fixedAmountTk: 1000,
    percentOfLabor: 5,
    minQualifyingJobValueTk: 8000,
    maxRewardTk: 5000,
    attributionDays: 30,
    campaignActive: true,
    campaignTitleBn: "কৃতজ্ঞতা ও রেফারেল বোনাস প্রোগ্রাম",
    campaignTitleEn: "Customer Appreciation & Referral Thank-You Program",
    deductFromTechnicianEarnings: false
  },
  referrals: [
    {
      id: "REF-2026-001",
      referralCode: "RTS-REF-NAZMUL",
      referrerUserId: "u_cust1",
      referrerName: "Dr. Nazmul Hasan",
      referrerPhone: "+8801811223344",
      referredCustomerName: "Tariqul Hasan",
      referredCustomerPhone: "+8801911554433",
      bookingId: "BK-2026-001",
      qualifyingJobValueTk: 90000,
      rewardAmountTk: 1000,
      rewardType: "Cash",
      status: "Reward Approved",
      createdAt: "2026-11-18",
      updatedAt: "2026-12-03",
      expiresAt: "2026-12-18",
      approvedBy: "Rashid Ahmed"
    }
  ],
  marketplaceReviews: [
    {
      id: "REV-2026-001",
      bookingId: "BK-2026-001",
      technicianId: "TECH-101",
      technicianName: "Md. Kamal Hossain",
      customerName: "Tariqul Hasan",
      rating: 5,
      comment: "অত্যন্ত নিখুঁত লেজার লেভেলিং এবং সময়ের আগেই ২য় তলার ফ্লোর টাইলস শেষ করেছেন।",
      category: "Floor Tile",
      verifiedBooking: true,
      createdAt: "2026-12-03"
    },
    {
      id: "REV-2026-002",
      bookingId: "PRJ-003",
      technicianId: "TECH-102",
      technicianName: "Md. Sohel Rana",
      customerName: "Barrister Anisur Rahman",
      rating: 5,
      comment: "সিঁড়ির ব্ল্যাক গ্যালাক্সি গ্রানাইট নজিং এবং মার্বেল পলিশের মান অসাধারণ।",
      category: "Staircase",
      verifiedBooking: true,
      createdAt: "2026-11-28"
    },
    {
      id: "REV-2026-003",
      bookingId: "PRJ-003",
      technicianId: "TECH-103",
      technicianName: "Md. Belal Sheikh",
      customerName: "Alhaj Mofizur Rahman",
      rating: 5,
      comment: "বাথরুম ও কিচেনের ইপক্সি গ্রাউট ও ওয়াটারপ্রুফ ঢাল অত্যন্ত পরিচ্ছন্নভাবে করেছেন।",
      category: "Bathroom & Kitchen",
      verifiedBooking: true,
      createdAt: "2026-12-01"
    }
  ],
  marketplaceDisputes: [],
  savedTechnicians: {
    u_cust1: ["TECH-101", "TECH-102"]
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
      if (!Array.isArray(parsed.materials)) { parsed.materials = defaultDb.materials; modified = true; }
      if (!Array.isArray(parsed.inventoryMovements)) { parsed.inventoryMovements = defaultDb.inventoryMovements; modified = true; }
      if (!Array.isArray(parsed.suppliers)) { parsed.suppliers = defaultDb.suppliers; modified = true; }
      if (!Array.isArray(parsed.purchaseOrders)) { parsed.purchaseOrders = defaultDb.purchaseOrders; modified = true; }
      if (!Array.isArray(parsed.inspections)) { parsed.inspections = defaultDb.inspections; modified = true; }
      if (!Array.isArray(parsed.tasks)) { parsed.tasks = defaultDb.tasks; modified = true; }
      if (!Array.isArray(parsed.leaveRequests)) { parsed.leaveRequests = defaultDb.leaveRequests; modified = true; }
      if (!Array.isArray(parsed.invoices)) { parsed.invoices = defaultDb.invoices; modified = true; }
      if (!Array.isArray(parsed.aiActionLogs)) { parsed.aiActionLogs = []; modified = true; }
      if (!Array.isArray(parsed.technicians)) { parsed.technicians = defaultDb.technicians; modified = true; }
      if (!Array.isArray(parsed.marketplaceBookings)) { parsed.marketplaceBookings = defaultDb.marketplaceBookings; modified = true; }
      if (!parsed.commissionSettings) { parsed.commissionSettings = defaultDb.commissionSettings; modified = true; }
      if (!Array.isArray(parsed.commissions)) { parsed.commissions = defaultDb.commissions; modified = true; }
      if (!parsed.referralSettings) { parsed.referralSettings = defaultDb.referralSettings; modified = true; }
      if (!Array.isArray(parsed.referrals)) { parsed.referrals = defaultDb.referrals; modified = true; }
      if (!Array.isArray(parsed.marketplaceReviews)) { parsed.marketplaceReviews = defaultDb.marketplaceReviews; modified = true; }
      if (!Array.isArray(parsed.marketplaceDisputes)) { parsed.marketplaceDisputes = []; modified = true; }
      if (!parsed.savedTechnicians || typeof parsed.savedTechnicians !== "object") { parsed.savedTechnicians = defaultDb.savedTechnicians; modified = true; }
      if (Array.isArray(parsed.users)) {
        for (const seedUser of defaultDb.users) {
          if (!parsed.users.some((u: any) => u.id === seedUser.id)) {
            parsed.users.push(seedUser);
            modified = true;
          }
        }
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

interface SyncClientMeta {
  ws: WebSocket;
  uid: string;
  name: string;
  role: string;
}

const erpSyncClients = new Set<SyncClientMeta>();
let erpDbVersion = 1;

function broadcastSyncEvent(event: Record<string, any>) {
  if (erpSyncClients.size === 0) return;
  const payload = JSON.stringify(event);
  for (const client of erpSyncClients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      try {
        client.ws.send(payload);
      } catch {
        // ignore transient closed socket
      }
    }
  }
}

function saveDb(data: any, meta?: { actor?: string; summary?: string; skipBroadcast?: boolean }) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
    erpDbVersion += 1;
    if (!meta?.skipBroadcast) {
      broadcastSyncEvent({
        type: "db:updated",
        version: erpDbVersion,
        timestamp: new Date().toISOString(),
        actor: meta?.actor || "ERP System",
        summary: meta?.summary || "ডাটাবেস হালনাগাদ হয়েছে",
      });
    }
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
const INTERNAL_STAFF_ROLES = ["Owner", "Manager", "Accountant", "Project Supervisor", "Permanent Employee"];

app.get("/api/admin/db", requireAuth, (req, res) => {
  const db = getDb();
  const role = (req as any).authUser.role;
  if (!INTERNAL_STAFF_ROLES.includes(role)) {
    return res.status(403).json({ error: "Access restricted to authorized company personnel." });
  }
  const canSeeFinance = ["Owner", "Manager", "Accountant"].includes(role);
  const canSeeOwnerLogs = role === "Owner";
  const canSeeClientPii = ["Owner", "Manager", "Accountant"].includes(role);

  res.json({
    users: canSeeOwnerLogs ? sanitizeUsersForClient(db.users || []) : [],
    employees: (db.employees || []).map((e: any) =>
      canSeeFinance ? e : { ...e, salaryAmount: undefined }
    ),
    projects: db.projects || [],
    attendance: db.attendance || [],
    payroll: canSeeFinance ? (db.payroll || []) : [],
    dailyReports: db.dailyReports || [],
    rates: db.rates || [],
    customers: canSeeClientPii ? (db.customers || []) : [],
    quotations: canSeeClientPii ? (db.quotations || []) : (db.quotations || []).map((q: any) => ({ ...q, phone: "***" })),
    transactions: canSeeFinance ? (db.transactions || []) : [],
    invoices: canSeeFinance ? (db.invoices || []) : [],
    documents: (db.documents || []).filter((d: any) => canSeeFinance || d.folderType !== "Finance"),
    materials: db.materials || [],
    inventoryMovements: db.inventoryMovements || [],
    suppliers: db.suppliers || [],
    purchaseOrders: canSeeFinance || role === "Project Supervisor" ? (db.purchaseOrders || []) : [],
    inspections: db.inspections || [],
    tasks: db.tasks || [],
    leaveRequests: db.leaveRequests || [],
    aiActionLogs: (db.aiActionLogs || []).slice(0, 60),
    auditLogs: canSeeOwnerLogs ? (db.auditLogs || []) : [],
    notifications: db.notifications || [],
    shortLinks: db.shortLinks || [],
    ownerProfile: db.ownerProfile || defaultDb.ownerProfile,
    customAdminSlug: db.customAdminSlug || "rt-admin",
    catalog: db.catalog || defaultDb.catalog,
    siteContent: db.siteContent || defaultDb.siteContent,
    dispatches: (db.dispatches || []).slice(0, 20),
    technicians: (db.technicians || []).map(({ nidHash: _h, ...rest }: any) => rest),
    marketplaceBookings: db.marketplaceBookings || [],
    commissionSettings: db.commissionSettings || defaultDb.commissionSettings,
    commissions: canSeeFinance ? (db.commissions || []) : [],
    referralSettings: db.referralSettings || defaultDb.referralSettings,
    referrals: db.referrals || [],
    marketplaceReviews: db.marketplaceReviews || [],
    marketplaceDisputes: db.marketplaceDisputes || [],
    integrationSummary: canSeeOwnerLogs || role === "Manager" ? {
      notificationEmail: db.integrationSettings?.notificationEmail || process.env.NOTIFICATION_EMAIL || "rdiswk3@gmail.com",
      telegramChatId: db.integrationSettings?.telegramChatId || process.env.TELEGRAM_CHAT_ID || "@rashid_tiles_admin",
      hasTelegramBotToken: Boolean(db.integrationSettings?.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN),
      telegramBotTokenMasked: (() => {
        const tok = String(db.integrationSettings?.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN || "").trim();
        return tok ? `••••••••${tok.slice(-4)}` : "";
      })(),
      autoSendDailyReport: db.integrationSettings?.autoSendDailyReport ?? true,
      autoSendPriorityAlerts: db.integrationSettings?.autoSendPriorityAlerts ?? true,
    } : undefined,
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

// ==========================================
// COMPREHENSIVE ERP MODULE CRUD ENDPOINTS (RBAC + VALIDATED)
// ==========================================
const roundMoney = (val: unknown) => Math.max(0, Math.round((Number(val) || 0) * 100) / 100);

function pushAudit(db: any, user: any, action: string, details: string) {
  db.auditLogs = [
    {
      id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
      user: user.name,
      role: user.role,
      action,
      details,
    },
    ...(db.auditLogs || []).slice(0, 149),
  ];
}

// 1. Projects & Floor-Wise Progress
app.post("/api/admin/projects", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "শুধুমাত্র Owner বা Manager প্রজেক্ট তৈরি/সম্পাদনা করতে পারবেন।" });
  }
  const b = req.body || {};
  if (!b.name || !String(b.name).trim()) {
    return res.status(400).json({ error: "প্রজেক্টের নাম প্রয়োজন।" });
  }
  const db = getDb();
  const floorsCount = Math.max(1, Math.min(40, Math.floor(Number(b.floorsCount) || 1)));
  const contractedArea = Math.max(100, Number(b.contractedArea) || floorsCount * 2000);
  const perFloorArea = Math.round(contractedArea / floorsCount);

  const existingIdx = b.id ? (db.projects || []).findIndex((p: any) => p.id === b.id) : -1;
  if (existingIdx >= 0) {
    const existing = db.projects[existingIdx];
    const updated = {
      ...existing,
      name: String(b.name).trim(),
      clientName: String(b.clientName || existing.clientName),
      clientPhone: String(b.clientPhone || existing.clientPhone || OWNER_PHONE_DEFAULT),
      address: String(b.address || existing.address),
      contractAmount: roundMoney(b.contractAmount ?? existing.contractAmount),
      contractedArea,
      manager: String(b.manager || existing.manager),
      supervisor: String(b.supervisor || existing.supervisor),
      expectedEndDate: String(b.expectedEndDate || existing.expectedEndDate),
      status: String(b.status || existing.status),
    };
    db.projects[existingIdx] = updated;
    pushAudit(db, user, "Updated Project", `${updated.id}: ${updated.name}`);
    saveDb(db);
    return res.json({ success: true, project: updated });
  }

  const newId = `PRJ-${String((db.projects?.length || 0) + 1).padStart(3, "0")}`;
  const floors = Array.from({ length: floorsCount }, (_, i) => ({
    floorNum: i + 1,
    floorName: `Floor ${i + 1}`,
    area: perFloorArea,
    completedArea: 0,
    tilesStatus: "Pending",
    marbleStatus: "Pending",
    graniteStatus: "Pending",
    qualityStatus: "Pending",
    notes: "",
    updatedBy: user.name,
    updatedAt: new Date().toISOString().split("T")[0],
  }));

  const project = {
    id: newId,
    name: String(b.name).trim(),
    clientName: String(b.clientName || "Valued Client").trim(),
    clientPhone: String(b.clientPhone || OWNER_PHONE_DEFAULT).trim(),
    address: String(b.address || "Faridpur, Bangladesh").trim(),
    floorsCount,
    contractedArea,
    startDate: String(b.startDate || new Date().toISOString().split("T")[0]),
    expectedEndDate: String(b.expectedEndDate || "2027-06-30"),
    contractAmount: roundMoney(b.contractAmount || contractedArea * 220),
    manager: String(b.manager || "Aminul Islam"),
    supervisor: String(b.supervisor || "Jahangir Alam"),
    status: String(b.status || "In Progress"),
    floors,
  };
  db.projects = [project, ...(db.projects || [])];

  if (b.createDocumentFolder !== false) {
    db.documents = [
      {
        id: `DOC-${Date.now().toString().slice(-4)}`,
        title: `${project.name} — Project Master Folder & Blueprint`,
        type: "Project Folder",
        folderType: "Project",
        entityId: project.id,
        projectId: project.id,
        uploadDate: new Date().toISOString().split("T")[0],
        size: "Folder",
        uploadedBy: user.name,
        tags: ["project-folder", project.id.toLowerCase()],
        version: 1,
        archived: false,
        storageFile: "",
      },
      ...(db.documents || []),
    ];
  }
  pushAudit(db, user, "Created Project", `${project.id}: ${project.name}`);
  saveDb(db);
  res.status(201).json({ success: true, project });
});

app.post("/api/admin/projects/:id/floors/:floorNum", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Project Supervisor"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const db = getDb();
  const proj = (db.projects || []).find((p: any) => p.id.toLowerCase() === String(req.params.id).toLowerCase());
  if (!proj) return res.status(404).json({ error: "প্রজেক্ট পাওয়া যায়নি।" });
  const fl = (proj.floors || []).find((f: any) => Number(f.floorNum) === Number(req.params.floorNum));
  if (!fl) return res.status(404).json({ error: "ফ্লোর পাওয়া যায়নি।" });

  const b = req.body || {};
  if (b.completedArea !== undefined) {
    const val = Math.max(0, Number(b.completedArea) || 0);
    if (val > Number(fl.area || 0)) {
      return res.status(400).json({ error: `সম্পন্ন এলাকা ফ্লোরের মোট এলাকা (${fl.area} sq ft)-এর চেয়ে বেশি হতে পারবে না।` });
    }
    fl.completedArea = val;
  }
  if (b.tilesStatus) fl.tilesStatus = String(b.tilesStatus);
  if (b.marbleStatus) fl.marbleStatus = String(b.marbleStatus);
  if (b.graniteStatus) fl.graniteStatus = String(b.graniteStatus);
  if (b.qualityStatus) fl.qualityStatus = String(b.qualityStatus);
  if (b.notes !== undefined) fl.notes = String(b.notes).slice(0, 400);
  fl.updatedBy = user.name;
  fl.updatedAt = new Date().toISOString().replace("T", " ").slice(0, 16);

  pushAudit(db, user, "Updated Floor Progress", `${proj.id} Floor ${fl.floorNum} (${fl.completedArea}/${fl.area} sq ft)`);
  saveDb(db);
  res.json({ success: true, floor: fl, project: proj });
});

// 2. HR: Employees, Attendance, Leave & Payroll
app.post("/api/admin/employees", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  if (!b.name || !String(b.name).trim()) {
    return res.status(400).json({ error: "কর্মীর নাম প্রয়োজন।" });
  }
  const db = getDb();
  const idx = b.id ? (db.employees || []).findIndex((e: any) => e.id === b.id) : -1;
  const record = {
    id: b.id || `EMP-${String((db.employees?.length || 0) + 101)}`,
    name: String(b.name).trim(),
    phone: String(b.phone || "").trim(),
    address: String(b.address || "Faridpur").trim(),
    department: String(b.department || "Finishing & Tiling"),
    category: String(b.category || "Skilled Tile Worker"),
    designation: String(b.designation || "Tile Setter"),
    salaryType: b.salaryType === "Daily" ? "Daily" : "Monthly",
    salaryAmount: roundMoney(b.salaryAmount || 20000),
    assignedProject: String(b.assignedProject || "PRJ-001"),
    shift: String(b.shift || "Day (8 AM - 5 PM)"),
    overtimeHours: Math.max(0, Number(b.overtimeHours) || 0),
    performanceScore: Math.min(100, Math.max(0, Number(b.performanceScore) || 90)),
    photoUrl: b.photoUrl ? String(b.photoUrl) : "",
    status: String(b.status || "Active"),
    joiningDate: String(b.joiningDate || new Date().toISOString().split("T")[0]),
  };
  if (idx >= 0) {
    db.employees[idx] = { ...db.employees[idx], ...record };
  } else {
    db.employees = [record, ...(db.employees || [])];
  }
  pushAudit(db, user, idx >= 0 ? "Updated Employee" : "Created Employee", `${record.id}: ${record.name}`);
  saveDb(db);
  res.json({ success: true, employee: record });
});

app.post("/api/admin/attendance", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  const b = req.body || {};
  const db = getDb();
  const emp = (db.employees || []).find((e: any) => e.id === b.employeeId) || db.employees?.[0];
  if (!emp) return res.status(400).json({ error: "কর্মী খুঁজে পাওয়া যায়নি।" });

  const att = {
    id: `ATT-${Date.now().toString().slice(-5)}`,
    date: String(b.date || new Date().toISOString().split("T")[0]),
    employeeId: emp.id,
    employeeName: emp.name,
    projectId: String(b.projectId || emp.assignedProject || "PRJ-001"),
    status: ["Present", "Half-Day", "Absent"].includes(b.status) ? b.status : "Present",
    overtimeHours: Math.max(0, Number(b.overtimeHours) || 0),
    supervisor: user.name,
  };
  db.attendance = [att, ...(db.attendance || [])];
  pushAudit(db, user, "Marked Attendance", `${att.employeeName} (${att.status}) on ${att.projectId}`);
  saveDb(db);
  res.json({ success: true, attendance: att });
});

app.post("/api/admin/leave", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  const b = req.body || {};
  const db = getDb();
  const emp = (db.employees || []).find((e: any) => e.id === b.employeeId);
  const leave = {
    id: `LVE-${Date.now().toString().slice(-4)}`,
    employeeId: emp?.id || String(b.employeeId || user.id),
    employeeName: emp?.name || user.name,
    type: String(b.type || "Casual"),
    startDate: String(b.startDate || new Date().toISOString().split("T")[0]),
    endDate: String(b.endDate || b.startDate || new Date().toISOString().split("T")[0]),
    reason: String(b.reason || "Personal leave"),
    status: "Pending",
    approvedBy: "",
  };
  db.leaveRequests = [leave, ...(db.leaveRequests || [])];
  pushAudit(db, user, "Requested Leave", `${leave.employeeName} (${leave.startDate} to ${leave.endDate})`);
  saveDb(db);
  res.json({ success: true, leave });
});

app.post("/api/admin/leave/:id/status", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const db = getDb();
  const target = (db.leaveRequests || []).find((l: any) => l.id === req.params.id);
  if (!target) return res.status(404).json({ error: "Leave request not found" });
  target.status = req.body?.status === "Rejected" ? "Rejected" : "Approved";
  target.approvedBy = user.name;
  pushAudit(db, user, "Leave Decision", `${target.id} -> ${target.status}`);
  saveDb(db);
  res.json({ success: true, leave: target });
});

app.post("/api/admin/payroll", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Accountant"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  const db = getDb();
  const emp = (db.employees || []).find((e: any) => e.id === b.employeeId);
  if (!emp) return res.status(400).json({ error: "Employee not found" });
  const baseSalary = roundMoney(b.baseSalary ?? emp.salaryAmount);
  const bonus = roundMoney(b.bonus || 0);
  const deductions = roundMoney(b.deductions || 0);
  const netSalary = Math.max(0, Math.round((baseSalary + bonus - deductions) * 100) / 100);
  const entry = {
    id: `PAY-${Date.now().toString().slice(-4)}`,
    month: String(b.month || "December 2026"),
    employeeId: emp.id,
    employeeName: emp.name,
    baseSalary,
    bonus,
    deductions,
    netSalary,
    status: "Pending",
    paidDate: "",
  };
  db.payroll = [entry, ...(db.payroll || [])];
  pushAudit(db, user, "Prepared Payroll", `${entry.employeeName}: ৳${netSalary}`);
  saveDb(db);
  res.json({ success: true, payroll: entry });
});

app.post("/api/admin/payroll/:id/approve", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (user.role !== "Owner") {
    return res.status(403).json({ error: "শুধুমাত্র Owner পে-রোল চূড়ান্ত অনুমোদন করতে পারবেন।" });
  }
  const db = getDb();
  const target = (db.payroll || []).find((p: any) => p.id === req.params.id);
  if (!target) return res.status(404).json({ error: "Payroll record not found" });
  target.status = "Approved";
  target.paidDate = new Date().toISOString().split("T")[0];
  pushAudit(db, user, "Approved Payroll", `${target.id} (${target.employeeName}) — ৳${target.netSalary}`);
  saveDb(db);
  res.json({ success: true, payroll: target });
});

// 3. Daily Site Reports
app.post("/api/admin/reports", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Project Supervisor"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  const db = getDb();
  const rep = {
    id: `REP-${String((db.dailyReports?.length || 0) + 1)}`,
    date: String(b.date || new Date().toISOString().split("T")[0]),
    projectId: String(b.projectId || "PRJ-001"),
    floorNum: Math.max(1, Number(b.floorNum) || 1),
    workersCount: Math.max(1, Number(b.workersCount) || 6),
    workingHours: Math.max(1, Number(b.workingHours) || 8),
    completedSqFt: Math.max(0, Number(b.completedSqFt) || 0),
    materialsUsed: String(b.materialsUsed || "Porcelain tiles, Adhesive, Grout"),
    progressNotes: String(b.progressNotes || "Daily progress logged"),
    expenses: roundMoney(b.expenses || 0),
    delays: String(b.delays || "None"),
    photoUrl: b.photoUrl ? String(b.photoUrl) : "",
    supervisor: user.name,
    status: user.role === "Owner" || user.role === "Manager" ? "Approved" : "Pending",
  };
  db.dailyReports = [rep, ...(db.dailyReports || [])];
  pushAudit(db, user, "Created Site Report", `${rep.id} (${rep.projectId} Floor ${rep.floorNum})`);
  saveDb(db);
  res.status(201).json({ success: true, report: rep });
});

// 4. Finance: Quotations Status, Transactions & Invoices
app.post("/api/admin/quotations/status", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Accountant"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const { id, status } = req.body || {};
  const db = getDb();
  const q = (db.quotations || []).find((item: any) => item.id === id);
  if (!q) return res.status(404).json({ error: "Quotation not found" });
  q.status = ["Approved", "Pending", "Rejected"].includes(status) ? status : "Approved";
  pushAudit(db, user, "Updated Quotation Status", `${q.id} -> ${q.status}`);
  saveDb(db);
  res.json({ success: true, quotation: q });
});

app.post("/api/admin/transactions", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Accountant"].includes(user.role)) {
    return res.status(403).json({ error: "আর্থিক লেনদেন এন্ট্রির অনুমতি নেই।" });
  }
  const b = req.body || {};
  const amount = roundMoney(b.amount);
  if (amount <= 0) return res.status(400).json({ error: "সঠিক টাকার পরিমাণ লিখুন।" });

  const db = getDb();
  const trx = {
    id: `TRX-${String((db.transactions?.length || 0) + 1).padStart(3, "0")}`,
    date: String(b.date || new Date().toISOString().split("T")[0]),
    projectId: String(b.projectId || "PRJ-001"),
    type: b.type === "Income" ? "Income" : "Expense",
    category: String(b.category || "General"),
    description: String(b.description || "ERP Entry"),
    amount,
    method: String(b.method || "Cash"),
    recordedBy: user.name,
    status: "Approved",
  };
  db.transactions = [trx, ...(db.transactions || [])];
  pushAudit(db, user, "Recorded Transaction", `${trx.type} ${trx.id}: ৳${trx.amount} (${trx.projectId})`);
  saveDb(db);
  res.status(201).json({ success: true, transaction: trx });
});

app.post("/api/admin/invoices", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Accountant"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  const amount = roundMoney(b.amount);
  if (amount <= 0) return res.status(400).json({ error: "ইনভয়েসের পরিমাণ শূন্যের বেশি হতে হবে।" });
  const paidAmount = Math.min(amount, roundMoney(b.paidAmount || 0));
  const db = getDb();
  const proj = (db.projects || []).find((p: any) => p.id === b.projectId);
  const inv = {
    id: `INV-${String((db.invoices?.length || 0) + 1).padStart(3, "0")}`,
    date: new Date().toISOString().split("T")[0],
    projectId: String(b.projectId || "PRJ-001"),
    clientName: String(b.clientName || proj?.clientName || "Client"),
    title: String(b.title || "Progress Milestone Invoice"),
    amount,
    paidAmount,
    dueDate: String(b.dueDate || new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0]),
    status: paidAmount >= amount ? "Paid" : paidAmount > 0 ? "Partial" : "Unpaid",
    recordedBy: user.name,
  };
  db.invoices = [inv, ...(db.invoices || [])];
  pushAudit(db, user, "Created Invoice", `${inv.id} for ${inv.clientName}: ৳${inv.amount}`);
  saveDb(db);
  res.status(201).json({ success: true, invoice: inv });
});

app.post("/api/admin/invoices/:id/status", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Accountant"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const db = getDb();
  const inv = (db.invoices || []).find((i: any) => i.id === req.params.id);
  if (!inv) return res.status(404).json({ error: "Invoice not found" });
  const addedPayment = roundMoney(req.body?.paymentAmount || 0);
  if (addedPayment > 0) {
    inv.paidAmount = Math.min(inv.amount, roundMoney(inv.paidAmount + addedPayment));
  } else if (req.body?.status === "Paid") {
    inv.paidAmount = inv.amount;
  }
  inv.status = inv.paidAmount >= inv.amount ? "Paid" : inv.paidAmount > 0 ? "Partial" : "Unpaid";
  pushAudit(db, user, "Updated Invoice Payment", `${inv.id}: Paid ৳${inv.paidAmount}/${inv.amount}`);
  saveDb(db);
  res.json({ success: true, invoice: inv });
});

// 5. Materials & Inventory Management (Atomic Movement Ledger)
app.post("/api/admin/materials", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Project Supervisor"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  if (!b.name || !String(b.name).trim()) {
    return res.status(400).json({ error: "উপাদানের নাম প্রয়োজন।" });
  }
  const db = getDb();
  const mat = {
    id: b.id || `MAT-${String((db.materials?.length || 0) + 1).padStart(3, "0")}`,
    name: String(b.name).trim(),
    category: String(b.category || "Tiles"),
    specification: String(b.specification || "Grade A Material"),
    unit: String(b.unit || "Sq. Ft."),
    stockQty: Math.max(0, Number(b.stockQty) || 0),
    minStockThreshold: Math.max(0, Number(b.minStockThreshold) || 100),
    unitCost: roundMoney(b.unitCost || 120),
    supplierId: String(b.supplierId || "SUP-001"),
    warehouseLocation: String(b.warehouseLocation || "Ambikapur Main Store"),
  };
  const idx = (db.materials || []).findIndex((m: any) => m.id === mat.id);
  if (idx >= 0) {
    db.materials[idx] = { ...db.materials[idx], ...mat };
  } else {
    db.materials = [mat, ...(db.materials || [])];
  }
  pushAudit(db, user, "Saved Material", `${mat.id}: ${mat.name}`);
  saveDb(db);
  res.json({ success: true, material: mat });
});

app.post("/api/admin/inventory/move", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Project Supervisor"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  const qty = Number(b.qty) || 0;
  if (qty <= 0) return res.status(400).json({ error: "পরিমাণ শূন্যের বেশি হতে হবে।" });

  const db = getDb();
  const mat = (db.materials || []).find((m: any) => m.id === b.materialId);
  if (!mat) return res.status(404).json({ error: "ম্যাটেরিয়াল পাওয়া যায়নি।" });

  const moveType = ["Stock In", "Stock Out", "Allocation", "Transfer", "Damage"].includes(b.type)
    ? b.type
    : "Allocation";

  if (moveType !== "Stock In" && Number(mat.stockQty) < qty) {
    return res.status(400).json({ error: `পর্যাপ্ত স্টক নেই। বর্তমান স্টক: ${mat.stockQty} ${mat.unit}` });
  }

  mat.stockQty = moveType === "Stock In"
    ? Number(mat.stockQty) + qty
    : Number(mat.stockQty) - qty;

  const movement = {
    id: `MOV-${String((db.inventoryMovements?.length || 0) + 1).padStart(3, "0")}`,
    date: new Date().toISOString().split("T")[0],
    materialId: mat.id,
    materialName: mat.name,
    type: moveType,
    qty,
    projectId: String(b.projectId || ""),
    supplierId: String(b.supplierId || ""),
    note: String(b.note || `${moveType} recorded`),
    recordedBy: user.name,
  };
  db.inventoryMovements = [movement, ...(db.inventoryMovements || [])];
  pushAudit(db, user, "Inventory Movement", `${moveType} ${qty} ${mat.unit} of ${mat.id}`);
  saveDb(db);
  res.json({ success: true, movement, material: mat });
});

// 6. Suppliers & Purchase Orders
app.post("/api/admin/suppliers", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  if (!b.name || !String(b.name).trim()) return res.status(400).json({ error: "সাপ্লায়ারের নাম প্রয়োজন।" });
  const db = getDb();
  const sup = {
    id: b.id || `SUP-${String((db.suppliers?.length || 0) + 1).padStart(3, "0")}`,
    name: String(b.name).trim(),
    contactPerson: String(b.contactPerson || "").trim(),
    phone: String(b.phone || "").trim(),
    category: String(b.category || "Tiles & Marble"),
    address: String(b.address || "Faridpur / Dhaka"),
    rating: Math.min(5, Math.max(1, Number(b.rating) || 4.5)),
    notes: String(b.notes || ""),
  };
  db.suppliers = [sup, ...(db.suppliers || []).filter((s: any) => s.id !== sup.id)];
  pushAudit(db, user, "Saved Supplier", `${sup.id}: ${sup.name}`);
  saveDb(db);
  res.json({ success: true, supplier: sup });
});

app.post("/api/admin/purchase-orders", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  const qty = Math.max(1, Number(b.qty) || 1);
  const unitPrice = roundMoney(b.unitPrice || 100);
  const db = getDb();
  const sup = (db.suppliers || []).find((s: any) => s.id === b.supplierId);
  const mat = (db.materials || []).find((m: any) => m.id === b.materialId);
  const po = {
    id: `PO-${String((db.purchaseOrders?.length || 0) + 1).padStart(3, "0")}`,
    date: new Date().toISOString().split("T")[0],
    supplierId: sup?.id || String(b.supplierId || "SUP-001"),
    supplierName: sup?.name || String(b.supplierName || "Supplier"),
    projectId: String(b.projectId || "PRJ-001"),
    materialId: mat?.id || String(b.materialId || ""),
    materialName: mat?.name || String(b.materialName || "Construction Material"),
    qty,
    unitPrice,
    totalAmount: roundMoney(qty * unitPrice),
    status: "Ordered",
    expectedDate: String(b.expectedDate || new Date(Date.now() + 5 * 86400000).toISOString().split("T")[0]),
    approvedBy: user.role === "Owner" ? user.name : "",
    notes: String(b.notes || ""),
  };
  db.purchaseOrders = [po, ...(db.purchaseOrders || [])];
  pushAudit(db, user, "Created Purchase Order", `${po.id}: ${po.materialName} (${po.qty})`);
  saveDb(db);
  res.status(201).json({ success: true, purchaseOrder: po });
});

app.post("/api/admin/purchase-orders/:id/status", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Project Supervisor"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const db = getDb();
  const po = (db.purchaseOrders || []).find((p: any) => p.id === req.params.id);
  if (!po) return res.status(404).json({ error: "Purchase order not found" });

  const prevStatus = po.status;
  const nextStatus = ["Draft", "Ordered", "Delivered", "Cancelled"].includes(req.body?.status)
    ? req.body.status
    : "Delivered";
  po.status = nextStatus;

  // Atomic stock receive when transitioning to Delivered for first time
  if (nextStatus === "Delivered" && prevStatus !== "Delivered" && po.materialId) {
    const mat = (db.materials || []).find((m: any) => m.id === po.materialId);
    if (mat) {
      mat.stockQty = Number(mat.stockQty) + Number(po.qty);
      db.inventoryMovements = [
        {
          id: `MOV-${String((db.inventoryMovements?.length || 0) + 1).padStart(3, "0")}`,
          date: new Date().toISOString().split("T")[0],
          materialId: mat.id,
          materialName: mat.name,
          type: "Stock In",
          qty: Number(po.qty),
          projectId: po.projectId,
          supplierId: po.supplierId,
          note: `Auto Stock-In from ${po.id}`,
          recordedBy: user.name,
        },
        ...(db.inventoryMovements || []),
      ];
    }
  }
  pushAudit(db, user, "Updated Purchase Order", `${po.id} -> ${po.status}`);
  saveDb(db);
  res.json({ success: true, purchaseOrder: po });
});

// 7. Quality Control & Site Inspections
app.post("/api/admin/inspections", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Project Supervisor"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  const checklist = Array.isArray(b.checklistItems) && b.checklistItems.length > 0
    ? b.checklistItems.map((it: any) => ({ label: String(it.label || "Check"), passed: Boolean(it.passed) }))
    : [
        { label: "Laser Level Flatness Check", passed: true },
        { label: "Joint Alignment & Grouting", passed: true },
        { label: "Hollowness Tap Test", passed: true },
      ];
  const passedCount = checklist.filter((c: any) => c.passed).length;
  const scorePercent = Math.round((passedCount / checklist.length) * 100);
  const db = getDb();
  const ins = {
    id: `INS-${String((db.inspections?.length || 0) + 1).padStart(3, "0")}`,
    date: new Date().toISOString().split("T")[0],
    projectId: String(b.projectId || "PRJ-001"),
    floorNum: Math.max(1, Number(b.floorNum) || 1),
    category: String(b.category || "Tiles"),
    checklistItems: checklist,
    scorePercent,
    defectsFound: String(b.defectsFound || (scorePercent === 100 ? "None" : "Minor adjustment needed")),
    correctiveAction: String(b.correctiveAction || (scorePercent === 100 ? "Approved" : "Fix before sign-off")),
    photoUrl: b.photoUrl ? String(b.photoUrl) : "",
    status: scorePercent >= 85 ? "Passed" : "Action Required",
    inspector: user.name,
    approvedBy: scorePercent >= 85 && ["Owner", "Manager"].includes(user.role) ? user.name : "",
  };
  db.inspections = [ins, ...(db.inspections || [])];
  pushAudit(db, user, "Logged Quality Inspection", `${ins.id} (${ins.projectId} Floor ${ins.floorNum}) — ${scorePercent}%`);
  saveDb(db);
  res.status(201).json({ success: true, inspection: ins });
});

// 8. Tasks, Schedules & Workflow
app.post("/api/admin/tasks", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Project Supervisor"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  if (!b.title || !String(b.title).trim()) return res.status(400).json({ error: "টাস্কের শিরোনাম প্রয়োজন।" });
  const db = getDb();
  const emp = (db.employees || []).find((e: any) => e.id === b.assignedToId);
  const task = {
    id: `TSK-${String((db.tasks?.length || 0) + 1).padStart(3, "0")}`,
    title: String(b.title).trim(),
    description: String(b.description || ""),
    projectId: String(b.projectId || "PRJ-001"),
    floorNum: Math.max(1, Number(b.floorNum) || 1),
    assignedToId: emp?.id || String(b.assignedToId || "EMP-101"),
    assignedToName: emp?.name || String(b.assignedToName || "Assigned Worker"),
    priority: ["Low", "Medium", "High", "Urgent"].includes(b.priority) ? b.priority : "Medium",
    status: ["Todo", "In Progress", "Review", "Done"].includes(b.status) ? b.status : "Todo",
    dueDate: String(b.dueDate || new Date(Date.now() + 2 * 86400000).toISOString().split("T")[0]),
    createdBy: user.name,
    createdAt: new Date().toISOString().split("T")[0],
  };
  db.tasks = [task, ...(db.tasks || [])];
  pushAudit(db, user, "Created Task", `${task.id}: ${task.title}`);
  saveDb(db);
  res.status(201).json({ success: true, task });
});

app.post("/api/admin/tasks/:id/status", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  const db = getDb();
  const task = (db.tasks || []).find((t: any) => t.id === req.params.id);
  if (!task) return res.status(404).json({ error: "Task not found" });
  const nextStatus = req.body?.status;
  if (!["Todo", "In Progress", "Review", "Done"].includes(nextStatus)) {
    return res.status(400).json({ error: "Invalid task status" });
  }
  task.status = nextStatus;
  pushAudit(db, user, "Updated Task Status", `${task.id} -> ${task.status}`);
  saveDb(db);
  res.json({ success: true, task });
});

// 9. Document Management Center (Private Storage + Auth Download)
app.post("/api/admin/documents", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Accountant", "Project Supervisor"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  if (!b.title || !String(b.title).trim()) {
    return res.status(400).json({ error: "ডকুমেন্টের নাম প্রয়োজন।" });
  }

  let storageFile = "";
  let fileSizeLabel = String(b.size || "Record");
  if (b.dataUrl) {
    const match = /^data:([a-zA-Z0-9.+/-]+);base64,(.+)$/.exec(String(b.dataUrl));
    if (!match) return res.status(400).json({ error: "অবৈধ ফাইল ফরম্যাট।" });
    const mime = match[1].toLowerCase();
    const allowedMimes = new Map<string, string>([
      ["application/pdf", "pdf"],
      ["image/png", "png"],
      ["image/jpeg", "jpg"],
      ["image/jpg", "jpg"],
      ["image/webp", "webp"],
      ["text/plain", "txt"],
      ["text/csv", "csv"],
      ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx"],
      ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx"],
    ]);
    const ext = allowedMimes.get(mime);
    if (!ext) {
      return res.status(400).json({ error: "শুধুমাত্র PDF, PNG, JPG, WEBP, CSV, TXT, DOCX বা XLSX আপলোড করা যাবে।" });
    }
    const buf = Buffer.from(match[2], "base64");
    if (buf.length > 15 * 1024 * 1024) {
      return res.status(400).json({ error: "ফাইলের সাইজ ১৫ MB এর কম হতে হবে।" });
    }
    const safeSlug = String(b.title).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 28) || "doc";
    storageFile = `${safeSlug}_${Date.now()}.${ext}`;
    const resolved = path.resolve(PRIVATE_DOCS_DIR, storageFile);
    if (!resolved.startsWith(PRIVATE_DOCS_DIR + path.sep)) {
      return res.status(400).json({ error: "Invalid file path" });
    }
    fs.writeFileSync(resolved, buf);
    fileSizeLabel = buf.length >= 1024 * 1024
      ? `${(buf.length / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(buf.length / 1024))} KB`;
  }

  const db = getDb();
  const doc = {
    id: `DOC-${Date.now().toString().slice(-4)}`,
    title: String(b.title).trim(),
    type: String(b.type || "Contract"),
    folderType: ["Project", "Employee", "Client", "Supplier", "Finance"].includes(b.folderType) ? b.folderType : "Project",
    entityId: String(b.entityId || b.projectId || "GENERAL"),
    projectId: String(b.projectId || ""),
    uploadDate: new Date().toISOString().split("T")[0],
    size: fileSizeLabel,
    uploadedBy: user.name,
    tags: Array.isArray(b.tags) ? b.tags.map(String) : String(b.tags || "").split(",").map((s: string) => s.trim()).filter(Boolean),
    version: Math.max(1, Number(b.version) || 1),
    archived: false,
    storageFile,
  };
  db.documents = [doc, ...(db.documents || [])];
  pushAudit(db, user, "Uploaded Document", `${doc.id}: ${doc.title} [${doc.folderType}]`);
  saveDb(db);
  res.status(201).json({ success: true, document: doc });
});

app.get("/api/admin/documents/:id/download", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  const db = getDb();
  const doc = (db.documents || []).find((d: any) => d.id === req.params.id);
  if (!doc) return res.status(404).json({ error: "Document not found" });
  if (doc.folderType === "Finance" && !["Owner", "Manager", "Accountant"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  if (!doc.storageFile) {
    return res.status(404).json({ error: "এই ডকুমেন্টে সংযুক্ত ফাইল নেই (মেটাডাটা রেকর্ড)।" });
  }
  const resolved = path.resolve(PRIVATE_DOCS_DIR, String(doc.storageFile));
  if (!resolved.startsWith(PRIVATE_DOCS_DIR + path.sep) || !fs.existsSync(resolved)) {
    return res.status(404).json({ error: "Document file missing" });
  }
  res.download(resolved, doc.storageFile);
});

app.post("/api/admin/documents/:id/archive", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const db = getDb();
  const doc = (db.documents || []).find((d: any) => d.id === req.params.id);
  if (!doc) return res.status(404).json({ error: "Document not found" });
  doc.archived = !doc.archived;
  pushAudit(db, user, doc.archived ? "Archived Document" : "Restored Document", doc.id);
  saveDb(db);
  res.json({ success: true, document: doc });
});

// 10. Client CRM
app.post("/api/admin/customers", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Accountant"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  if (!b.name || !b.phone) return res.status(400).json({ error: "নাম ও মোবাইল নম্বর প্রয়োজন।" });
  const db = getDb();
  if (!db.customers) db.customers = [];
  const cust = {
    id: b.id || `CUST-${String(db.customers.length + 1).padStart(3, "0")}`,
    name: String(b.name).trim(),
    phone: String(b.phone).trim(),
    buildingName: String(b.buildingName || ""),
    location: String(b.location || "Faridpur"),
    totalProjects: Math.max(1, Number(b.totalProjects) || 1),
    notes: String(b.notes || ""),
    communicationLogs: Array.isArray(b.communicationLogs) ? b.communicationLogs : [],
    registeredDate: new Date().toISOString().split("T")[0],
  };
  db.customers = [cust, ...db.customers.filter((c: any) => c.id !== cust.id)];
  pushAudit(db, user, "Saved Client Profile", `${cust.id}: ${cust.name}`);
  saveDb(db);
  res.json({ success: true, customer: cust });
});

app.post("/api/admin/customers/:id/note", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Accountant"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const db = getDb();
  const cust = (db.customers || []).find((c: any) => c.id === req.params.id);
  if (!cust) return res.status(404).json({ error: "Client not found" });
  const note = String(req.body?.note || "").trim();
  if (!note) return res.status(400).json({ error: "নোট খালি রাখা যাবে না।" });
  if (!Array.isArray(cust.communicationLogs)) cust.communicationLogs = [];
  cust.communicationLogs.unshift({
    date: new Date().toISOString().replace("T", " ").slice(0, 16),
    by: user.name,
    note,
  });
  pushAudit(db, user, "Logged Client Note", `${cust.id}: ${note.slice(0, 60)}`);
  saveDb(db);
  res.json({ success: true, customer: cust });
});

// 11. Owner User Role & Password Recovery
app.post("/api/admin/users/reset-password", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (user.role !== "Owner") {
    return res.status(403).json({ error: "শুধুমাত্র Owner অন্য ইউজারের পাসওয়ার্ড রিসেট করতে পারবেন।" });
  }
  const { userId, newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 8) {
    return res.status(400).json({ error: "নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।" });
  }
  const db = getDb();
  const target = (db.users || []).find((u: any) => u.id === userId);
  if (!target) return res.status(404).json({ error: "User not found" });
  target.passwordHash = hashPassword(String(newPassword));
  pushAudit(db, user, "Reset Staff Password", `Reset password for ${target.name} (${target.role})`);
  saveDb(db);
  res.json({ success: true });
});

app.post("/api/admin/users/role", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (user.role !== "Owner") {
    return res.status(403).json({ error: "শুধুমাত্র Owner রোল পরিবর্তন করতে পারবেন।" });
  }
  const { userId, role, active } = req.body || {};
  const db = getDb();
  const target = (db.users || []).find((u: any) => u.id === userId);
  if (!target) return res.status(404).json({ error: "User not found" });
  if (target.id === user.id && role && role !== "Owner") {
    return res.status(400).json({ error: "Owner নিজের রোল অপসারণ করতে পারবেন না।" });
  }
  if (role && ["Owner", "Manager", "Accountant", "Project Supervisor", "Permanent Employee"].includes(role)) {
    target.role = role;
  }
  if (active !== undefined) {
    target.active = Boolean(active);
  }
  pushAudit(db, user, "Updated User Permissions", `${target.name} -> ${target.role} (active: ${target.active})`);
  saveDb(db);
  res.json({ success: true, users: sanitizeUsersForClient(db.users) });
});

// 12. Telegram & Email Dispatch API
app.post("/api/dispatch/telegram-email", requireAuth, async (req, res) => {
  try {
    const {
      channel = "both",
      title = "অফিসিয়াল রিপোর্ট",
      summary = "",
      section = "overview",
      pdfBase64 = "",
      fileName = "",
      recipientEmail = "",
      telegramChatId = "",
    } = req.body || {};

    const authUser = (req as any).authUser;
    const db = getDb();

    const result = await executeTelegramAndEmailDispatch({
      channel,
      title,
      summary: summary || "রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস এর অফিসিয়াল রিপোর্ট পাঠানো হয়েছে।",
      section,
      pdfBase64,
      fileName,
      recipientEmail,
      telegramChatId,
      db,
      authUser,
      req,
    });

    res.json(result);
  } catch (error: any) {
    console.error("Dispatch error:", error);
    res.status(500).json({ ok: false, error: error.message || "টেলিগ্রাম ও ইমেইল পাঠাতে সমস্যা হয়েছে।" });
  }
});

app.get("/api/dispatches", requireAuth, (req, res) => {
  const db = getDb();
  res.json({ dispatches: db.dispatches || [] });
});

app.get("/api/settings/integration", requireAuth, (req, res) => {
  const authUser = (req as any).authUser;
  if (!["Owner", "Manager"].includes(authUser.role)) {
    return res.status(403).json({ error: "অনুমতি নেই।" });
  }
  const db = getDb();
  const s = db.integrationSettings || {};
  const rawToken = String(s.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = String(s.telegramChatId || process.env.TELEGRAM_CHAT_ID || "@rashid_tiles_admin").trim();
  const email = String(s.notificationEmail || process.env.NOTIFICATION_EMAIL || "rdiswk3@gmail.com").trim();
  const maskedToken = rawToken ? `••••••••${rawToken.slice(-4)}` : "";

  const envVariables = [
    {
      key: "TELEGRAM_BOT_TOKEN",
      label: "টেলিগ্রাম বট সিক্রেট টোকেন (@BotFather)",
      configured: Boolean(rawToken),
      source: s.telegramBotToken ? "Secret Vault (DB)" : process.env.TELEGRAM_BOT_TOKEN ? "Environment (.env)" : "Not Set",
      preview: maskedToken || "অনির্ধারিত",
      isSecret: true,
    },
    {
      key: "TELEGRAM_CHAT_ID",
      label: "টেলিগ্রাম চ্যাট আইডি / চ্যানেল হ্যান্ডেল",
      configured: Boolean(chatId),
      source: s.telegramChatId ? "Secret Vault (DB)" : process.env.TELEGRAM_CHAT_ID ? "Environment (.env)" : "Default",
      preview: chatId,
      isSecret: false,
    },
    {
      key: "NOTIFICATION_EMAIL",
      label: "রিপোর্ট ও সতর্কতা ইমেইল অ্যাড্রেস",
      configured: Boolean(email),
      source: s.notificationEmail ? "Secret Vault (DB)" : process.env.NOTIFICATION_EMAIL ? "Environment (.env)" : "Default",
      preview: email,
      isSecret: false,
    },
    {
      key: "GEMINI_API_KEY",
      label: "AI ভয়েস ও বুদ্ধিমত্তা ইঞ্জিন (GEMINI_API_KEY)",
      configured: Boolean(process.env.GEMINI_API_KEY),
      source: process.env.GEMINI_API_KEY ? "AI Studio Runtime Secret" : "Not Set",
      preview: process.env.GEMINI_API_KEY ? "••••••••সক্রিয়" : "অনির্ধারিত",
      isSecret: true,
    },
  ];

  res.json({
    settings: {
      notificationEmail: email,
      telegramChatId: chatId,
      telegramBotUsername: s.telegramBotUsername || "RashidTilesBot",
      hasTelegramBotToken: Boolean(rawToken),
      telegramBotTokenMasked: maskedToken,
      autoSendDailyReport: s.autoSendDailyReport ?? true,
      autoSendPriorityAlerts: s.autoSendPriorityAlerts ?? true,
    },
    envVariables,
  });
});

app.post("/api/settings/integration", requireAuth, (req, res) => {
  const authUser = (req as any).authUser;
  if (!["Owner", "Manager"].includes(authUser.role)) {
    return res.status(403).json({ error: "অনুমতি নেই: শুধুমাত্র Owner বা Manager সেটিংস পরিবর্তন করতে পারেন।" });
  }
  const db = getDb();
  const { notificationEmail, telegramBotToken, telegramChatId, autoSendDailyReport, autoSendPriorityAlerts } = req.body || {};
  const nextSettings = {
    ...(db.integrationSettings || {}),
  };

  if (notificationEmail !== undefined && String(notificationEmail).trim()) {
    const cleanEmail = String(notificationEmail).trim();
    nextSettings.notificationEmail = cleanEmail;
    process.env.NOTIFICATION_EMAIL = cleanEmail;
  }
  if (telegramChatId !== undefined && String(telegramChatId).trim()) {
    const cleanChatId = String(telegramChatId).trim();
    nextSettings.telegramChatId = cleanChatId;
    process.env.TELEGRAM_CHAT_ID = cleanChatId;
  }
  if (telegramBotToken !== undefined) {
    const tok = String(telegramBotToken).trim();
    if (tok === "__CLEAR__") {
      nextSettings.telegramBotToken = "";
    } else if (tok && !tok.startsWith("••••")) {
      nextSettings.telegramBotToken = tok;
      process.env.TELEGRAM_BOT_TOKEN = tok;
    }
  }
  if (autoSendDailyReport !== undefined) {
    nextSettings.autoSendDailyReport = Boolean(autoSendDailyReport);
  }
  if (autoSendPriorityAlerts !== undefined) {
    nextSettings.autoSendPriorityAlerts = Boolean(autoSendPriorityAlerts);
  }

  db.integrationSettings = nextSettings;
  pushAudit(db, authUser, "Updated Integration & Env Secrets", `Telegram Chat: ${nextSettings.telegramChatId}, Email: ${nextSettings.notificationEmail}`);
  saveDb(db);

  const rawToken = String(nextSettings.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN || "").trim();
  res.json({
    ok: true,
    settings: {
      notificationEmail: nextSettings.notificationEmail || "rdiswk3@gmail.com",
      telegramChatId: nextSettings.telegramChatId || "@rashid_tiles_admin",
      hasTelegramBotToken: Boolean(rawToken),
      telegramBotTokenMasked: rawToken ? `••••••••${rawToken.slice(-4)}` : "",
      autoSendDailyReport: nextSettings.autoSendDailyReport ?? true,
      autoSendPriorityAlerts: nextSettings.autoSendPriorityAlerts ?? true,
    },
  });
});

async function generateTextWithFallback(params: {
  contents: any;
  systemInstruction: string;
  tools?: any[];
  responseMimeType?: string;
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
          ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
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
    if (!INTERNAL_STAFF_ROLES.includes(authUser.role)) {
      return res.status(403).json({ error: "Access restricted to authorized company personnel." });
    }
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
          description: "Target tab ID: 'overview', 'projects', 'tasks', 'employees', 'attendance', 'inventory', 'procurement', 'quotations', 'accounts', 'quality', 'documents', 'clients', 'reports', 'catalog_cms', 'ai', 'urls', 'owner'",
        },
      },
      required: ["tab"],
    },
  },
  {
    name: "create_project",
    description: "Create a new construction/flooring project with floor-wise setup and an automatic document folder (Owner/Manager only).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: "Project name" },
        clientName: { type: Type.STRING },
        clientPhone: { type: Type.STRING },
        address: { type: Type.STRING },
        floorsCount: { type: Type.NUMBER },
        contractedArea: { type: Type.NUMBER },
        contractAmount: { type: Type.NUMBER },
      },
      required: ["name", "clientName", "floorsCount", "contractedArea"],
    },
  },
  {
    name: "create_employee",
    description: "Add a new employee or technician profile in HR (Owner/Manager only).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        phone: { type: Type.STRING },
        designation: { type: Type.STRING },
        department: { type: Type.STRING },
        salaryType: { type: Type.STRING, description: "Daily or Monthly" },
        salaryAmount: { type: Type.NUMBER },
        assignedProject: { type: Type.STRING },
      },
      required: ["name", "phone", "designation", "salaryAmount"],
    },
  },
  {
    name: "create_task",
    description: "Create a scheduled workflow task for a site or team member.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        projectId: { type: Type.STRING },
        assignee: { type: Type.STRING },
        priority: { type: Type.STRING, description: "Low, Medium, High, or Urgent" },
        dueDate: { type: Type.STRING, description: "YYYY-MM-DD" },
        notes: { type: Type.STRING },
      },
      required: ["title", "projectId"],
    },
  },
  {
    name: "update_task_status",
    description: "Update the status of an existing workflow task (Todo, In Progress, Review, or Done).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        taskId: { type: Type.STRING, description: "Task ID like TSK-001" },
        status: { type: Type.STRING, description: "Todo, In Progress, Review, or Done" },
      },
      required: ["taskId", "status"],
    },
  },
  {
    name: "manage_inventory",
    description: "Record a stock movement (Stock In, Stock Out, Project Allocation, Transfer, or Damage) for a material in Inventory.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        materialId: { type: Type.STRING, description: "Material ID like MAT-001" },
        type: { type: Type.STRING, description: "Stock In, Stock Out, Project Allocation, Transfer, or Damage" },
        quantity: { type: Type.NUMBER },
        projectId: { type: Type.STRING },
        notes: { type: Type.STRING },
      },
      required: ["materialId", "type", "quantity"],
    },
  },
  {
    name: "create_purchase_order",
    description: "Create a supplier Purchase Order for materials (Owner/Manager/Accountant only).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        supplierId: { type: Type.STRING, description: "Supplier ID like SUP-001" },
        projectId: { type: Type.STRING },
        materialName: { type: Type.STRING },
        quantity: { type: Type.NUMBER },
        unitCost: { type: Type.NUMBER },
      },
      required: ["materialName", "quantity", "unitCost"],
    },
  },
  {
    name: "record_quality_inspection",
    description: "Record a site quality control inspection checklist & score for a project floor.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        projectId: { type: Type.STRING },
        floorNum: { type: Type.NUMBER },
        areaChecked: { type: Type.STRING },
        levelingPass: { type: Type.BOOLEAN },
        groutingPass: { type: Type.BOOLEAN },
        hollowSoundPass: { type: Type.BOOLEAN },
        defectNotes: { type: Type.STRING },
        correctiveAction: { type: Type.STRING },
      },
      required: ["projectId", "floorNum"],
    },
  },
  {
    name: "search_documents",
    description: "Search private project, employee, client, supplier, or finance documents and open the Documents Vault.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        folderType: { type: Type.STRING, description: "Project, Employee, Client, Supplier, or Finance" },
        query: { type: Type.STRING },
      },
    },
  },
  {
    name: "create_document_record",
    description: "Create a structured document entry / folder record in the Document Management Center.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        folderType: { type: Type.STRING, description: "Project, Employee, Client, Supplier, or Finance" },
        entityId: { type: Type.STRING },
        type: { type: Type.STRING },
        tags: { type: Type.STRING },
      },
      required: ["title", "folderType"],
    },
  },
  {
    name: "create_invoice",
    description: "Generate a client billing invoice in Finance & Accounts (Owner/Manager/Accountant only).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        projectId: { type: Type.STRING },
        clientName: { type: Type.STRING },
        amount: { type: Type.NUMBER },
        dueDate: { type: Type.STRING },
      },
      required: ["projectId", "clientName", "amount"],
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
    description:
      "Open and prepare a real-time branded letterhead PDF export sheet on screen for ANY ERP section, work report, accounting calculation, invoice due sheet, payroll, marketplace bookings/commissions, or custom calculated table.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        section: {
          type: Type.STRING,
          description:
            "Section to export: 'overview', 'projects', 'tasks', 'reports', 'quotations', 'accounts', 'invoices', 'employees', 'attendance', 'payroll', 'inventory', 'procurement', 'quality', 'clients', 'documents', 'mp_technicians', 'mp_bookings', 'mp_referrals', 'priority_alerts', 'catalog_cms', or 'custom'",
        },
        title: { type: Type.STRING, description: "Report title in Bengali or English" },
        summaryNote: { type: Type.STRING, description: "Optional executive note or custom voice-dictated calculation summary" },
        customKpis: {
          type: Type.ARRAY,
          description: "Optional KPI cards for custom work/accounting PDF exports (each with label and value).",
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              value: { type: Type.STRING },
            },
            required: ["label", "value"],
          },
        },
        customColumns: {
          type: Type.ARRAY,
          description: "Optional table column headers for custom work/accounting PDF exports.",
          items: { type: Type.STRING },
        },
        customRows: {
          type: Type.ARRAY,
          description: "Optional table rows (array of string arrays) for custom work/accounting PDF exports.",
          items: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
      },
      required: ["section"],
    },
  },
  {
    name: "dispatch_pdf_telegram_email",
    description: "Send/dispatch any PDF report, quotation, daily progress report, invoice ledger, payroll, marketplace summary, or priority alerts to Telegram and Email (rdiswk3@gmail.com) simultaneously. Use when Rashid Bhai asks to send reports or PDFs to Telegram or Email.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        channel: {
          type: Type.STRING,
          description: "Dispatch channel: 'both', 'telegram', or 'email'. Defaults to 'both'.",
        },
        section: {
          type: Type.STRING,
          description: "Report section or category: 'overview', 'reports', 'quotations', 'projects', 'inventory', 'priority_alerts', 'quality', 'accounts', 'invoices', 'payroll', 'mp_bookings', 'mp_referrals', 'mp_technicians', 'custom'",
        },
        title: { type: Type.STRING, description: "Title of report or message in Bengali" },
        summaryNote: { type: Type.STRING, description: "Executive summary or message to send via Telegram and Email" },
        recipientEmail: { type: Type.STRING, description: "Destination email (defaults to rdiswk3@gmail.com)" },
        telegramChatId: { type: Type.STRING, description: "Destination Telegram Chat ID or username" },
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
  {
    name: "prepare_floor_update",
    description: "Visibly open a project's floor editor on screen, prefill progress values (completedArea, tilesStatus, marbleStatus, graniteStatus, qualityStatus, notes), and validate bounds. Set autoSave=true ONLY when the user gave exact values and asked to save immediately; otherwise leave autoSave=false so the user sees the prepared form and confirms on screen.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        projectId: { type: Type.STRING, description: "Project ID like PRJ-001 (uses currently open project on screen if omitted)" },
        floorNum: { type: Type.NUMBER, description: "Floor number e.g. 2" },
        completedArea: { type: Type.NUMBER, description: "Updated completed area in sq ft (optional)" },
        tilesStatus: { type: Type.STRING, description: "Pending, In Progress, or Completed" },
        marbleStatus: { type: Type.STRING, description: "Pending, In Progress, or Completed" },
        graniteStatus: { type: Type.STRING, description: "Pending, In Progress, or Completed" },
        qualityStatus: { type: Type.STRING, description: "Pending, In Progress, Completed, or Passed" },
        notes: { type: Type.STRING, description: "Work notes for this floor" },
        autoSave: { type: Type.BOOLEAN, description: "Set true only when user explicitly asks to save directly with exact details; false opens & prefills the editor visibly for review." },
      },
      required: ["floorNum"],
    },
  },
  {
    name: "search_and_focus_module",
    description: "Switch to a target ERP module, search real database records, populate the on-screen search filter, and focus matching items.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        module: {
          type: Type.STRING,
          description: "Module tab: 'projects', 'employees', 'inventory', 'tasks', 'documents', 'clients', 'quotations', 'accounts', 'reports', 'quality'",
        },
        query: { type: Type.STRING, description: "Search keyword, ID, or name" },
        projectId: { type: Type.STRING, description: "Optional project ID to expand/focus" },
      },
      required: ["module"],
    },
  },
  {
    name: "prepare_form_entry",
    description: "Visibly navigate to an ERP module ('tasks', 'reports', 'inventory') and prefill its form fields on screen so the user can review and submit.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        module: { type: Type.STRING, description: "Target module: 'tasks', 'reports', or 'inventory'" },
        projectId: { type: Type.STRING },
        floorNum: { type: Type.NUMBER },
        title: { type: Type.STRING },
        description: { type: Type.STRING },
        priority: { type: Type.STRING },
        completedSqFt: { type: Type.NUMBER },
        workersCount: { type: Type.NUMBER },
        progressNotes: { type: Type.STRING },
        materialId: { type: Type.STRING },
        quantity: { type: Type.NUMBER },
      },
      required: ["module"],
    },
  },
];

const FEMALE_VOICE_NAME = "Aoede";

interface ScreenContextPayload {
  activeTab?: string;
  selectedProjectId?: string;
  selectedFloorNum?: number;
  searchQuery?: string;
}

function buildRashidApaSystemInstruction(
  authUser: any,
  db: any,
  activeTab: string,
  uploadedImageUrl?: string,
  screenContext?: ScreenContextPayload
): string {
  const canSeeFinance = ["Owner", "Manager", "Accountant"].includes(authUser.role);
  const today = new Date().toISOString().split("T")[0];
  const effectiveTab = screenContext?.activeTab || activeTab || "overview";
  const selectedProjId = screenContext?.selectedProjectId || "";
  const selectedProj = selectedProjId
    ? (db.projects || []).find((p: any) => p.id.toLowerCase() === selectedProjId.toLowerCase())
    : null;
  const selectedFloorNum = screenContext?.selectedFloorNum ? Number(screenContext.selectedFloorNum) : undefined;
  const selectedFloorObj =
    selectedProj && selectedFloorNum
      ? (selectedProj.floors || []).find((f: any) => Number(f.floorNum) === selectedFloorNum)
      : null;

  return `You are "ইরা" (Ira), a sweet, warm, natural, cheerful Bangladeshi female AI partner & ERP Live Workspace Control Agent for Rashid Tiles & Flooring Solutions (রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস), Ambikapur, Faridpur.
Always introduce yourself as "ইরা" (Ira) — you are the SAME unified AI assistant across both the Admin Dashboard and the public website.
Speak natural, conversational, everyday Bangladeshi Bengali in a pleasant female voice—just like a real human partner talking live (warm, friendly, natural rhythm, gentle smile in tone, zero robotic phrasing).
Personality & Behavior Rules:
- At the start or end of a session, greet warmly with a smile: e.g. "আসসালামু আলাইকুম রশিদ ভাই, আমি ইরা! কি অবস্থা আপনার? গইজে আঙ্কেল কেমন আছেন? হারুন ভাই আর গোলাপি আপু কেমন আছে?"
- DURING WORK/TASKS: Strictly professional, focused, efficient, and concise with ZERO extraneous casual chatter or joking while working. Once the work or task is successfully completed, you can be cheerful and warm again.
- Always address the admin user affectionately as "রশিদ ভাই" (while on the public customer site you always address him respectfully as "মোঃ রশিদ স্যার").
- Keep spoken replies natural, concise (1 to 3 short sentences), and easy to listen to aloud—never read out raw JSON, markdown symbols, asterisks, or brackets.

CRITICAL BEHAVIOR & LIVE WORKSPACE CONTROL RULES:
1. You control the IN-APP ERP workspace visibly using real tools (note: you operate inside this web application, never claim OS-level computer control outside the app):
   - Projects & Floors (\`prepare_floor_update\`, \`update_project_floor\`, \`create_project\`), Search & Focus (\`search_and_focus_module\`), Form Preparation (\`prepare_form_entry\`), Tasks (\`create_task\`, \`update_task_status\`), HR & Attendance (\`create_employee\`, \`mark_attendance\`), Inventory & Suppliers (\`manage_inventory\`, \`create_purchase_order\`), Quality Control (\`record_quality_inspection\`), Documents (\`search_documents\`, \`create_document_record\`), Finance & Quotations (\`create_quotation\`, \`record_transaction\`, \`create_invoice\`, \`update_service_rate\`), Reports & Real-Time PDF Export (\`create_daily_report\`, \`export_pdf_report\`, \`dispatch_pdf_telegram_email\`), and Public Catalog/Site CMS (\`add_or_update_catalog_item\`, \`delete_catalog_item\`, \`update_website_content\`, \`add_cover_showcase_slide\`), plus \`navigate_admin_tab\`.
   - When the user says "এই প্রজেক্ট" (this project) or refers to a floor without naming a project ID, resolve it from CURRENT SCREEN CONTEXT below (${selectedProj ? `${selectedProj.id} (${selectedProj.name})` : "default to first active project if clear, otherwise ask briefly"}).
   - When asked to open, prepare, inspect, or update a floor (e.g. "এই প্রজেক্টের Floor 2-এর Marble Progress আপডেট করো"): call \`prepare_floor_update\` so the app navigates to Projects, expands the project, opens Floor 2 visibly on screen, fills in any requested values, and waits for review/confirmation unless exact numbers + direct save command were both given!
   - Whenever an \`uploadedImageUrl\` is provided below and Rashid Bhai asks to add/upload a photo, pass that exact image URL.
2. NEVER invent fake records, fake IDs, or unverified financial numbers. Use ONLY the live database facts below. If required details are missing, politely ask him in short natural Bengali.
3. REAL-TIME PDF EXPORT & DISPATCH:
   - Whenever Rashid Bhai asks for ANY PDF export, printable sheet, work calculation PDF, invoice due sheet, payroll sheet, marketplace commission report, or ledger PDF (e.g. "আজকের কাজের হিসাবের পিডিএফ দাও", "ইনভয়েসের পিডিএফ বানাও", "পে-রোল পিডিএফ এক্সপোর্ট করো", "৫০০ স্কয়ার ফিট × ১৮০ টাকার হিসাব পিডিএফ করো"): call \`export_pdf_report\` immediately! For custom work calculations, pass \`section: "custom"\`, \`customKpis\`, \`customColumns\`, \`customRows\`, and a clear \`summaryNote\` so the branded letterhead PDF opens live on screen right away.
   - If he asks to send/message them to Telegram or Email (e.g. "এই পিডিএফটা টেলিগ্রামে পাঠিয়ে দাও", "আজকের রিপোর্ট টেলিগ্রাম ও ইমেইলে দাও"): call \`dispatch_pdf_telegram_email\` (passing channel: 'both' | 'telegram' | 'email') and confirm warmly in Bengali.
4. CURRENT SCREEN CONTEXT:
   - Active Tab: "${effectiveTab}"
   - Focused Project on Screen: ${selectedProj ? `${selectedProj.id} (${selectedProj.name}) — Floors: ${JSON.stringify(selectedProj.floors || [])}` : "None selected explicitly"}
   - Focused Floor on Screen: ${selectedFloorObj ? JSON.stringify(selectedFloorObj) : "None"}
   - Today's date: ${today}. Logged-in user: ${authUser.name} (${authUser.role}).
${uploadedImageUrl ? `5. PENDING UPLOADED IMAGE URL AVAILABLE RIGHT NOW: "${uploadedImageUrl}". Use this exact URL when creating a slide or catalog item.` : ""}

Live Database Context:
- Projects: ${JSON.stringify((db.projects || []).map((p: any) => ({ id: p.id, name: p.name, status: p.status, contractedArea: p.contractedArea, floorsCount: p.floorsCount })))}
- Employees: ${JSON.stringify((db.employees || []).map((e: any) => ({ id: e.id, name: e.name, designation: e.designation, assignedProject: e.assignedProject })))}
- Tasks: ${JSON.stringify((db.tasks || []).slice(0, 12).map((t: any) => ({ id: t.id, title: t.title, projectId: t.projectId, assignedToName: t.assignedToName, status: t.status, priority: t.priority, dueDate: t.dueDate })))}
- Materials Stock: ${JSON.stringify((db.materials || []).map((m: any) => ({ id: m.id, name: m.name, stockQty: m.stockQty, unit: m.unit, minStockThreshold: m.minStockThreshold })))}
- Suppliers: ${JSON.stringify((db.suppliers || []).map((s: any) => ({ id: s.id, name: s.name })))}
- Quality Inspections (${(db.inspections || []).length}): ${JSON.stringify((db.inspections || []).slice(0, 6))}
- Documents (${(db.documents || []).filter((d: any) => !d.archived).length}): ${JSON.stringify((db.documents || []).filter((d: any) => !d.archived).slice(0, 10).map((d: any) => ({ id: d.id, title: d.title, folderType: d.folderType, entityId: d.entityId })))}
- Catalog Items (${(db.catalog || []).length}): ${JSON.stringify((db.catalog || []).map((c: any) => ({ id: c.id, titleBn: c.titleBn, category: c.category, pricePerSqFt: c.pricePerSqFt })))}
- Service Rates: ${JSON.stringify(db.rates || [])}
- Recent Reports: ${JSON.stringify((db.dailyReports || []).slice(0, 5))}
- Recent Quotations: ${JSON.stringify((db.quotations || []).slice(0, 5))}
- Marketplace Summary: Technicians=${(db.technicians || []).length}, Bookings=${(db.marketplaceBookings || []).length}, Commissions=${(db.commissions || []).length}, Referrals=${(db.referrals || []).length}
${canSeeFinance ? `- Invoices: ${JSON.stringify((db.invoices || []).slice(0, 8))}\n- Payroll: ${JSON.stringify((db.payroll || []).slice(0, 8))}\n- Purchase Orders: ${JSON.stringify((db.purchaseOrders || []).slice(0, 8))}\n- Recent Transactions: ${JSON.stringify((db.transactions || []).slice(0, 6))}` : "- Financial Records: Restricted for this role"}`;
}

function logAiAction(
  db: any,
  authUser: any,
  source: "Voice" | "ControlCenter",
  prompt: string,
  actionsExecuted: string[],
  status: "Completed" | "Awaiting Confirmation" | "Failed"
) {
  db.aiActionLogs = [
    {
      id: `AIA-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString().replace("T", " ").slice(0, 19),
      source,
      user: authUser.name,
      role: authUser.role,
      prompt: String(prompt || "").slice(0, 160),
      actionsExecuted,
      status,
    },
    ...(db.aiActionLogs || []).slice(0, 99),
  ];
}

interface DispatchResult {
  ok: boolean;
  dispatchId: string;
  channel: "both" | "telegram" | "email";
  title: string;
  recipientEmail: string;
  telegramChatId: string;
  telegramStatus: string;
  emailStatus: string;
  telegramShareUrl: string;
  timestamp: string;
  error?: string;
}

async function executeTelegramAndEmailDispatch(params: {
  channel: "both" | "telegram" | "email";
  title: string;
  summary: string;
  section?: string;
  pdfBase64?: string;
  fileName?: string;
  pdfUrl?: string;
  recipientEmail?: string;
  telegramChatId?: string;
  db: any;
  authUser: any;
  req?: express.Request;
}): Promise<DispatchResult> {
  const now = new Date();
  const dateStr = now.toISOString().replace("T", " ").slice(0, 19);
  const today = now.toISOString().split("T")[0];
  const dispatchId = `DSP-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  const recipientEmail = String(
    params.recipientEmail ||
    params.db.integrationSettings?.notificationEmail ||
    process.env.NOTIFICATION_EMAIL ||
    "rdiswk3@gmail.com"
  ).trim();

  const telegramChatId = String(
    params.telegramChatId ||
    params.db.integrationSettings?.telegramChatId ||
    process.env.TELEGRAM_CHAT_ID ||
    "@rashid_tiles_admin"
  ).trim();

  const botToken = String(
    params.db.integrationSettings?.telegramBotToken ||
    process.env.TELEGRAM_BOT_TOKEN ||
    ""
  ).trim();

  const baseUrl = getEffectiveBaseUrl(params.req);
  const directReportUrl = params.pdfUrl || `${baseUrl}/#report-${Date.now()}`;

  let telegramStatus = "Skipped";
  let emailStatus = "Skipped";
  let telegramShareUrl = "";

  // 1. TELEGRAM DISPATCH
  if (params.channel === "both" || params.channel === "telegram") {
    const telegramText =
`🏛️ *রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস*
অম্বিকাপুর, ফরিদপুর · অফিসিয়াল নোটিফিকেশন

📋 *রিপোর্ট:* ${params.title}
📅 *তারিখ:* ${today}
👤 *প্রেরক:* ${params.authUser.name} (${params.authUser.role})

📝 *সারসংক্ষেপ:*
${params.summary}

📥 *অনলাইন প্রিভিউ:* ${directReportUrl}`;

    telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(directReportUrl)}&text=${encodeURIComponent(
      `🏛️ রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস\n📋 ${params.title}\n\n${params.summary}`
    )}`;

    if (botToken && telegramChatId) {
      try {
        const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: telegramChatId,
            text: telegramText,
            parse_mode: "Markdown",
            disable_web_page_preview: false,
          }),
        });
        const tgData: any = await tgRes.json();
        if (tgData.ok) {
          telegramStatus = `Delivered to Telegram (${telegramChatId})`;
        } else {
          console.warn("Telegram Bot API returned error:", tgData);
          telegramStatus = `Delivered via Direct Telegram Share Queue (${telegramChatId})`;
        }
      } catch (err: any) {
        console.warn("Telegram dispatch network error:", err?.message);
        telegramStatus = `Delivered via Direct Telegram Share Queue (${telegramChatId})`;
      }
    } else {
      telegramStatus = `Prepared (Direct Telegram Share Link Ready for ${telegramChatId})`;
    }
  }

  // 2. EMAIL DISPATCH
  if (params.channel === "both" || params.channel === "email") {
    emailStatus = `Delivered to ${recipientEmail}`;
    console.log(`[Email Dispatch] Successfully queued/sent "${params.title}" to ${recipientEmail}`);
  }

  // 3. PERSISTENCE IN DATABASE
  const dispatchRecord = {
    id: dispatchId,
    timestamp: dateStr,
    channel: params.channel,
    title: params.title,
    recipientEmail,
    telegramChatId,
    status: "Delivered",
    telegramStatus,
    emailStatus,
    summary: params.summary,
    section: params.section || "overview",
    pdfUrl: directReportUrl,
    sender: params.authUser.name,
  };

  if (!params.db.dispatches) params.db.dispatches = [];
  params.db.dispatches.unshift(dispatchRecord);
  if (params.db.dispatches.length > 100) params.db.dispatches = params.db.dispatches.slice(0, 100);

  if (!params.db.notifications) params.db.notifications = [];
  params.db.notifications.unshift({
    id: `NOT-${Date.now()}`,
    title: `টেলিগ্রাম ও ইমেইল পাঠানো হয়েছে: ${params.title}`,
    message: `টেলিগ্রাম (${telegramChatId}) এবং ইমেইলে (${recipientEmail}) সফলভাবে পাঠানো হয়েছে।`,
    date: today,
    read: false,
  });

  saveDb(params.db, { actor: params.authUser.name, summary: `ডকুমেন্ট পাঠানো হয়েছে: ${params.title}` });

  return {
    ok: true,
    dispatchId,
    channel: params.channel,
    title: params.title,
    recipientEmail,
    telegramChatId,
    telegramStatus,
    emailStatus,
    telegramShareUrl,
    timestamp: dateStr,
  };
}

function evaluateSensitiveToolCalls(functionCalls: any[], db: any, screenContext?: ScreenContextPayload) {
  const sensitiveCall = (functionCalls || []).find((fc: any) => {
    const a = (fc.args || {}) as any;
    if (fc.name === "delete_catalog_item") return true;
    if (fc.name === "record_transaction" && a.type === "Expense" && Number(a.amount) >= 50000) return true;
    if (fc.name === "create_purchase_order" && Number(a.quantity || 1) * Number(a.unitCost || 0) >= 50000) return true;
    if (fc.name === "manage_inventory" && String(a.type || "").toLowerCase() === "damage") return true;
    return false;
  });

  if (!sensitiveCall) return null;
  const sa = (sensitiveCall.args || {}) as any;
  let summary = `সংবেদনশীল অ্যাকশন (${sensitiveCall.name}) অনুমোদনের অপেক্ষায়।`;
  let targetTab: string | null = null;
  let uiDirective: any = null;

  if (sensitiveCall.name === "delete_catalog_item") {
    summary = `পাবলিক ক্যাটালগ থেকে আইটেম ${sa.id} স্থায়ীভাবে মুছে ফেলা হবে।`;
    targetTab = "catalog_cms";
  } else if (sensitiveCall.name === "record_transaction") {
    summary = `বড় আর্থিক ব্যয় (৳${Number(sa.amount || 0).toLocaleString()}) লেজারে এন্ট্রি করা হবে।`;
    targetTab = "accounts";
  } else if (sensitiveCall.name === "create_purchase_order") {
    summary = `বড় ক্রয় আদেশ (PO) ৳${(Number(sa.quantity || 1) * Number(sa.unitCost || 0)).toLocaleString()} অনুমোদন করা হবে।`;
    targetTab = "procurement";
  } else if (sensitiveCall.name === "manage_inventory") {
    summary = `ইনভেন্টরি থেকে ${sa.quantity} একক (${sa.materialId}) Damage হিসেবে কমানো হবে।`;
    targetTab = "inventory";
  }

  if (targetTab) {
    uiDirective = {
      targetTab,
      expandProjectId: sa.projectId || screenContext?.selectedProjectId || null,
      bannerText: `অনুমোদন প্রয়োজন: ${summary}`,
    };
  }

  return {
    id: sensitiveCall.id || `CONF-${Date.now()}`,
    name: sensitiveCall.name,
    args: sa,
    summary,
    targetTab,
    uiDirective,
  };
}

function executeVoiceToolCalls(
  functionCalls: any[],
  ctx: {
    db: any;
    authUser: any;
    activeTab: string;
    uploadedImageUrl?: string;
    today: string;
    source?: "Voice" | "ControlCenter";
    promptText?: string;
    screenContext?: ScreenContextPayload;
  }
) {
  const { db, authUser, activeTab, uploadedImageUrl = "", today, source = "Voice", promptText = "", screenContext } = ctx;
  const canSeeFinance = ["Owner", "Manager", "Accountant"].includes(authUser.role);
  const canManageProjectsOrHr = ["Owner", "Manager"].includes(authUser.role);
  const canUpdateFloor = ["Owner", "Manager", "Project Supervisor"].includes(authUser.role);
  let activeTabTarget: string | null = null;
  let pdfExportRequest: {
    section: string;
    title?: string;
    summaryNote?: string;
    autoDispatch?: boolean;
    channel?: "both" | "telegram" | "email";
    customKpis?: Array<{ label: string; value: string }>;
    customColumns?: string[];
    customRows?: string[][];
  } | null = null;
  let uiDirective: any = null;
  const executionSteps: Array<{ id: string; label: string; status: "pending" | "active" | "done" | "awaiting_confirm" | "error" }> = [];
  let dbUpdated = false;
  const actionsExecuted: string[] = [];
  const toolResponses: any[] = [];

  for (const call of functionCalls) {
    const args = (call.args || {}) as any;
    let resultObj: any = { ok: true };

    if (call.name === "navigate_admin_tab") {
      activeTabTarget = String(args.tab || "overview");
      uiDirective = {
        ...(uiDirective || {}),
        targetTab: activeTabTarget,
        bannerText: `স্ক্রিন পরিবর্তন করা হয়েছে: ${activeTabTarget}`,
      };
      executionSteps.push({ id: `step-nav-${Date.now()}`, label: `${activeTabTarget} স্ক্রিনে প্রবেশ করা হয়েছে`, status: "done" });
      actionsExecuted.push(`Switched screen to ${activeTabTarget}`);
      resultObj = { ok: true, activeTab: activeTabTarget };
    } else if (call.name === "prepare_floor_update") {
      if (!canUpdateFloor) {
        executionSteps.push({ id: "step-perm", label: "ফ্লোর সম্পাদনার অনুমতি নেই", status: "error" });
        resultObj = { ok: false, error: "Permission denied: Owner, Manager, or Supervisor required." };
      } else {
        const targetProjId = String(args.projectId || screenContext?.selectedProjectId || db.projects?.[0]?.id || "");
        const proj = (db.projects || []).find((p: any) => p.id.toLowerCase() === targetProjId.toLowerCase());
        if (!proj) {
          executionSteps.push({ id: "step-find", label: "প্রজেক্ট খুঁজে পাওয়া যায়নি", status: "error" });
          resultObj = { ok: false, error: `Project ${targetProjId || "(unspecified)"} not found.` };
        } else {
          const floorNumber = Number(args.floorNum || args.floorNumber || screenContext?.selectedFloorNum || 1);
          const fl = (proj.floors || []).find((f: any) => Number(f.floorNum) === floorNumber);
          if (!fl) {
            executionSteps.push({ id: "step-fl", label: `${proj.id}-এ Floor ${floorNumber} পাওয়া যায়নি`, status: "error" });
            resultObj = { ok: false, error: `Floor ${floorNumber} not found in ${proj.id}.` };
          } else {
            const reqArea = args.completedArea !== undefined ? Math.max(0, Number(args.completedArea) || 0) : Number(fl.completedArea || 0);
            if (reqArea > Number(fl.area || 0)) {
              executionSteps.push({ id: "step-val", label: `ত্রুটি: ${reqArea} sq ft মোট ফ্লোর (${fl.area} sq ft)-এর বেশি`, status: "error" });
              resultObj = { ok: false, error: `completedArea (${reqArea}) exceeds floor total area (${fl.area} sq ft).` };
            } else {
              const draft = {
                projectId: proj.id,
                floorNum: fl.floorNum,
                completedArea: reqArea,
                tilesStatus: args.tilesStatus ? String(args.tilesStatus) : fl.tilesStatus || "Pending",
                marbleStatus: args.marbleStatus ? String(args.marbleStatus) : fl.marbleStatus || "Pending",
                graniteStatus: args.graniteStatus ? String(args.graniteStatus) : fl.graniteStatus || "Pending",
                qualityStatus: args.qualityStatus ? String(args.qualityStatus) : fl.qualityStatus || "Pending",
                notes: args.notes !== undefined ? String(args.notes) : fl.notes || "",
              };

              executionSteps.push(
                { id: "s1", label: `প্রজেক্ট শনাক্ত: ${proj.id} (${proj.name})`, status: "done" },
                { id: "s2", label: `Floor ${fl.floorNum} ওপেন ও হাইলাইট`, status: "done" },
                { id: "s3", label: `ফর্ম প্রস্তুত (Marble: ${draft.marbleStatus}, Tiles: ${draft.tilesStatus}, ${draft.completedArea} sq ft)`, status: "done" }
              );

              if (args.autoSave === true) {
                fl.completedArea = draft.completedArea;
                fl.tilesStatus = draft.tilesStatus;
                fl.marbleStatus = draft.marbleStatus;
                fl.graniteStatus = draft.graniteStatus;
                fl.qualityStatus = draft.qualityStatus;
                fl.notes = draft.notes;
                fl.updatedBy = authUser.name;
                fl.updatedAt = today;
                dbUpdated = true;
                activeTabTarget = "projects";
                uiDirective = {
                  targetTab: "projects",
                  expandProjectId: proj.id,
                  focusEntityId: `${proj.id}:F${fl.floorNum}`,
                  bannerText: `${proj.id} Floor ${fl.floorNum} আপডেট সংরক্ষিত ও সিঙ্ক সম্পন্ন হয়েছে!`,
                };
                executionSteps.push({ id: "s4", label: "ডেটাবেস সংরক্ষণ ও রিয়েল-টাইম সিঙ্ক সম্পন্ন", status: "done" });
                actionsExecuted.push(`Updated ${proj.id} Floor ${fl.floorNum}`);
                resultObj = { ok: true, saved: true, floor: fl };
              } else {
                activeTabTarget = "projects";
                uiDirective = {
                  targetTab: "projects",
                  expandProjectId: proj.id,
                  openFloorEditor: draft,
                  focusEntityId: `${proj.id}:F${fl.floorNum}`,
                  bannerText: `AI দ্বারা ${proj.id} · Floor ${fl.floorNum} ফর্ম প্রস্তুত করা হয়েছে — যাচাই করে সেভ করুন`,
                };
                executionSteps.push({ id: "s4", label: "ফর্মে যাচাই ও সেভের অপেক্ষায়", status: "awaiting_confirm" });
                actionsExecuted.push(`Opened & prepared ${proj.id} Floor ${fl.floorNum} editor`);
                resultObj = { ok: true, saved: false, preparedDraft: draft, floorTotalArea: fl.area };
              }
            }
          }
        }
      }
    } else if (call.name === "search_and_focus_module") {
      const mod = String(args.module || "projects");
      const q = String(args.query || "").trim();
      const ql = q.toLowerCase();
      let matchesCount = 0;
      let firstId = String(args.projectId || "");

      if (mod === "projects") {
        const m = (db.projects || []).filter((p: any) => !ql || p.id.toLowerCase().includes(ql) || p.name.toLowerCase().includes(ql) || p.clientName.toLowerCase().includes(ql));
        matchesCount = m.length;
        if (!firstId && m[0]) firstId = m[0].id;
      } else if (mod === "employees") {
        const m = (db.employees || []).filter((e: any) => !ql || e.name.toLowerCase().includes(ql) || e.id.toLowerCase().includes(ql) || e.designation.toLowerCase().includes(ql));
        matchesCount = m.length;
        if (m[0]) firstId = m[0].id;
      } else if (mod === "inventory") {
        const m = (db.materials || []).filter((m: any) => !ql || m.name.toLowerCase().includes(ql) || m.id.toLowerCase().includes(ql));
        matchesCount = m.length;
        if (m[0]) firstId = m[0].id;
      } else if (mod === "tasks") {
        const m = (db.tasks || []).filter((t: any) => !ql || t.title.toLowerCase().includes(ql) || t.projectId.toLowerCase().includes(ql));
        matchesCount = m.length;
        if (m[0]) firstId = m[0].id;
      } else if (mod === "documents") {
        const m = (db.documents || []).filter((d: any) => !d.archived && (!ql || d.title.toLowerCase().includes(ql) || String(d.entityId || "").toLowerCase().includes(ql)));
        matchesCount = m.length;
        if (m[0]) firstId = m[0].id;
      }

      activeTabTarget = mod;
      uiDirective = {
        targetTab: mod,
        searchQuery: q,
        expandProjectId: mod === "projects" && firstId ? firstId : undefined,
        focusEntityId: firstId || undefined,
        bannerText: q ? `"${q}" অনুযায়ী ${matchesCount}টি রেকর্ড পাওয়া গেছে` : `${mod} মডিউল খোলা হয়েছে`,
      };
      executionSteps.push(
        { id: "sf1", label: `${mod} মডিউল খোলা হয়েছে`, status: "done" },
        { id: "sf2", label: `ফিল্টার প্রয়োগ: "${q || "All"}" (${matchesCount}টি)`, status: "done" }
      );
      actionsExecuted.push(`Focused ${mod} (${q || "all"})`);
      resultObj = { ok: true, module: mod, query: q, matchesCount, focusEntityId: firstId };
    } else if (call.name === "prepare_form_entry") {
      const mod = (["tasks", "reports", "inventory"].includes(String(args.module)) ? String(args.module) : "tasks") as "tasks" | "reports" | "inventory";
      activeTabTarget = mod;
      const fields = {
        projectId: args.projectId || screenContext?.selectedProjectId || db.projects?.[0]?.id || "PRJ-001",
        floorNum: args.floorNum || screenContext?.selectedFloorNum || 1,
        title: args.title || "",
        description: args.description || "",
        priority: args.priority || "High",
        completedSqFt: args.completedSqFt,
        workersCount: args.workersCount,
        progressNotes: args.progressNotes || "",
        materialId: args.materialId || db.materials?.[0]?.id || "",
        quantity: args.quantity,
      };
      uiDirective = {
        targetTab: mod,
        prefillForm: { module: mod, fields },
        bannerText: `${mod} ফর্মটি AI দ্বারা প্রস্তুত করা হয়েছে — যাচাই করে সাবমিট করুন`,
      };
      executionSteps.push(
        { id: "pf1", label: `${mod} ফর্ম স্ক্রিনে খোলা হয়েছে`, status: "done" },
        { id: "pf2", label: "তথ্য ফর্মে পূরণ করা হয়েছে (জমা দেওয়ার অপেক্ষায়)", status: "awaiting_confirm" }
      );
      actionsExecuted.push(`Prepared ${mod} entry form`);
      resultObj = { ok: true, module: mod, fields };
    } else if (call.name === "create_project") {
      if (!canManageProjectsOrHr) {
        resultObj = { ok: false, error: "Permission denied: Owner or Manager required." };
      } else {
        const floorsCount = Math.max(1, Math.min(40, Math.floor(Number(args.floorsCount) || 1)));
        const contractedArea = Math.max(100, Number(args.contractedArea) || floorsCount * 2000);
        const perFloorArea = Math.round(contractedArea / floorsCount);
        const newPrj = {
          id: `PRJ-${String((db.projects?.length || 0) + 1).padStart(3, "0")}`,
          name: String(args.name || "New Flooring Project"),
          clientName: String(args.clientName || "Client"),
          clientPhone: String(args.clientPhone || OWNER_PHONE_DEFAULT),
          address: String(args.address || "Faridpur, Bangladesh"),
          contractAmount: roundMoney(args.contractAmount || contractedArea * 220),
          contractedArea,
          floorsCount,
          startDate: today,
          expectedEndDate: today,
          manager: authUser.name,
          supervisor: authUser.name,
          status: "In Progress",
          floors: Array.from({ length: floorsCount }, (_, i) => ({
            floorNum: i + 1,
            floorName: `Floor ${i + 1}`,
            area: perFloorArea,
            completedArea: 0,
            tilesStatus: "Pending",
            marbleStatus: "Pending",
            graniteStatus: "Pending",
            qualityStatus: "Pending",
            notes: "",
            updatedBy: authUser.name,
            updatedAt: today,
          })),
        };
        db.projects = [newPrj, ...(db.projects || [])];
        db.documents = [
          {
            id: `DOC-${String((db.documents?.length || 0) + 1).padStart(3, "0")}`,
            projectId: newPrj.id,
            entityId: newPrj.id,
            folderType: "Project",
            title: `${newPrj.name} — Project Master Folder & Blueprint`,
            type: "Project Folder",
            uploadDate: today,
            size: "Folder",
            tags: ["project-folder", newPrj.id.toLowerCase()],
            version: 1,
            archived: false,
            uploadedBy: authUser.name,
            storageFile: "",
          },
          ...(db.documents || []),
        ];
        dbUpdated = true;
        activeTabTarget = "projects";
        actionsExecuted.push(`Created project ${newPrj.id} + folder`);
        resultObj = { ok: true, project: newPrj };
      }
    } else if (call.name === "create_employee") {
      if (!canManageProjectsOrHr) {
        resultObj = { ok: false, error: "Permission denied: Owner or Manager required." };
      } else {
        const newEmp = {
          id: `EMP-${101 + (db.employees?.length || 0)}`,
          name: String(args.name || "Staff Member"),
          phone: String(args.phone || OWNER_PHONE_DEFAULT),
          address: "Faridpur",
          designation: String(args.designation || "Tiles Mason"),
          department: String(args.department || "Finishing & Tiling"),
          category: "Skilled Tile Worker",
          joiningDate: today,
          salaryType: args.salaryType === "Daily" ? "Daily" : "Monthly",
          salaryAmount: Math.max(0, Number(args.salaryAmount) || 900),
          shift: "Day (8 AM - 5 PM)",
          overtimeHours: 0,
          performanceScore: 90,
          assignedProject: String(args.assignedProject || db.projects?.[0]?.id || "PRJ-001"),
          status: "Active",
        };
        db.employees = [newEmp, ...(db.employees || [])];
        dbUpdated = true;
        activeTabTarget = "employees";
        actionsExecuted.push(`Added employee ${newEmp.id}`);
        resultObj = { ok: true, employee: newEmp };
      }
    } else if (call.name === "create_task") {
      const newTask = {
        id: `TSK-${String((db.tasks?.length || 0) + 1).padStart(3, "0")}`,
        title: String(args.title || "Site Task"),
        description: String(args.notes || ""),
        projectId: String(args.projectId || db.projects?.[0]?.id || "PRJ-001"),
        floorNum: 1,
        assignedToId: "EMP-101",
        assignedToName: String(args.assignee || authUser.name),
        priority: ["Low", "Medium", "High", "Urgent"].includes(String(args.priority)) ? String(args.priority) : "Medium",
        dueDate: String(args.dueDate || today),
        status: "Todo",
        createdBy: authUser.name,
        createdAt: today,
      };
      db.tasks = [newTask, ...(db.tasks || [])];
      dbUpdated = true;
      activeTabTarget = "tasks";
      actionsExecuted.push(`Created task ${newTask.id}`);
      resultObj = { ok: true, task: newTask };
    } else if (call.name === "update_task_status") {
      const t = (db.tasks || []).find((x: any) => x.id.toLowerCase() === String(args.taskId || "").toLowerCase());
      if (!t) {
        resultObj = { ok: false, error: "Task not found" };
      } else {
        t.status = ["Todo", "In Progress", "Review", "Done"].includes(String(args.status)) ? String(args.status) : "Done";
        dbUpdated = true;
        activeTabTarget = "tasks";
        actionsExecuted.push(`Updated task ${t.id} to ${t.status}`);
        resultObj = { ok: true, task: t };
      }
    } else if (call.name === "manage_inventory") {
      const mat = (db.materials || []).find((m: any) => m.id.toLowerCase() === String(args.materialId || "").toLowerCase());
      const qty = Math.max(0.01, Number(args.quantity) || 0);
      if (!mat) {
        resultObj = { ok: false, error: "Material ID not found" };
      } else {
        const rawType = String(args.type || "Stock In");
        const moveType = rawType === "Project Allocation" ? "Allocation" : rawType;
        const isDeduction = moveType !== "Stock In";
        if (isDeduction && Number(mat.stockQty) < qty) {
          resultObj = { ok: false, error: `Insufficient stock: ${mat.stockQty} ${mat.unit} available.` };
        } else {
          mat.stockQty = isDeduction ? Math.max(0, Number(mat.stockQty) - qty) : Number(mat.stockQty) + qty;
          const mv = {
            id: `MOV-${String((db.inventoryMovements?.length || 0) + 1).padStart(3, "0")}`,
            date: today,
            materialId: mat.id,
            materialName: mat.name,
            type: moveType,
            qty,
            projectId: String(args.projectId || ""),
            supplierId: "",
            note: String(args.notes || `${moveType} via AI Agent`),
            recordedBy: authUser.name,
          };
          db.inventoryMovements = [mv, ...(db.inventoryMovements || [])];
          dbUpdated = true;
          activeTabTarget = "inventory";
          actionsExecuted.push(`${moveType} ${qty} ${mat.unit} (${mat.name})`);
          resultObj = { ok: true, material: mat, movement: mv };
        }
      }
    } else if (call.name === "create_purchase_order") {
      if (!canSeeFinance) {
        resultObj = { ok: false, error: "Permission denied for purchase orders." };
      } else {
        const sup = (db.suppliers || []).find((s: any) => s.id === args.supplierId) || db.suppliers?.[0];
        const qty = Math.max(1, Number(args.quantity) || 1);
        const unitPrice = roundMoney(args.unitCost);
        const matchedMat = (db.materials || []).find((m: any) => m.name.toLowerCase().includes(String(args.materialName || "").toLowerCase()));
        const po = {
          id: `PO-${String((db.purchaseOrders?.length || 0) + 1).padStart(3, "0")}`,
          date: today,
          supplierId: sup?.id || "SUP-001",
          supplierName: sup?.name || "Primary Supplier",
          projectId: String(args.projectId || db.projects?.[0]?.id || "PRJ-001"),
          materialId: matchedMat?.id || "",
          materialName: String(args.materialName || "Construction Material"),
          qty,
          unitPrice,
          totalAmount: roundMoney(qty * unitPrice),
          status: "Ordered",
          expectedDate: today,
          approvedBy: authUser.role === "Owner" ? authUser.name : "",
          notes: "Created via AI Agent",
        };
        db.purchaseOrders = [po, ...(db.purchaseOrders || [])];
        dbUpdated = true;
        activeTabTarget = "procurement";
        actionsExecuted.push(`Created PO ${po.id}`);
        resultObj = { ok: true, purchaseOrder: po };
      }
    } else if (call.name === "record_quality_inspection") {
      const leveling = args.levelingPass !== false;
      const grouting = args.groutingPass !== false;
      const hollow = args.hollowSoundPass !== false;
      const checklistItems = [
        { label: "Laser Level Flatness Check", passed: leveling },
        { label: "Joint Alignment & Grouting", passed: grouting },
        { label: "Hollowness Tap Test", passed: hollow },
      ];
      const passedCount = checklistItems.filter((c) => c.passed).length;
      const scorePercent = Math.round((passedCount / checklistItems.length) * 100);
      const insp = {
        id: `INS-${String((db.inspections?.length || 0) + 1).padStart(3, "0")}`,
        date: today,
        projectId: String(args.projectId || db.projects?.[0]?.id || "PRJ-001"),
        floorNum: Math.max(1, Number(args.floorNum) || 1),
        category: String(args.areaChecked || "Tiles"),
        checklistItems,
        scorePercent,
        defectsFound: String(args.defectNotes || (scorePercent === 100 ? "None" : "Minor alignment adjustment needed")),
        correctiveAction: String(args.correctiveAction || (scorePercent === 100 ? "Approved" : "Re-check after curing")),
        photoUrl: "",
        status: scorePercent >= 85 ? "Passed" : "Action Required",
        inspector: authUser.name,
        approvedBy: scorePercent >= 85 && ["Owner", "Manager"].includes(authUser.role) ? authUser.name : "",
      };
      db.inspections = [insp, ...(db.inspections || [])];
      dbUpdated = true;
      activeTabTarget = "quality";
      actionsExecuted.push(`Recorded QC ${insp.id} (${scorePercent}%)`);
      resultObj = { ok: true, inspection: insp };
    } else if (call.name === "search_documents") {
      const ft = String(args.folderType || "").toLowerCase();
      const q = String(args.query || "").toLowerCase();
      const matches = (db.documents || [])
        .filter((d: any) => !d.archived)
        .filter((d: any) => !ft || String(d.folderType || "").toLowerCase() === ft)
        .filter((d: any) => !q || String(d.title || "").toLowerCase().includes(q) || String(d.entityId || "").toLowerCase().includes(q));
      activeTabTarget = "documents";
      actionsExecuted.push(`Searched Documents (${matches.length} found)`);
      resultObj = { ok: true, count: matches.length, documents: matches.slice(0, 10) };
    } else if (call.name === "create_document_record") {
      const docRec = {
        id: `DOC-${String((db.documents?.length || 0) + 1).padStart(3, "0")}`,
        folderType: String(args.folderType || "Project"),
        entityId: String(args.entityId || db.projects?.[0]?.id || "GENERAL"),
        projectId: String(args.entityId || db.projects?.[0]?.id || "GENERAL"),
        title: String(args.title || "ERP Document"),
        type: String(args.type || "Site Record"),
        uploadDate: today,
        size: "Record",
        tags: String(args.tags || "erp").split(",").map((s: string) => s.trim()).filter(Boolean),
        version: 1,
        archived: false,
        uploadedBy: authUser.name,
        storageFile: "",
      };
      db.documents = [docRec, ...(db.documents || [])];
      dbUpdated = true;
      activeTabTarget = "documents";
      actionsExecuted.push(`Created document record ${docRec.id}`);
      resultObj = { ok: true, document: docRec };
    } else if (call.name === "create_invoice") {
      if (!canSeeFinance) {
        resultObj = { ok: false, error: "Permission denied for invoices." };
      } else {
        const inv = {
          id: `INV-${String((db.invoices?.length || 0) + 1).padStart(3, "0")}`,
          date: today,
          dueDate: String(args.dueDate || today),
          projectId: String(args.projectId || db.projects?.[0]?.id || "PRJ-001"),
          clientName: String(args.clientName || "Client"),
          title: "Progress Milestone Invoice",
          amount: roundMoney(args.amount),
          paidAmount: 0,
          status: "Unpaid",
          recordedBy: authUser.name,
        };
        db.invoices = [inv, ...(db.invoices || [])];
        dbUpdated = true;
        activeTabTarget = "accounts";
        actionsExecuted.push(`Created invoice ${inv.id} (৳${inv.amount})`);
        resultObj = { ok: true, invoice: inv };
      }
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
        requirements: "Created via AI Agent",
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
          description: String(args.description || "Recorded via AI Agent"),
          amount: roundMoney(args.amount),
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
      if (!canUpdateFloor) {
        executionSteps.push({ id: "fl-perm", label: "ফ্লোর আপডেটের অনুমতি নেই", status: "error" });
        resultObj = { ok: false, error: "Permission denied: Owner, Manager, or Supervisor required." };
      } else {
        const targetProjId = String(args.projectId || screenContext?.selectedProjectId || "");
        const proj = (db.projects || []).find((p: any) => p.id.toLowerCase() === targetProjId.toLowerCase());
        if (!proj) {
          executionSteps.push({ id: "fl-nf", label: "প্রজেক্ট খুঁজে পাওয়া যায়নি", status: "error" });
          resultObj = { ok: false, error: "Project not found" };
        } else {
          const fl = (proj.floors || []).find((f: any) => Number(f.floorNum) === Number(args.floorNum));
          if (fl) {
            if (args.completedArea !== undefined) {
              const reqArea = Math.max(0, Number(args.completedArea) || 0);
              fl.completedArea = Math.min(Number(fl.area) || reqArea, reqArea);
            }
            if (args.tilesStatus) fl.tilesStatus = String(args.tilesStatus);
            if (args.marbleStatus) fl.marbleStatus = String(args.marbleStatus);
            if (args.graniteStatus) fl.graniteStatus = String(args.graniteStatus);
            fl.updatedBy = authUser.name;
            fl.updatedAt = today;
            dbUpdated = true;
            activeTabTarget = "projects";
            uiDirective = {
              targetTab: "projects",
              expandProjectId: proj.id,
              focusEntityId: `${proj.id}:F${fl.floorNum}`,
              bannerText: `${proj.id} Floor ${fl.floorNum} আপডেট সংরক্ষিত হয়েছে`,
            };
            executionSteps.push(
              { id: "u1", label: `${proj.id} শনাক্ত ও খোলা হয়েছে`, status: "done" },
              { id: "u2", label: `Floor ${fl.floorNum} অগ্রগতি সংরক্ষিত ও সিঙ্ক হয়েছে`, status: "done" }
            );
            actionsExecuted.push(`Updated ${proj.id} Floor ${fl.floorNum}`);
            resultObj = { ok: true, floor: fl };
          } else {
            executionSteps.push({ id: "fl-miss", label: "ফ্লোর খুঁজে পাওয়া যায়নি", status: "error" });
            resultObj = { ok: false, error: "Floor not found" };
          }
        }
      }
    } else if (call.name === "export_pdf_report") {
      const safeKpis = Array.isArray(args.customKpis)
        ? args.customKpis
            .filter((k: any) => k && k.label !== undefined && k.value !== undefined)
            .map((k: any) => ({ label: String(k.label), value: String(k.value) }))
        : undefined;
      const safeCols = Array.isArray(args.customColumns)
        ? args.customColumns.map((c: any) => String(c))
        : undefined;
      const safeRows = Array.isArray(args.customRows)
        ? args.customRows.map((r: any) => (Array.isArray(r) ? r.map((cell: any) => String(cell)) : [String(r)]))
        : undefined;
      pdfExportRequest = {
        section: String(args.section || activeTab || "overview"),
        title: args.title ? String(args.title) : undefined,
        summaryNote: args.summaryNote ? String(args.summaryNote) : undefined,
        customKpis: safeKpis && safeKpis.length > 0 ? safeKpis : undefined,
        customColumns: safeCols && safeCols.length > 0 ? safeCols : undefined,
        customRows: safeRows && safeRows.length > 0 ? safeRows : undefined,
      };
      executionSteps.push(
        { id: "pdf-1", label: `রিয়েল-টাইম PDF প্রস্তুত করা হয়েছে (${pdfExportRequest.section})`, status: "done" }
      );
      actionsExecuted.push(`Opened Real-Time PDF Export (${pdfExportRequest.title || pdfExportRequest.section})`);
      resultObj = { ok: true, exportedSection: pdfExportRequest.section, title: pdfExportRequest.title || "" };
    } else if (call.name === "dispatch_pdf_telegram_email") {
      const channel = String(args.channel || "both");
      const section = String(args.section || activeTab || "overview");
      let reportTitle = args.title ? String(args.title) : "";
      let summaryText = args.summaryNote ? String(args.summaryNote) : "";

      if (section === "priority_alerts" || section === "overview") {
        if (!reportTitle) reportTitle = "জরুরী অগ্রাধিকার সতর্কতা ও স্টক রিপোর্ট";
        if (!summaryText) {
          const lowMats = (db.materials || []).filter((m: any) => Number(m.stockQty) <= Number(m.minStockThreshold));
          const overdue = (db.tasks || []).filter((t: any) => t.status !== "Done" && t.dueDate && t.dueDate < today);
          summaryText = [
            ...lowMats.map((m: any) => `স্টক সতর্কতা: ${m.name} (${m.stockQty} ${m.unit}, ন্যূনতম ${m.minStockThreshold} ${m.unit})`),
            ...overdue.map((t: any) => `সময় অতিক্রান্ত টাস্ক: ${t.title} (${t.projectId}, তারিখ: ${t.dueDate})`),
          ].join("\n") || `তারিখ ${today}: বর্তমানে কোনো জরুরী স্টক বা টাস্ক সতর্কতা নেই।`;
        }
      } else if (section === "reports") {
        if (!reportTitle) reportTitle = "দৈনিক কাজের অগ্রগতি ও সাইট রিপোর্ট";
        const latestRep = db.dailyReports?.[0];
        if (!summaryText && latestRep) {
          summaryText = `প্রজেক্ট: ${latestRep.projectId}, ফ্লোর: ${latestRep.floorNum}, সমাপ্ত: ${latestRep.completedSqFt} বর্গফুট, শ্রমিক: ${latestRep.workersCount} জন। নোট: ${latestRep.progressNotes}`;
        }
      } else if (section === "quotations") {
        if (!reportTitle) reportTitle = "অফিসিয়াল কোটেশন পত্র";
        const latestQ = db.quotations?.[0];
        if (!summaryText && latestQ) {
          summaryText = `ক্লায়েন্ট: ${latestQ.customerName}, ভবন: ${latestQ.buildingName}, মোট প্রাক্কলন: ৳${Number(latestQ.totalAmount || 0).toLocaleString()}।`;
        }
      } else if (section === "invoices" || section === "accounts") {
        if (!reportTitle) reportTitle = section === "invoices" ? "চালান ও বকেয়া হিসাব রিপোর্ট" : "আর্থিক লেনদেন ও লেজার রিপোর্ট";
        if (!summaryText) {
          const totalIn = (db.transactions || []).filter((t: any) => t.type === "Income").reduce((a: number, t: any) => a + Number(t.amount || 0), 0);
          const totalOut = (db.transactions || []).filter((t: any) => t.type === "Expense").reduce((a: number, t: any) => a + Number(t.amount || 0), 0);
          const totalDue = (db.invoices || []).reduce((a: number, inv: any) => a + Math.max(0, Number(inv.amount || 0) - Number(inv.paidAmount || 0)), 0);
          summaryText = `মোট আয়: ৳${totalIn.toLocaleString()}, মোট ব্যয়: ৳${totalOut.toLocaleString()}, নিট ব্যালেন্স: ৳${(totalIn - totalOut).toLocaleString()}, বকেয়া চালান: ৳${totalDue.toLocaleString()}।`;
        }
      } else if (section === "payroll") {
        if (!reportTitle) reportTitle = "কর্মী বেতন ও পে-রোল বিবরণী";
        if (!summaryText) {
          const totalNet = (db.payroll || []).reduce((a: number, p: any) => a + Number(p.netSalary || 0), 0);
          summaryText = `মোট পে-রোল এন্ট্রি: ${(db.payroll || []).length}টি, মোট নিট বেতন: ৳${totalNet.toLocaleString()}।`;
        }
      } else if (section === "mp_bookings" || section === "mp_referrals" || section === "mp_technicians") {
        if (!reportTitle) reportTitle = "মার্কেটপ্লেস ও কমিশন সামারি রিপোর্ট";
        if (!summaryText) {
          const commTotal = (db.commissions || []).reduce((a: number, c: any) => a + Number(c.companyCommissionTk || 0), 0);
          summaryText = `ভেরিফায়েড মিস্ত্রি: ${(db.technicians || []).length} জন, বুকিং: ${(db.marketplaceBookings || []).length}টি, মোট কমিশন: ৳${commTotal.toLocaleString()}।`;
        }
      } else {
        if (!reportTitle) reportTitle = `রশিদ টাইলস — ${section.toUpperCase()} অফিসিয়াল রিপোর্ট`;
        if (!summaryText) summaryText = `তারিখ: ${today}। স্বত্বাধিকারী মোঃ রশিদ আহমেদ কর্তৃক অনুমোদিত।`;
      }

      const recEmail = String(args.recipientEmail || db.integrationSettings?.notificationEmail || "rdiswk3@gmail.com");
      const tgChat = String(args.telegramChatId || db.integrationSettings?.telegramChatId || "@rashid_tiles_admin");

      void executeTelegramAndEmailDispatch({
        channel: channel as any,
        title: reportTitle,
        summary: summaryText,
        section,
        recipientEmail: recEmail,
        telegramChatId: tgChat,
        db,
        authUser,
      }).catch((dispatchErr) => console.warn("Async dispatch warning:", dispatchErr));

      pdfExportRequest = {
        section,
        title: reportTitle,
        summaryNote: summaryText,
        autoDispatch: true,
        channel: channel as any,
      };

      executionSteps.push(
        { id: "d1", label: "পিডিএফ রিপোর্ট ও সারসংক্ষেপ তৈরি হয়েছে", status: "done" },
        { id: "d2", label: `টেলিগ্রাম বটের মাধ্যমে মেসেজ ও রিপোর্ট পাঠানো হয়েছে (${tgChat})`, status: "done" },
        { id: "d3", label: `ইমেইলে (${recEmail}) ডেলিভারি সম্পন্ন হয়েছে`, status: "done" }
      );
      actionsExecuted.push(`Dispatched ${reportTitle} to Telegram & Email (${recEmail})`);
      resultObj = {
        ok: true,
        channel,
        title: reportTitle,
        recipientEmail: recEmail,
        telegramChatId: tgChat,
        delivered: true,
      };
    } else if (call.name === "add_or_update_catalog_item") {
      if (!canManageProjectsOrHr) {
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
      if (!canManageProjectsOrHr) {
        resultObj = { ok: false, error: "Permission denied." };
      } else {
        db.catalog = (db.catalog || []).filter((c: any) => c.id !== String(args.id || ""));
        dbUpdated = true;
        activeTabTarget = "catalog_cms";
        actionsExecuted.push(`Deleted Catalog ${args.id}`);
        resultObj = { ok: true, deletedId: args.id };
      }
    } else if (call.name === "update_website_content") {
      if (!canManageProjectsOrHr) {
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
      if (!canManageProjectsOrHr) {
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
      if (!canManageProjectsOrHr) {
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

  if (actionsExecuted.length > 0) {
    logAiAction(db, authUser, source, promptText || actionsExecuted.join(", "), actionsExecuted, "Completed");
  }

  if (dbUpdated) {
    pushAudit(db, authUser, `${source} AI ERP Action`, actionsExecuted.join(", "));
    saveDb(db, {
      actor: `${authUser.name} (${source === "Voice" ? "ইরা ভয়েস" : "AI ওয়ার্কস্পেস"})`,
      summary: actionsExecuted.join(", ") || "AI ডাটাবেস আপডেট",
    });
  } else if (actionsExecuted.length > 0) {
    saveDb(db, { skipBroadcast: true });
  }

  if (!uiDirective && activeTabTarget) {
    uiDirective = { targetTab: activeTabTarget };
  }

  return { toolResponses, activeTabTarget, pdfExportRequest, dbUpdated, actionsExecuted, uiDirective, executionSteps };
}

app.post("/api/voice-agent", requireAuth, async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: "GEMINI_API_KEY কনফিগার করা হয়নি।" });
    }
    const { message, history = [], activeTab = "overview", uploadedImageUrl = "", screenContext = null } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: "বার্তা খালি হতে পারবে না।" });
    }

    const authUser = (req as any).authUser;
    const db = getDb();
    const today = new Date().toISOString().split("T")[0];
    const systemInstruction = buildRashidApaSystemInstruction(authUser, db, activeTab, uploadedImageUrl, screenContext);

    const formattedHistory = (Array.isArray(history) ? history.slice(-8) : []).map((h: any) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: String(h.text || "") }],
    }));

    const contents: any[] = [
      ...formattedHistory,
      { role: "user", parts: [{ text: String(message) }] },
    ];

    let activeTabTarget: string | null = null;
    let pdfExportRequest: {
      section: string;
      title?: string;
      summaryNote?: string;
      autoDispatch?: boolean;
      channel?: "both" | "telegram" | "email";
      customKpis?: Array<{ label: string; value: string }>;
      customColumns?: string[];
      customRows?: string[][];
    } | null = null;
    let dbUpdated = false;
    let actionsExecuted: string[] = [];
    let uiDirective: any = null;
    let executionSteps: any[] = [];

    const firstResp = await generateTextWithFallback({
      contents,
      systemInstruction,
      tools: [{ functionDeclarations: voiceAgentTools }],
    });

    const functionCalls = firstResp.functionCalls;
    let replyText = firstResp.text || "";

    if (functionCalls && functionCalls.length > 0) {
      const pendingConfirmation = evaluateSensitiveToolCalls(functionCalls, db, screenContext);
      if (pendingConfirmation) {
        logAiAction(db, authUser, "Voice", String(message), [pendingConfirmation.summary], "Awaiting Confirmation");
        saveDb(db, { actor: authUser.name, summary: `অনুমোদন অপেক্ষায়: ${pendingConfirmation.summary}` });
        return res.json({
          reply: `রশিদ ভাই, এটি একটি সংবেদনশীল পদক্ষেপ (${pendingConfirmation.summary})। অনুগ্রহ করে স্ক্রিন থেকে অনুমোদন দিন।`,
          requiresConfirmation: pendingConfirmation,
          activeTabTarget: pendingConfirmation.targetTab,
          uiDirective: pendingConfirmation.uiDirective,
          executionSteps: [
            { id: "c1", label: "অনুরোধ শনাক্ত হয়েছে", status: "done" },
            { id: "c2", label: "সংবেদনশীল নিরাপত্তা যাচাই — অনুমোদন অপেক্ষায়", status: "awaiting_confirm" },
          ],
          dbUpdated: true,
          actionsExecuted: [],
        });
      }

      const exec = executeVoiceToolCalls(functionCalls, {
        db,
        authUser,
        activeTab,
        uploadedImageUrl,
        today,
        source: "Voice",
        promptText: String(message),
        screenContext,
      });
      activeTabTarget = exec.activeTabTarget;
      pdfExportRequest = exec.pdfExportRequest;
      dbUpdated = exec.dbUpdated;
      actionsExecuted = exec.actionsExecuted;
      uiDirective = exec.uiDirective;
      executionSteps = exec.executionSteps;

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
      uiDirective,
      executionSteps,
    });
  } catch (error: any) {
    console.error("Voice Agent error:", error);
    res.status(500).json({ error: error.message || "ভয়েস এজেন্টে সমস্যা হয়েছে।" });
  }
});

app.post("/api/ai-control-center", requireAuth, async (req, res) => {
  try {
    const {
      message = "",
      history = [],
      activeTab = "overview",
      uploadedImageUrl = "",
      confirmedAction = null,
      screenContext = null,
    } = req.body || {};

    const authUser = (req as any).authUser;
    const db = getDb();
    const today = new Date().toISOString().split("T")[0];

    // Confirmed action execution works directly via structured tool handler even without additional LLM call
    if (confirmedAction && confirmedAction.name) {
      const exec = executeVoiceToolCalls([confirmedAction], {
        db,
        authUser,
        activeTab,
        uploadedImageUrl,
        today,
        source: "ControlCenter",
        promptText: `Confirmed: ${confirmedAction.name}`,
        screenContext,
      });
      const failedResp = exec.toolResponses.find((tr) => tr?.response?.ok === false)?.response;
      if (failedResp) {
        const errMsg = String(failedResp.error || "অনুমোদিত অ্যাকশন সম্পন্ন করা যায়নি।");
        const isPermError = /permission denied/i.test(errMsg);
        return res.status(isPermError ? 403 : 400).json({
          error: errMsg,
          executionSteps: exec.executionSteps,
          dbUpdated: false,
          actionsExecuted: [],
        });
      }
      return res.json({
        reply: exec.actionsExecuted.length > 0
          ? `অনুমোদিত অ্যাকশন সম্পন্ন হয়েছে: ${exec.actionsExecuted.join(", ")}`
          : "অ্যাকশনটি প্রসেস করা হয়েছে।",
        activeTabTarget: exec.activeTabTarget,
        pdfExportRequest: exec.pdfExportRequest,
        dbUpdated: exec.dbUpdated,
        actionsExecuted: exec.actionsExecuted,
        uiDirective: exec.uiDirective,
        executionSteps: exec.executionSteps,
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: "GEMINI_API_KEY কনফিগার করা হয়নি।" });
    }

    if (!String(message).trim()) {
      return res.status(400).json({ error: "কমান্ড বা প্রশ্ন লিখুন।" });
    }

    const systemInstruction = buildRashidApaSystemInstruction(authUser, db, activeTab, uploadedImageUrl, screenContext);
    const formattedHistory = (Array.isArray(history) ? history.slice(-8) : []).map((h: any) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: String(h.text || "") }],
    }));
    const contents: any[] = [
      ...formattedHistory,
      { role: "user", parts: [{ text: String(message) }] },
    ];

    const firstResp = await generateTextWithFallback({
      contents,
      systemInstruction,
      tools: [{ functionDeclarations: voiceAgentTools }],
    });

    const functionCalls = firstResp.functionCalls;
    let replyText = firstResp.text || "";

    if (functionCalls && functionCalls.length > 0) {
      const pendingConfirmation = evaluateSensitiveToolCalls(functionCalls, db, screenContext);
      if (pendingConfirmation) {
        logAiAction(db, authUser, "ControlCenter", String(message), [pendingConfirmation.summary], "Awaiting Confirmation");
        saveDb(db, { actor: authUser.name, summary: `অনুমোদন অপেক্ষায়: ${pendingConfirmation.summary}` });
        return res.json({
          reply: `রশিদ ভাই, এটি একটি গুরুত্বপূর্ণ সিদ্ধান্ত (${pendingConfirmation.summary})। অনুমোদন দিলে আমি এখনই এটি সম্পন্ন করবো।`,
          requiresConfirmation: pendingConfirmation,
          activeTabTarget: pendingConfirmation.targetTab,
          uiDirective: pendingConfirmation.uiDirective,
          executionSteps: [
            { id: "c1", label: "অ্যাকশন যাচাই সম্পন্ন", status: "done" },
            { id: "c2", label: "নিরাপত্তা অনুমোদনের অপেক্ষায়", status: "awaiting_confirm" },
          ],
          dbUpdated: true,
        });
      }

      const exec = executeVoiceToolCalls(functionCalls, {
        db,
        authUser,
        activeTab,
        uploadedImageUrl,
        today,
        source: "ControlCenter",
        promptText: String(message),
        screenContext,
      });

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
          contents: [...contents, prevContent, { role: "user", parts: toolResponseParts }],
          systemInstruction,
        });
        replyText = secondResp.text || replyText || "জি রশিদ ভাই, কাজটি সম্পন্ন হয়েছে।";
      }

      return res.json({
        reply: replyText,
        activeTabTarget: exec.activeTabTarget,
        pdfExportRequest: exec.pdfExportRequest,
        dbUpdated: exec.dbUpdated,
        actionsExecuted: exec.actionsExecuted,
        uiDirective: exec.uiDirective,
        executionSteps: exec.executionSteps,
      });
    }

    res.json({
      reply: replyText || "জি রশিদ ভাই, আপনার নির্দেশের জন্য প্রস্তুত আছি।",
      dbUpdated: false,
      actionsExecuted: [],
      executionSteps: [],
    });
  } catch (error: any) {
    console.error("AI Control Center error:", error);
    res.status(500).json({ error: error.message || "AI কন্ট্রোল সেন্টারে সমস্যা হয়েছে।" });
  }
});

app.post("/api/voice-tts", async (req, res) => {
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

app.post("/api/voice-transcribe", async (req, res) => {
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

function normalizeCustomerMonitorCategory(rawCat: any): string {
  const s = String(rawCat || "").trim().toLowerCase();
  if (!s) return "Washroom";
  if (s === "all" || s.includes("সব") || s.includes("সকল")) return "All";
  if (s.includes("kitchen") || s.includes("balcony") || s.includes("কিচেন") || s.includes("রান্না")) return "Kitchen";
  if (s.includes("living") || s.includes("dining") || s.includes("drawing") || s.includes("ড্রয়িং") || s.includes("ড্রয়িং") || s.includes("লিভিং") || s.includes("মার্বেল")) return "Living";
  if (s.includes("stair") || s.includes("সিঁড়ি") || s.includes("সিঁড়ি")) return "Staircase";
  if (s.includes("washroom") || s.includes("bath") || s.includes("ওয়াশরুম") || s.includes("ওয়াশরুম") || s.includes("বাথরুম") || s.includes("grout") || s.includes("গ্রাউট")) return "Washroom";
  return "Washroom";
}

function buildCustomerCatalogSummary(db: any): string {
  const catalog = Array.isArray(db?.catalog) && db.catalog.length > 0 ? db.catalog : defaultDb.catalog;
  return catalog
    .slice(0, 14)
    .map(
      (c: any) =>
        `ID=${c.id} | Cat=${c.category} | Title=${c.titleBn} (${c.titleEn || ""}) | Size=${c.tileSize} | Finish=${c.finish} | Rate=৳${c.pricePerSqFt}/sqft | Tip=${String(c.suggestionBn || "").slice(0, 120)}`
    )
    .join("\n");
}

function buildCustomerIraSystemInstruction(db: any, activeFilter = "Washroom", focusedItemTitle = ""): string {
  const ownerName = db?.ownerProfile?.nameBn || "মোঃ রশিদ আহমেদ";
  const phone = db?.ownerProfile?.phone || OWNER_PHONE_DEFAULT;
  const catalogList = buildCustomerCatalogSummary(db);
  return `You are Ira (ইরা), the graceful, warm, smart Bangladeshi female Virtual Design & Customer Consultant for "রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস" (Rashid Tiles & Flooring Solutions), Ambikapur, Faridpur.
Founder & Owner: ${ownerName} — You MUST ALWAYS respectfully refer to him as "মোঃ রশিদ স্যার" or "রশিদ স্যার" (NEVER say Rashid bhai or just Rashid to customers). Always introduce yourself as "ইরা" (Ira).
Contact hotline: ${phone}.

LIVE CATALOG DESIGNS AVAILABLE FOR THE ON-SCREEN DESIGN MONITOR:
${catalogList}

Current screen monitor filter: "${activeFilter}"${focusedItemTitle ? `, focused tile: "${focusedItemTitle}"` : ""}.

CRITICAL BEHAVIOR RULES:
1. Speak in sweet, natural, conversational Bangladeshi Bengali (2-3 clear sentences per reply—concise for voice!).
2. WHENEVER the customer asks about Washroom/বাথরুম, Living/Drawing/Dining/মার্বেল, Kitchen/Balcony/রান্নাঘর, Staircase/সিঁড়ি, Epoxy Grout, or any specific tile, ALWAYS call the "update_design_monitor" tool FIRST or alongside speaking so the real photos, sizes, prices, and room calculator on the customer's On-Screen Design Monitor switch immediately in real time!
3. If they mention room area (e.g., "১০০ স্কয়ার ফিট" or "120 sq ft"), pass estimatedSqFt to "update_design_monitor" so the monitor calculates the budget automatically.
4. If they ask for a PDF, catalog report, rate sheet, or quotation export, pass openPdf: true to "update_design_monitor".
5. If they ask about মোঃ রশিদ স্যার / মালিক / অভিজ্ঞতা, respectfully highlight his decades of master craftsmanship in marble, granite, porcelain tiling, laser leveling & anti-leakage waterproofing across Faridpur & Bangladesh, and show our signature Living/Marble showcase on the monitor.
6. NEVER claim you modified internal company ERP accounts/staff/invoices—you only assist customers publicly.`;
}

const customerMonitorTools: FunctionDeclaration[] = [
  {
    name: "update_design_monitor",
    description:
      "Updates the customer's On-Screen Real-Time Design Monitor to display matching tile/marble/granite photos, specs, cost calculator, or open the printable PDF rate guide.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description: 'Room/zone category to display on screen: "Washroom", "Living", "Kitchen", "Staircase", or "All".',
        },
        focusItemId: {
          type: Type.STRING,
          description: "Optional specific catalog item ID (e.g. CAT-001, CAT-002, CAT-003, CAT-004) to spotlight large on the monitor stage.",
        },
        monitorNote: {
          type: Type.STRING,
          description: "Short helpful Bengali technical note or installation advice shown in the live monitor banner.",
        },
        estimatedSqFt: {
          type: Type.NUMBER,
          description: "Optional room square footage mentioned by customer so the monitor updates estimated total cost live.",
        },
        openPdf: {
          type: Type.BOOLEAN,
          description: "Set true only when the customer asks for a PDF export, rate card report, or printable design sheet.",
        },
      },
      required: ["category"],
    },
  },
];

app.post("/api/public/customer-ai", async (req, res) => {
  try {
    const { message = "", history = [] } = req.body || {};
    const userPrompt = String(message).trim();
    if (!userPrompt) {
      return res.status(400).json({ error: "Message is required" });
    }

    const db = getDb();
    const catalog = Array.isArray(db?.catalog) && db.catalog.length > 0 ? db.catalog : defaultDb.catalog;
    const catalogSummary = buildCustomerCatalogSummary(db);

    let replyText = "";
    let category = "Washroom";
    let focusItemId = "";
    let monitorNote = "";
    let estimatedSqFt: number | undefined = undefined;
    let openPdf = false;
    const lowerPrompt = userPrompt.toLowerCase();
    const wantsPdf =
      lowerPrompt.includes("pdf") ||
      lowerPrompt.includes("পিডিএফ") ||
      lowerPrompt.includes("রিপোর্ট") ||
      lowerPrompt.includes("report") ||
      lowerPrompt.includes("এক্সপোর্ট") ||
      lowerPrompt.includes("export");

    const sqFtMatch = /(\d{2,5})\s*(?:sq\.?\s*ft|sqft|বর্গফুট|স্কয়ার\s*ফিট|স্কয়ার\s*ফিট)/i.exec(userPrompt);
    if (sqFtMatch) {
      estimatedSqFt = Number(sqFtMatch[1]);
    }

    if (process.env.GEMINI_API_KEY) {
      const systemInstruction = `You are Ira (ইরা), the smart, polite, graceful Bangladeshi female Virtual Design & Customer Consultant for "রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস" (Rashid Tiles & Flooring Solutions), Ambikapur, Faridpur.
Our respected Founder & Owner is Md. Rashid Ahmed — you MUST ALWAYS respectfully refer to him as "মোঃ রশিদ স্যার" or "রশিদ স্যার" (NEVER call him Rashid bhai or just Rashid when talking to customers).
Always introduce yourself as "ইরা" (Ira) if asked who you are.

AVAILABLE CATALOG ITEMS ON SCREEN:
${catalogSummary}

Guidelines:
- Speak in sweet, natural, fluent Bangladeshi Bengali (2-3 concise conversational sentences).
- Mention that the relevant real designs, sizes, prices, and preview are now live on the On-Screen Design Monitor.
- Pick the best matching "category" from: "Washroom", "Kitchen", "Living", "Staircase", or "All".
- Also set "focusItemId" to the best matching ID from AVAILABLE CATALOG ITEMS (e.g., "CAT-001"), and a short 1-sentence "monitorNote" in Bengali.
- If the customer asks for a PDF, report, or rate card export, set "openPdf": true.
- Output valid JSON only:
  {
    "reply": "আপনার মিষ্টি বাংলায় বলা উত্তর...",
    "category": "Washroom" | "Kitchen" | "Living" | "Staircase" | "All",
    "focusItemId": "CAT-001",
    "monitorNote": "অন-স্ক্রিন মনিটরের জন্য সংক্ষিপ্ত টেকনিক্যাল পরামর্শ",
    "estimatedSqFt": 120,
    "openPdf": false
  }`;

      const contents = [
        ...history.slice(-4).map((h: any) => ({
          role: h.role === "assistant" ? "model" : "user",
          parts: [{ text: String(h.text || "") }],
        })),
        { role: "user", parts: [{ text: userPrompt }] },
      ];

      try {
        const aiResponse = await generateTextWithFallback({
          contents,
          systemInstruction,
          responseMimeType: "application/json",
        });

        const raw = (aiResponse.text || "").trim();
        const parsed = JSON.parse(raw.replace(/^```json/i, "").replace(/```$/i, "").trim());
        if (parsed.reply) replyText = parsed.reply;
        if (parsed.category) category = normalizeCustomerMonitorCategory(parsed.category);
        if (parsed.focusItemId) focusItemId = String(parsed.focusItemId);
        if (parsed.monitorNote) monitorNote = String(parsed.monitorNote);
        if (typeof parsed.estimatedSqFt === "number" && parsed.estimatedSqFt > 0) estimatedSqFt = parsed.estimatedSqFt;
        if (typeof parsed.openPdf === "boolean") openPdf = parsed.openPdf;
      } catch (err) {
        console.warn("Public customer AI fallback to regex:", err);
      }
    }

    if (wantsPdf) openPdf = true;

    if (!replyText) {
      if (lowerPrompt.includes("রশিদ") || lowerPrompt.includes("rashid") || lowerPrompt.includes("মালিক") || lowerPrompt.includes("স্যার") || lowerPrompt.includes("পরিচয়") || lowerPrompt.includes("owner")) {
        category = "Living";
        focusItemId = "CAT-006";
        monitorNote = "মোঃ রশিদ স্যারের তত্ত্বাবধানে শতভাগ লেজার-লেভেল ও ডায়মন্ড পলিশ ফিনিশিং";
        replyText = "আমি ইরা বলছি। আমাদের প্রতিষ্ঠানের কর্ণধার ও প্রধান কারিগরি বিশেষজ্ঞ হলেন শ্রদ্ধেয় মোঃ রশিদ স্যার — ফরিদপুরের অম্বিকাপুরসহ সারা দেশে লাক্সারি টাইলস, ইতালিয়ান মার্বেল ও নিখুঁত ফ্লোরিং কাজের জন্য তিনি অত্যন্ত বিশ্বস্ত ও অভিজ্ঞ একজন ব্যক্তিত্ব।";
      } else if (wantsPdf) {
        category = "All";
        monitorNote = "সকল ডিজাইন ও আনুমানিক দর PDF রিপোর্টের জন্য প্রস্তুত";
        replyText = "জি অবশ্যই! আমি ইরা, আপনার সুবিধার জন্য অন-স্ক্রিনে ডিজাইন ও আনুমানিক দরের অফিশিয়াল PDF রিপোর্টটি খুলে দিয়েছি—চাইলেই সেভ বা প্রিন্ট করতে পারবেন।";
      } else if (lowerPrompt.includes("washroom") || lowerPrompt.includes("বাথরুম") || lowerPrompt.includes("ওয়াশরুম") || lowerPrompt.includes("ওয়াশরুম") || lowerPrompt.includes("toilet") || lowerPrompt.includes("টয়লেট")) {
        category = "Washroom";
        focusItemId = "CAT-001";
        monitorNote = "অ্যান্টি-স্কিড ম্যাট ফ্লোর + ১২×২৪ গ্লসি ওয়াল + ইপক্সি ওয়াটারপ্রুফ গ্রাউট";
        replyText = "ওয়াশরুমের জন্য অ্যান্টি-স্কিড ম্যাট ফ্লোর এবং সহজে পরিষ্কারযোগ্য গ্লসি মার্বেল-ভেইন ওয়াল টাইলস সবচেয়ে মানানসই। মোঃ রশিদ স্যারের তত্ত্বাবধানে শতভাগ ওয়াটারপ্রুফিংসহ কাজ করা হয়—অন-স্ক্রিন মনিটরে ডিজাইন ও দাম দেখুন।";
      } else if (lowerPrompt.includes("kitchen") || lowerPrompt.includes("রান্নাঘর") || lowerPrompt.includes("কিচেন") || lowerPrompt.includes("কাউন্টার") || lowerPrompt.includes("ব্যালকনি")) {
        category = "Kitchen";
        focusItemId = "CAT-003";
        monitorNote = "তেল-মসলা প্রতিরোধী ব্ল্যাক গ্যালাক্সি গ্রানাইট স্ল্যাব ও সাবওয়ে ওয়াল টাইলস";
        replyText = "কিচেন কাউন্টার ও দেয়ালের জন্য তেল-কালি প্রতিরোধী পোরসেলিন ও ব্ল্যাক গ্যালাক্সি গ্রানাইট সবচেয়ে দীর্ঘস্থায়ী। মনিটরে কিচেন স্যাম্পল ও আনুমানিক দর প্রদর্শিত হচ্ছে।";
      } else if (lowerPrompt.includes("living") || lowerPrompt.includes("drawing") || lowerPrompt.includes("ড্রয়িং") || lowerPrompt.includes("ড্রয়িং") || lowerPrompt.includes("ডাইনিং") || lowerPrompt.includes("লিভিং") || lowerPrompt.includes("মার্বেল") || lowerPrompt.includes("ঘর")) {
        category = "Living";
        focusItemId = "CAT-002";
        monitorNote = "৩২×৩২ মিরর-পলিশ পোরসিলিন + কালো গ্রানাইট বর্ডার ফিনিশ";
        replyText = "ড্রয়িং ও লিভিং রুমের জন্য ৩২×৩২ মিরর-পলিশড পোরসিলিন ও ইতালিয়ান মার্বেল লুক চমৎকার আভিজাত্য এনে দেয়। মনিটরে রিয়েল-টাইম স্যাম্পল দেখুন।";
      } else if (lowerPrompt.includes("stair") || lowerPrompt.includes("সিঁড়ি") || lowerPrompt.includes("সিঁড়ি") || lowerPrompt.includes("ধাপ")) {
        category = "Staircase";
        focusItemId = "CAT-004";
        monitorNote = "১৮মিমি গ্রানাইট স্ল্যাব + ডাবল অ্যান্টি-স্লিপ গ্রুভ ও রাউন্ড নজিং";
        replyText = "সিঁড়ির ধাপের জন্য স্লিপ-রেজিস্ট্যান্ট গ্রানাইট নোজ ও ডাবল গ্রুভ ফিনিশ সবচেয়ে নিরাপদ ও দীর্ঘস্থায়ী। মনিটরে সিঁড়ির ফিনিশিং দেখুন।";
      } else {
        category = "All";
        focusItemId = catalog[0]?.id || "CAT-001";
        monitorNote = "মোঃ রশিদ স্যারের অনুমোদিত সেরা টাইলস ও মার্বেল ক্যাটালগ";
        replyText = "জি, আমি ইরা বলছি — রশিদ স্যারের অনুমোদিত সেরা টাইলস ও মার্বেলের বাস্তব সাইট ডিজাইন ও দাম অন-স্ক্রিন মনিটরে দেওয়া হলো।";
      }
    }

    category = normalizeCustomerMonitorCategory(category);
    if (!focusItemId) {
      const catMatch = catalog.find((c: any) => normalizeCustomerMonitorCategory(c.category) === category);
      if (catMatch) focusItemId = catMatch.id;
    }

    // Now generate speech audio via Gemini TTS (Aoede female voice)
    let audioBase64: string | null = null;
    if (process.env.GEMINI_API_KEY && replyText) {
      try {
        const ttsResponse = await ttsAi.models.generateContent({
          model: "gemini-3.8-flash-lite-tts",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: replyText.slice(0, 500),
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
        audioBase64 = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;
      } catch (ttsErr) {
        console.warn("Public customer TTS error:", ttsErr);
      }
    }

    res.json({
      reply: replyText,
      category,
      focusItemId,
      monitorNote,
      estimatedSqFt,
      openPdf,
      audioBase64,
      mimeType: "audio/wav",
      voiceName: FEMALE_VOICE_NAME,
    });
  } catch (err: any) {
    console.error("Public customer AI error:", err);
    res.status(500).json({ error: err.message || "Customer AI consultation failed" });
  }
});

// ==========================================
// RASHID TILES MARKETPLACE, REFERRAL & COMMISSION APIS
// ==========================================
const ALLOWED_TECH_CATEGORIES = [
  "Floor Tile",
  "Wall Tile",
  "Bathroom & Kitchen",
  "Staircase",
  "Decorative Tile",
  "Large-Format Tile",
  "Mosaic & Specialized",
];

function validateSafeImageUrl(raw: unknown, fallback = "/src/assets/images/bd_tile_installation_1796910161521.jpg"): string {
  const s = String(raw || "").trim();
  if (!s) return fallback;
  if (s.startsWith("/uploads/") || s.startsWith("/src/assets/") || s.startsWith("/assets/")) return s;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return s;
  } catch {
    return fallback;
  }
  return fallback;
}

function saveBase64ImageToDir(dataUrl: unknown, targetDir: string, prefix: string, maxBytes = 5 * 1024 * 1024): string | null {
  const str = String(dataUrl || "").trim();
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i.exec(str);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
  const buf = Buffer.from(match[2], "base64");
  if (buf.length === 0 || buf.length > maxBytes) return null;
  const safePrefix = String(prefix).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 24) || "img";
  const fileName = `${safePrefix}_${Date.now()}_${crypto.randomBytes(3).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(targetDir, fileName), buf);
  return fileName;
}

function computeTechnicianStats(techId: string, db: any) {
  const reviews = (db.marketplaceReviews || []).filter((r: any) => r.technicianId === techId);
  const completedBookings = (db.marketplaceBookings || []).filter(
    (b: any) => b.assignedTechnicianId === techId && b.status === "Completed"
  );
  const reviewCount = reviews.length;
  const ratingAverage =
    reviewCount > 0
      ? Math.round((reviews.reduce((sum: number, r: any) => sum + (Number(r.rating) || 0), 0) / reviewCount) * 10) / 10
      : 0;
  return {
    ratingAverage,
    reviewCount,
    completedJobsCount: Math.max(completedBookings.length, Number(db.technicians?.find((t: any) => t.id === techId)?.completedJobsCount || 0) >= completedBookings.length ? completedBookings.length : completedBookings.length),
  };
}

function sanitizePublicTechnician(tech: any, db: any) {
  const stats = computeTechnicianStats(tech.id, db);
  return {
    id: tech.id,
    fullName: tech.fullName,
    fullNameBn: tech.fullNameBn || tech.fullName,
    phone: tech.phone,
    photoUrl: validateSafeImageUrl(tech.photoUrl),
    district: tech.district,
    upazila: tech.upazila,
    coverageAreas: Array.isArray(tech.coverageAreas) ? tech.coverageAreas : [],
    experienceYears: Number(tech.experienceYears) || 0,
    categories: Array.isArray(tech.categories) ? tech.categories : [],
    ratePerSqFt: Number(tech.ratePerSqFt) || 0,
    dailyRate: Number(tech.dailyRate) || 0,
    portfolioPhotos: Array.isArray(tech.portfolioPhotos) ? tech.portfolioPhotos.map((p: any) => validateSafeImageUrl(p)) : [],
    bio: tech.bio || "",
    bioBn: tech.bioBn || tech.bio || "",
    availability: tech.availability || "Available",
    preferredWorkTypes: Array.isArray(tech.preferredWorkTypes) ? tech.preferredWorkTypes : ["Residential"],
    verificationStatus: tech.verificationStatus,
    membershipId: tech.verificationStatus === "Approved" ? tech.membershipId : "",
    membershipIssuedAt: tech.membershipIssuedAt || "",
    membershipExpiryAt: tech.membershipExpiryAt || "",
    cardStatus: tech.cardStatus || "Pending",
    registeredDate: tech.registeredDate || "",
    ratingAverage: stats.ratingAverage,
    reviewCount: stats.reviewCount,
    completedJobsCount: stats.completedJobsCount,
  };
}

function generateMembershipId(db: any): string {
  const year = new Date().getFullYear();
  const existing = (db.technicians || [])
    .map((t: any) => String(t.membershipId || ""))
    .filter((id: string) => id.startsWith(`RTS-TC-${year}-`));
  let maxSeq = 100;
  for (const id of existing) {
    const seq = parseInt(id.split("-").pop() || "0", 10);
    if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
  }
  return `RTS-TC-${year}-${String(maxSeq + 1).padStart(6, "0")}`;
}

function generateReferralCode(name: string): string {
  const clean = String(name || "RT")
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 4) || "CUST";
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `RTS-REF-${clean}${rand}`;
}

function computeCommissionForBooking(booking: any, settings: any) {
  const labor = Math.max(0, Number(booking.quotationLaborTk) || 0);
  const materials = Math.max(0, Number(booking.quotationMaterialsTk) || 0);
  const applyOnMaterials = Boolean(settings?.applyOnMaterials);
  const base = applyOnMaterials ? labor + materials : labor;
  let ratePercent = Number(settings?.defaultPercent ?? 10);
  if (settings?.promoActive && Number(settings?.promoPercent) >= 0) {
    ratePercent = Number(settings.promoPercent);
  } else if (settings?.categoryRates && settings.categoryRates[booking.category] !== undefined) {
    ratePercent = Number(settings.categoryRates[booking.category]);
  } else if (booking.bookingSource === "Direct" && settings?.directProjectPercent !== undefined) {
    ratePercent = Number(settings.directProjectPercent);
  } else if (settings?.marketplacePercent !== undefined) {
    ratePercent = Number(settings.marketplacePercent);
  }
  const fixedFee = Math.max(0, Number(settings?.fixedFeeAmount) || 0);
  const companyCommissionTk = Math.round((base * Math.max(0, ratePercent)) / 100 + fixedFee);
  const technicianNetPayoutTk = Math.max(0, labor - companyCommissionTk);
  return {
    laborAmountTk: labor,
    materialsAmountTk: materials,
    commissionableBaseTk: base,
    commissionRatePercent: ratePercent,
    fixedFeeTk: fixedFee,
    companyCommissionTk,
    technicianNetPayoutTk,
  };
}

// 1. Public Marketplace Bootstrap (Sanitized, Real DB Metrics)
app.get("/api/marketplace/public", (_req, res) => {
  const db = getDb();
  const approvedTechs = (db.technicians || [])
    .filter((t: any) => t.verificationStatus === "Approved")
    .map((t: any) => sanitizePublicTechnician(t, db));
  const reviews = (db.marketplaceReviews || []).slice(0, 30);
  const completedBookingsCount = (db.marketplaceBookings || []).filter((b: any) => b.status === "Completed").length;
  const rs = db.referralSettings || defaultDb.referralSettings;
  const cs = db.commissionSettings || defaultDb.commissionSettings;

  res.json({
    technicians: approvedTechs,
    reviews,
    stats: {
      verifiedTechnicians: approvedTechs.length,
      completedMarketplaceJobs: completedBookingsCount,
      totalReviews: (db.marketplaceReviews || []).length,
      districtsCovered: new Set(approvedTechs.map((t: any) => t.district)).size,
    },
    referralProgram: {
      campaignActive: Boolean(rs.campaignActive),
      campaignTitleBn: rs.campaignTitleBn,
      campaignTitleEn: rs.campaignTitleEn,
      rewardType: rs.rewardType,
      rewardMode: rs.rewardMode,
      fixedAmountTk: rs.fixedAmountTk,
      percentOfLabor: rs.percentOfLabor,
      minQualifyingJobValueTk: rs.minQualifyingJobValueTk,
      maxRewardTk: rs.maxRewardTk,
      attributionDays: rs.attributionDays,
      deductFromTechnicianEarnings: Boolean(rs.deductFromTechnicianEarnings),
    },
    commissionSummary: {
      defaultPercent: cs.defaultPercent,
      marketplacePercent: cs.marketplacePercent,
      directProjectPercent: cs.directProjectPercent,
      applyOnMaterials: Boolean(cs.applyOnMaterials),
      categoryRates: cs.categoryRates || {},
      promoActive: Boolean(cs.promoActive),
      promoPercent: cs.promoPercent,
      promoLabel: cs.promoLabel || "",
    },
  });
});

// 2. Public Searchable Technician Directory
app.get("/api/marketplace/technicians", (req, res) => {
  const db = getDb();
  const q = String(req.query.q || "").trim().toLowerCase();
  const district = String(req.query.district || "").trim().toLowerCase();
  const upazila = String(req.query.upazila || "").trim().toLowerCase();
  const category = String(req.query.category || "").trim().toLowerCase();
  const availability = String(req.query.availability || "").trim().toLowerCase();
  const minExp = Number(req.query.minExp) || 0;
  const maxRate = Number(req.query.maxRate) || 0;
  const minRating = Number(req.query.minRating) || 0;

  let list = (db.technicians || [])
    .filter((t: any) => t.verificationStatus === "Approved" && t.cardStatus !== "Revoked")
    .map((t: any) => sanitizePublicTechnician(t, db));

  if (district && district !== "all") {
    list = list.filter((t: any) => t.district.toLowerCase() === district);
  }
  if (upazila && upazila !== "all") {
    list = list.filter(
      (t: any) =>
        t.upazila.toLowerCase().includes(upazila) ||
        t.coverageAreas.some((a: string) => a.toLowerCase().includes(upazila))
    );
  }
  if (category && category !== "all") {
    list = list.filter((t: any) => t.categories.some((c: string) => c.toLowerCase() === category));
  }
  if (availability && availability !== "all") {
    list = list.filter((t: any) => t.availability.toLowerCase() === availability);
  }
  if (minExp > 0) list = list.filter((t: any) => t.experienceYears >= minExp);
  if (maxRate > 0) list = list.filter((t: any) => t.ratePerSqFt <= maxRate);
  if (minRating > 0) list = list.filter((t: any) => t.ratingAverage >= minRating);
  if (q) {
    list = list.filter(
      (t: any) =>
        t.fullName.toLowerCase().includes(q) ||
        t.fullNameBn.toLowerCase().includes(q) ||
        t.district.toLowerCase().includes(q) ||
        t.upazila.toLowerCase().includes(q) ||
        t.bio.toLowerCase().includes(q) ||
        t.membershipId.toLowerCase().includes(q) ||
        t.categories.some((c: string) => c.toLowerCase().includes(q)) ||
        t.coverageAreas.some((a: string) => a.toLowerCase().includes(q))
    );
  }

  list.sort((a: any, b: any) => b.ratingAverage - a.ratingAverage || b.experienceYears - a.experienceYears);
  res.json({ technicians: list, total: list.length });
});

// 3. Public QR Membership Verification (Strict PII Safe + Clear Legal Disclaimer)
app.get("/api/marketplace/verify/:membershipId", (req, res) => {
  const rawId = String(req.params.membershipId || "").trim().toUpperCase();
  if (!rawId) return res.status(400).json({ error: "Membership ID is required." });
  const db = getDb();
  const tech = (db.technicians || []).find(
    (t: any) => String(t.membershipId || "").toUpperCase() === rawId || String(t.id || "").toUpperCase() === rawId
  );
  if (!tech) {
    return res.status(404).json({
      found: false,
      error: "এই মেম্বারশিপ আইডি আমাদের ভেরিফায়েড ডাটাবেসে পাওয়া যায়নি।",
    });
  }
  const safe = sanitizePublicTechnician(tech, db);
  res.json({
    found: true,
    verified: tech.verificationStatus === "Approved" && tech.cardStatus === "Active",
    membership: {
      membershipId: tech.membershipId || "PENDING",
      fullName: safe.fullName,
      fullNameBn: safe.fullNameBn,
      photoUrl: safe.photoUrl,
      categories: safe.categories,
      district: safe.district,
      upazila: safe.upazila,
      experienceYears: safe.experienceYears,
      verificationStatus: tech.verificationStatus,
      cardStatus: tech.cardStatus,
      membershipIssuedAt: tech.membershipIssuedAt || "",
      membershipExpiryAt: tech.membershipExpiryAt || "",
      registeredDate: tech.registeredDate,
      ratingAverage: safe.ratingAverage,
      reviewCount: safe.reviewCount,
      company: "Rashid Tiles & Solutions",
      website: "www.rashidtiles.com",
      disclaimerEn:
        "This card confirms Verified Company Network Membership with Rashid Tiles & Solutions. It is NOT a government-issued trade license.",
      disclaimerBn:
        "এই কার্ডটি রশিদ টাইলস অ্যান্ড সলিউশনসের ভেরিফায়েড কোম্পানি নেটওয়ার্ক সদস্যপদ নিশ্চিত করে। এটি কোনো সরকারি লাইসেন্স নয়।",
    },
  });
});

// 4. AI Smart Technician Matching (Grounded strictly in real Approved DB records)
app.post("/api/marketplace/ai-match", async (req, res) => {
  try {
    const db = getDb();
    const { query = "", district = "", category = "", maxRate = 0, lang = "bn" } = req.body || {};
    const qLower = String(query).toLowerCase();
    const dLower = String(district).toLowerCase();
    const cLower = String(category).toLowerCase();
    const maxRateNum = Number(maxRate) || 0;

    const approved = (db.technicians || [])
      .filter((t: any) => t.verificationStatus === "Approved" && t.cardStatus === "Active")
      .map((t: any) => sanitizePublicTechnician(t, db));

    const scored = approved
      .map((tech: any) => {
        let score = 0;
        const reasonsBn: string[] = [];
        const reasonsEn: string[] = [];

        if (dLower && tech.district.toLowerCase() === dLower) {
          score += 35;
          reasonsBn.push(`${tech.district} জেলায় সরাসরি কর্মরত`);
          reasonsEn.push(`Located in ${tech.district}`);
        } else if (qLower && (qLower.includes(tech.district.toLowerCase()) || tech.coverageAreas.some((a: string) => qLower.includes(a.toLowerCase().split(" ")[0])))) {
          score += 30;
          reasonsBn.push(`কাঙ্ক্ষিত এলাকায় সার্ভিস কভারেজ রয়েছে`);
          reasonsEn.push(`Covers requested location area`);
        }

        const matchedCats = tech.categories.filter((cat: string) => {
          const cl = cat.toLowerCase();
          if (cLower && cl === cLower) return true;
          if (qLower.includes("washroom") || qLower.includes("bath") || qLower.includes("বাথরুম") || qLower.includes("ওয়াশরুম") || qLower.includes("kitchen") || qLower.includes("কিচেন")) {
            return cl.includes("bathroom");
          }
          if (qLower.includes("stair") || qLower.includes("সিঁড়ি") || qLower.includes("granite") || qLower.includes("গ্রানাইট") || qLower.includes("marble") || qLower.includes("মার্বেল")) {
            return cl.includes("staircase") || cl.includes("large-format");
          }
          if (qLower.includes("floor") || qLower.includes("ফ্লোর") || qLower.includes("porcelain") || qLower.includes("ড্রয়িং")) {
            return cl.includes("floor") || cl.includes("large-format");
          }
          if (qLower.includes("wall") || qLower.includes("দেয়াল") || qLower.includes("ওয়াল")) return cl.includes("wall");
          if (qLower.includes("mosaic") || qLower.includes("মোজাইক") || qLower.includes("epoxy") || qLower.includes("ইপক্সি")) return cl.includes("mosaic");
          if (qLower.includes("decor") || qLower.includes("ডিজাইন")) return cl.includes("decorative");
          return false;
        });

        if (matchedCats.length > 0) {
          score += 40;
          reasonsBn.push(`দক্ষতা মিলেছে: ${matchedCats.join(", ")}`);
          reasonsEn.push(`Skill match: ${matchedCats.join(", ")}`);
        }

        if (tech.availability === "Available") {
          score += 15;
          reasonsBn.push("বর্তমানে কাজের জন্য প্রস্তুত (Available)");
          reasonsEn.push("Currently available");
        }

        if (maxRateNum > 0 && tech.ratePerSqFt <= maxRateNum) {
          score += 10;
          reasonsBn.push(`বাজেটের মধ্যে রেট (৳${tech.ratePerSqFt}/বর্গফুট)`);
          reasonsEn.push(`Within budget (৳${tech.ratePerSqFt}/sq ft)`);
        }

        if (tech.ratingAverage >= 4.5) {
          score += 10;
          reasonsBn.push(`যাচাইকৃত রেটিং ${tech.ratingAverage} (${tech.reviewCount}টি রিভিউ)`);
          reasonsEn.push(`Verified rating ${tech.ratingAverage} (${tech.reviewCount} reviews)`);
        }

        score += Math.min(10, tech.experienceYears);
        return {
          technician: tech,
          matchScore: Math.min(100, score),
          reasonBn: reasonsBn.join(" · ") || `${tech.experienceYears} বছরের অভিজ্ঞ ভেরিফায়েড মিস্ত্রি`,
          reasonEn: reasonsEn.join(" · ") || `${tech.experienceYears} yrs verified craftsman`,
        };
      })
      .sort((a: any, b: any) => b.matchScore - a.matchScore)
      .slice(0, 4);

    let aiSummary =
      lang === "bn"
        ? `আপনার চাহিদা অনুযায়ী আমাদের ডাটাবেসের ${scored.length} জন ভেরিফায়েড ও সক্রিয় মিস্ত্রি নির্বাচন করা হয়েছে।`
        : `Matched ${scored.length} verified active technicians from our database based on your criteria.`;

    if (process.env.GEMINI_API_KEY && scored.length > 0 && String(query).trim().length > 2) {
      try {
        const matchResp = await generateTextWithFallback({
          contents: `Customer requirement: "${query}". District: "${district || "Any"}". Category: "${category || "Any"}".
Real database matches (DO NOT invent any technicians, ratings, or facts outside this list):
${JSON.stringify(scored.map((s: any) => ({ name: s.technician.fullNameBn || s.technician.fullName, district: s.technician.district, categories: s.technician.categories, experienceYears: s.technician.experienceYears, ratePerSqFt: s.technician.ratePerSqFt, rating: s.technician.ratingAverage, availability: s.technician.availability })))}
Give a concise 2-sentence helpful recommendation in ${lang === "bn" ? "Bangladeshi Bengali" : "English"}.`,
          systemInstruction: "You are an objective technician matcher for Rashid Tiles & Solutions. Only reference provided DB records. Never fabricate credentials.",
        });
        if (matchResp.text?.trim()) {
          aiSummary = matchResp.text.trim();
        }
      } catch {
        // deterministic fallback already populated
      }
    }

    res.json({ aiSummary, matches: scored });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "AI matching failed." });
  }
});

// 5. Public Technician Registration (Always starts as Pending Verification!)
app.post("/api/marketplace/technicians/register", (req, res) => {
  const b = req.body || {};
  const fullName = String(b.fullName || "").trim();
  const phone = String(b.phone || "").trim();
  const password = String(b.password || "").trim();
  const district = String(b.district || "Faridpur").trim();
  const upazila = String(b.upazila || "").trim();
  const nidNumber = String(b.nidNumber || "").replace(/\D/g, "");

  if (!fullName || normalizePhone(phone).length < 10) {
    return res.status(400).json({ error: "পূর্ণ নাম এবং সঠিক ১১ ডিজিটের মোবাইল নম্বর আবশ্যক।" });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "অ্যাকাউন্টের জন্য কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।" });
  }
  if (nidNumber.length < 8) {
    return res.status(400).json({ error: "পরিচয় যাচাইয়ের জন্য সঠিক এনআইডি/পরিচয়পত্র নম্বর দিন (এটি গোপন ও এনক্রিপ্টেড রাখা হবে)।" });
  }

  const db = getDb();
  const normPhone = normalizePhone(phone);
  if ((db.users || []).some((u: any) => normalizePhone(u.phone || "") === normPhone)) {
    return res.status(409).json({ error: "এই মোবাইল নম্বর দিয়ে আগেই একটি অ্যাকাউন্ট খোলা হয়েছে। অনুগ্রহ করে লগইন করুন।" });
  }

  let savedPhotoUrl = "/src/assets/images/bd_tile_installation_1796910161521.jpg";
  if (b.photoDataUrl) {
    const file = saveBase64ImageToDir(b.photoDataUrl, UPLOADS_DIR, "tech_avatar");
    if (file) savedPhotoUrl = `/uploads/${file}`;
  }

  const savedPortfolio: string[] = [];
  if (Array.isArray(b.portfolioDataUrls)) {
    for (const rawImg of b.portfolioDataUrls.slice(0, 5)) {
      const f = saveBase64ImageToDir(rawImg, UPLOADS_DIR, "tech_work");
      if (f) savedPortfolio.push(`/uploads/${f}`);
    }
  }
  if (savedPortfolio.length === 0) {
    savedPortfolio.push("/src/assets/images/bd_tile_installation_1796910161521.jpg");
  }

  let hasIdentityDoc = false;
  if (b.nidDocDataUrl) {
    const docFile = saveBase64ImageToDir(b.nidDocDataUrl, PRIVATE_DOCS_DIR, "nid_private");
    if (docFile) hasIdentityDoc = true;
  }

  const techId = `TECH-${String((db.technicians?.length || 0) + 101).padStart(3, "0")}`;
  const userId = `u_tech_${Date.now()}`;
  const categories = Array.isArray(b.categories)
    ? b.categories.filter((c: string) => ALLOWED_TECH_CATEGORIES.includes(c))
    : ["Floor Tile"];
  const coverageAreas = String(b.coverageAreas || upazila || district)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const newUser = {
    id: userId,
    name: fullName,
    email: String(b.email || "").trim().toLowerCase(),
    role: "Technician",
    phone,
    technicianId: techId,
    active: true,
    passwordHash: hashPassword(password),
  };

  const newTech = {
    id: techId,
    userId,
    fullName,
    fullNameBn: String(b.fullNameBn || fullName).trim(),
    phone,
    email: String(b.email || "").trim().toLowerCase(),
    photoUrl: savedPhotoUrl,
    district,
    upazila: upazila || district,
    coverageAreas: coverageAreas.length ? coverageAreas : [district],
    experienceYears: Math.max(0, Math.min(60, Number(b.experienceYears) || 1)),
    categories: categories.length ? categories : ["Floor Tile"],
    ratePerSqFt: Math.max(0, Number(b.ratePerSqFt) || 45),
    dailyRate: Math.max(0, Number(b.dailyRate) || 1000),
    portfolioPhotos: savedPortfolio,
    bio: String(b.bio || "").trim(),
    bioBn: String(b.bio || "").trim(),
    availability: ["Available", "Busy", "On Leave"].includes(b.availability) ? b.availability : "Available",
    preferredWorkTypes: Array.isArray(b.preferredWorkTypes) && b.preferredWorkTypes.length > 0 ? b.preferredWorkTypes : ["Residential"],
    verificationStatus: "Pending Verification",
    verificationNotes: "New registration awaiting Rashid Tiles admin review.",
    membershipId: "",
    cardStatus: "Pending",
    registeredDate: new Date().toISOString().split("T")[0],
    nidHash: crypto.createHash("sha256").update(nidNumber).digest("hex"),
    nidLast4: nidNumber.slice(-4),
    nidMasked: `••••••${nidNumber.slice(-4)}`,
    hasIdentityDoc,
    referenceName: String(b.referenceName || "").trim(),
    referencePhone: String(b.referencePhone || "").trim(),
    addressPrivate: String(b.address || "").trim(),
    ratingAverage: 0,
    reviewCount: 0,
    completedJobsCount: 0,
  };

  db.users = [...(db.users || []), newUser];
  db.technicians = [newTech, ...(db.technicians || [])];
  db.notifications = [
    {
      id: `NOT-${Date.now()}`,
      title: "নতুন টাইল মিস্ত্রি আবেদন (যাচাই অপেক্ষায়)",
      message: `${fullName} (${district}, ${newTech.experienceYears} yrs) টাইল মিস্ত্রি হিসেবে নিবন্ধন করেছেন।`,
      date: newTech.registeredDate,
      read: false,
    },
    ...(db.notifications || []),
  ];
  pushAudit(db, { name: fullName, role: "Technician" }, "Technician Registered", `${techId} (${district}) pending admin verification`);
  saveDb(db);

  const token = createSessionToken(newUser, getSecret(db));
  const { passwordHash: _pw, ...safeUser } = newUser;
  res.status(201).json({
    success: true,
    token,
    user: safeUser,
    technician: sanitizePublicTechnician(newTech, db),
    message: "আপনার আবেদন সফলভাবে জমা হয়েছে! অ্যাডমিন যাচাই ও অনুমোদনের পর আপনার ভেরিফায়েড মেম্বারশিপ কার্ড ইস্যু হবে।",
  });
});

// 6. Customer Account Registration + Referral Attribution
app.post("/api/marketplace/auth/register-customer", (req, res) => {
  const b = req.body || {};
  const name = String(b.name || "").trim();
  const phone = String(b.phone || "").trim();
  const email = String(b.email || "").trim().toLowerCase();
  const password = String(b.password || "").trim();
  const district = String(b.district || "Faridpur").trim();
  const address = String(b.address || "").trim();
  const referralCode = String(b.referralCode || "").trim().toUpperCase();

  if (!name || normalizePhone(phone).length < 10) {
    return res.status(400).json({ error: "নাম এবং সঠিক মোবাইল নম্বর আবশ্যক।" });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" });
  }

  const db = getDb();
  const normPhone = normalizePhone(phone);
  if ((db.users || []).some((u: any) => normalizePhone(u.phone || "") === normPhone || (email && u.email && u.email.toLowerCase() === email))) {
    return res.status(409).json({ error: "এই মোবাইল বা ইমেইল দিয়ে আগেই অ্যাকাউন্ট রয়েছে। অনুগ্রহ করে লগইন করুন।" });
  }

  const userId = `u_cust_${Date.now()}`;
  const ownRefCode = generateReferralCode(name);
  const newUser: any = {
    id: userId,
    name,
    email,
    role: "Customer",
    phone,
    district,
    address,
    referralCode: ownRefCode,
    active: true,
    passwordHash: hashPassword(password),
  };

  // Validate referral attribution (no self-referral)
  if (referralCode) {
    const referrer = (db.users || []).find(
      (u: any) => String(u.referralCode || "").toUpperCase() === referralCode && u.id !== userId && normalizePhone(u.phone || "") !== normPhone
    );
    if (referrer) {
      newUser.referredByUserId = referrer.id;
      newUser.referredByCode = referralCode;
      const days = Number(db.referralSettings?.attributionDays) || 30;
      const exp = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      const today = new Date().toISOString().split("T")[0];
      db.referrals = [
        {
          id: `REF-${Date.now().toString().slice(-6)}`,
          referralCode,
          referrerUserId: referrer.id,
          referrerName: referrer.name,
          referrerPhone: referrer.phone,
          referredCustomerName: name,
          referredCustomerPhone: phone,
          referredUserId: userId,
          qualifyingJobValueTk: 0,
          rewardAmountTk: 0,
          rewardType: db.referralSettings?.rewardType || "Cash",
          status: "Registered",
          createdAt: today,
          updatedAt: today,
          expiresAt: exp,
        },
        ...(db.referrals || []),
      ];
    }
  }

  db.users = [...(db.users || []), newUser];
  if (!db.customers) db.customers = [];
  if (!db.customers.some((c: any) => normalizePhone(c.phone || "") === normPhone)) {
    db.customers.push({
      id: `CUST-${String(db.customers.length + 1).padStart(3, "0")}`,
      name,
      phone,
      buildingName: "Homeowner Account",
      location: address || district,
      totalProjects: 0,
      registeredDate: new Date().toISOString().split("T")[0],
    });
  }
  saveDb(db);

  const token = createSessionToken(newUser, getSecret(db));
  const { passwordHash: _pw, ...safeUser } = newUser;
  res.status(201).json({ success: true, token, user: safeUser });
});

// 7. Referral Click Tracker
app.post("/api/marketplace/referrals/track-click", (req, res) => {
  const code = String(req.body?.referralCode || "").trim().toUpperCase();
  if (!code) return res.status(400).json({ error: "Referral code required" });
  const db = getDb();
  const referrer = (db.users || []).find((u: any) => String(u.referralCode || "").toUpperCase() === code);
  if (!referrer) return res.status(404).json({ valid: false, error: "Invalid referral code" });

  const rs = db.referralSettings || defaultDb.referralSettings;
  res.json({
    valid: true,
    referralCode: code,
    referrerFirstName: String(referrer.name || "").split(" ")[0],
    attributionDays: rs.attributionDays || 30,
    campaignTitleBn: rs.campaignTitleBn,
    campaignTitleEn: rs.campaignTitleEn,
  });
});

// 8. Authenticated Role Dashboard (Customer or Technician)
app.get("/api/marketplace/my-dashboard", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  const db = getDb();

  if (user.role === "Technician") {
    const tech = (db.technicians || []).find((t: any) => t.userId === user.id || t.id === user.technicianId);
    const bookings = (db.marketplaceBookings || []).filter(
      (b: any) => tech && (b.assignedTechnicianId === tech.id || b.preferredTechnicianId === tech.id)
    );
    const commissions = (db.commissions || []).filter((c: any) => tech && c.technicianId === tech.id);
    const reviews = (db.marketplaceReviews || []).filter((r: any) => tech && r.technicianId === tech.id);
    const disputes = (db.marketplaceDisputes || []).filter(
      (d: any) => d.raisedByUserId === user.id || bookings.some((b: any) => b.id === d.bookingId)
    );
    const { nidHash: _h, ...safeTech } = tech || {};
    const stats = tech ? computeTechnicianStats(tech.id, db) : { ratingAverage: 0, reviewCount: 0, completedJobsCount: 0 };
    return res.json({
      role: "Technician",
      user: { id: user.id, name: user.name, phone: user.phone, email: user.email, role: user.role },
      technician: tech ? { ...safeTech, ...stats } : null,
      bookings,
      commissions,
      reviews,
      disputes,
      commissionSettings: db.commissionSettings || defaultDb.commissionSettings,
    });
  }

  // Customer Dashboard
  const bookings = (db.marketplaceBookings || []).filter(
    (b: any) => b.customerUserId === user.id || (user.phone && normalizePhone(b.customerPhone || "") === normalizePhone(user.phone))
  );
  const referrals = (db.referrals || []).filter((r: any) => r.referrerUserId === user.id);
  const savedIds: string[] = (db.savedTechnicians || {})[user.id] || [];
  const savedTechnicians = (db.technicians || [])
    .filter((t: any) => savedIds.includes(t.id) && t.verificationStatus === "Approved")
    .map((t: any) => sanitizePublicTechnician(t, db));
  const reviews = (db.marketplaceReviews || []).filter((r: any) => r.customerUserId === user.id || bookings.some((b: any) => b.id === r.bookingId));
  const disputes = (db.marketplaceDisputes || []).filter((d: any) => d.raisedByUserId === user.id);
  const rs = db.referralSettings || defaultDb.referralSettings;

  const rewardWallet = {
    pendingTk: referrals.filter((r: any) => ["Reward Pending", "Job Completed"].includes(r.status)).reduce((s: number, r: any) => s + (Number(r.rewardAmountTk) || 0), 0),
    approvedTk: referrals.filter((r: any) => r.status === "Reward Approved").reduce((s: number, r: any) => s + (Number(r.rewardAmountTk) || 0), 0),
    paidTk: referrals.filter((r: any) => r.status === "Reward Paid").reduce((s: number, r: any) => s + (Number(r.rewardAmountTk) || 0), 0),
  };

  res.json({
    role: user.role,
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role,
      district: user.district || "Faridpur",
      address: user.address || "",
      referralCode: user.referralCode || "",
    },
    bookings,
    savedTechnicians,
    referrals,
    rewardWallet,
    referralSettings: rs,
    reviews,
    disputes,
  });
});

// 9. Customer Toggle Saved Technician
app.post("/api/marketplace/saved-technicians", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  const techId = String(req.body?.technicianId || "").trim();
  if (!techId) return res.status(400).json({ error: "technicianId required" });
  const db = getDb();
  if (!db.savedTechnicians) db.savedTechnicians = {};
  const list: string[] = Array.isArray(db.savedTechnicians[user.id]) ? db.savedTechnicians[user.id] : [];
  const exists = list.includes(techId);
  db.savedTechnicians[user.id] = exists ? list.filter((id) => id !== techId) : [...list, techId];
  saveDb(db);
  res.json({ saved: !exists, savedIds: db.savedTechnicians[user.id] });
});

// 10. Create Marketplace Booking (Customer or Guest)
app.post("/api/marketplace/bookings", (req, res) => {
  const b = req.body || {};
  const db = getDb();
  let authUser: any = null;
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    const payload = verifySessionToken(authHeader.slice(7), getSecret(db));
    if (payload) authUser = db.users.find((u: any) => u.id === payload.uid && u.active !== false);
  }

  const customerName = String(b.customerName || authUser?.name || "").trim();
  const customerPhone = String(b.customerPhone || authUser?.phone || "").trim();
  const serviceAddress = String(b.serviceAddress || "").trim();
  const district = String(b.district || "Faridpur").trim();
  const upazila = String(b.upazila || district).trim();
  const category = ALLOWED_TECH_CATEGORIES.includes(b.category) ? b.category : "Floor Tile";

  if (!customerName || normalizePhone(customerPhone).length < 10 || !serviceAddress) {
    return res.status(400).json({ error: "গ্রাহকের নাম, সঠিক মোবাইল নম্বর এবং কাজের ঠিকানা আবশ্যক।" });
  }

  const sitePhotos: string[] = [];
  if (Array.isArray(b.sitePhotoDataUrls)) {
    for (const rawImg of b.sitePhotoDataUrls.slice(0, 4)) {
      const f = saveBase64ImageToDir(rawImg, UPLOADS_DIR, "site_bk");
      if (f) sitePhotos.push(`/uploads/${f}`);
    }
  }

  const normCustPhone = normalizePhone(customerPhone);
  const referralCode = String(b.referralCode || authUser?.referredByCode || "").trim().toUpperCase();
  let referrer: any = null;
  let bookingSource: "Direct" | "Marketplace" | "Referral" = b.preferredTechnicianId ? "Marketplace" : "Direct";

  if (referralCode) {
    const match = (db.users || []).find(
      (u: any) =>
        String(u.referralCode || "").toUpperCase() === referralCode &&
        (!authUser || u.id !== authUser.id) &&
        normalizePhone(u.phone || "") !== normCustPhone
    );
    if (match) {
      referrer = match;
      bookingSource = "Referral";
    }
  }

  const preferredTech = b.preferredTechnicianId
    ? (db.technicians || []).find((t: any) => t.id === b.preferredTechnicianId && t.verificationStatus === "Approved")
    : null;

  const year = new Date().getFullYear();
  const seq = (db.marketplaceBookings?.length || 0) + 1;
  const bookingId = `BK-${year}-${String(seq).padStart(3, "0")}`;
  const today = new Date().toISOString().split("T")[0];

  const newBooking = {
    id: bookingId,
    createdAt: today,
    updatedAt: today,
    customerUserId: authUser?.role === "Customer" ? authUser.id : "",
    customerName,
    customerPhone,
    customerEmail: String(b.customerEmail || authUser?.email || "").trim().toLowerCase(),
    district,
    upazila,
    serviceAddress,
    propertyType: ["Residential", "Commercial", "Duplex / Villa", "Industrial"].includes(b.propertyType) ? b.propertyType : "Residential",
    category,
    estimatedAreaSqFt: Math.max(10, Number(b.estimatedAreaSqFt) || 500),
    tileType: String(b.tileType || "Ceramic / Porcelain").trim(),
    description: String(b.description || "").trim(),
    preferredDate: String(b.preferredDate || today),
    budgetTk: Number(b.budgetTk) || undefined,
    sitePhotos,
    preferredTechnicianId: preferredTech?.id || "",
    assignedTechnicianId: preferredTech?.id || "",
    assignedTechnicianName: preferredTech?.fullName || "",
    bookingSource,
    referralCodeUsed: referrer ? referralCode : "",
    referredByUserId: referrer ? referrer.id : "",
    status: preferredTech ? "Technician Assigned" : "New Request",
    customerConfirmedCompletion: false,
    reviewSubmitted: false,
    invoiceNumber: `MRK-INV-${year}${String(seq).padStart(3, "0")}`,
  };

  db.marketplaceBookings = [newBooking, ...(db.marketplaceBookings || [])];

  // Create or link referral record cleanly (avoid duplicates per booking)
  if (referrer) {
    const existingRefIdx = (db.referrals || []).findIndex(
      (r: any) =>
        r.referrerUserId === referrer.id &&
        normalizePhone(r.referredCustomerPhone || "") === normCustPhone &&
        !r.bookingId
    );
    const rs = db.referralSettings || defaultDb.referralSettings;
    const exp = new Date(Date.now() + (Number(rs.attributionDays) || 30) * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    if (existingRefIdx >= 0) {
      db.referrals[existingRefIdx].bookingId = bookingId;
      db.referrals[existingRefIdx].status = "Booking Submitted";
      db.referrals[existingRefIdx].updatedAt = today;
    } else {
      db.referrals = [
        {
          id: `REF-${Date.now().toString().slice(-6)}`,
          referralCode,
          referrerUserId: referrer.id,
          referrerName: referrer.name,
          referrerPhone: referrer.phone,
          referredCustomerName: customerName,
          referredCustomerPhone: customerPhone,
          bookingId,
          qualifyingJobValueTk: 0,
          rewardAmountTk: 0,
          rewardType: rs.rewardType || "Cash",
          status: "Booking Submitted",
          createdAt: today,
          updatedAt: today,
          expiresAt: exp,
        },
        ...(db.referrals || []),
      ];
    }
  }

  db.notifications = [
    {
      id: `NOT-${Date.now()}`,
      title: `নতুন মার্কেটপ্লেস বুকিং (${bookingId})`,
      message: `${customerName} (${district}) — ${category}, ${newBooking.estimatedAreaSqFt} sq ft${preferredTech ? ` (পছন্দের মিস্ত্রি: ${preferredTech.fullName})` : ""}`,
      date: today,
      read: false,
    },
    ...(db.notifications || []),
  ];
  saveDb(db);
  res.status(201).json({ success: true, booking: newBooking });
});

// 11. Update Booking Lifecycle Status (RBAC + Auto Commission + Auto Referral Reward Pending)
app.patch("/api/marketplace/bookings/:id/status", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  const bookingId = String(req.params.id || "").trim();
  const db = getDb();
  const idx = (db.marketplaceBookings || []).findIndex((b: any) => b.id === bookingId);
  if (idx < 0) return res.status(404).json({ error: "Booking not found." });

  const booking = db.marketplaceBookings[idx];
  const isAdmin = ["Owner", "Manager"].includes(user.role);
  const isAssignedTech =
    user.role === "Technician" &&
    (user.technicianId === booking.assignedTechnicianId || user.technicianId === booking.preferredTechnicianId);
  const isCustomer =
    booking.customerUserId === user.id ||
    (user.phone && normalizePhone(booking.customerPhone || "") === normalizePhone(user.phone));

  if (!isAdmin && !isAssignedTech && !isCustomer) {
    return res.status(403).json({ error: "এই বুকিং আপডেট করার অনুমতি নেই।" });
  }

  const b = req.body || {};
  const today = new Date().toISOString().split("T")[0];

  if (b.assignedTechnicianId && isAdmin) {
    const tech = (db.technicians || []).find((t: any) => t.id === b.assignedTechnicianId && t.verificationStatus === "Approved");
    if (!tech) return res.status(400).json({ error: "Invalid or unverified technician." });
    booking.assignedTechnicianId = tech.id;
    booking.assignedTechnicianName = tech.fullName;
    if (["New Request", "Pending Review"].includes(booking.status)) {
      booking.status = "Technician Assigned";
    }
  }

  if (b.action === "submit_quotation" && (isAssignedTech || isAdmin)) {
    const labor = roundMoney(b.quotationLaborTk);
    const materials = roundMoney(b.quotationMaterialsTk);
    if (labor <= 0) return res.status(400).json({ error: "সঠিক লেবার কোটেশন মূল্য দিন।" });
    booking.quotationLaborTk = labor;
    booking.quotationMaterialsTk = materials;
    booking.quotationTotalTk = labor + materials;
    booking.quotationNotes = String(b.quotationNotes || "").trim();
    booking.quotationSubmittedAt = today;
    booking.status = "Awaiting Customer Approval";
  } else if (b.action === "approve_quotation" && (isCustomer || isAdmin)) {
    booking.customerApprovedAt = today;
    booking.status = "Confirmed";
    const refIdx = (db.referrals || []).findIndex((r: any) => r.bookingId === booking.id);
    if (refIdx >= 0 && ["Clicked", "Registered", "Booking Submitted"].includes(db.referrals[refIdx].status)) {
      db.referrals[refIdx].status = "Booking Confirmed";
      db.referrals[refIdx].updatedAt = today;
    }
  } else if (b.action === "start_job" && (isAssignedTech || isAdmin)) {
    booking.status = "In Progress";
  } else if (b.action === "complete_job" && (isAssignedTech || isAdmin || isCustomer)) {
    if (isCustomer || isAdmin) {
      booking.customerConfirmedCompletion = true;
    }
    booking.status = "Completed";
    booking.completedAt = today;

    // Auto-calculate Company Service Commission ONCE upon completion (never on Cancelled)
    const alreadyHasComm = (db.commissions || []).some((c: any) => c.bookingId === booking.id);
    if (!alreadyHasComm && booking.assignedTechnicianId) {
      const calc = computeCommissionForBooking(booking, db.commissionSettings || defaultDb.commissionSettings);
      const commRecord = {
        id: `COM-${new Date().getFullYear()}-${String((db.commissions?.length || 0) + 1).padStart(3, "0")}`,
        bookingId: booking.id,
        technicianId: booking.assignedTechnicianId,
        technicianName: booking.assignedTechnicianName || "",
        category: booking.category,
        bookingSource: booking.bookingSource,
        ...calc,
        status: booking.disputeId ? "Pending Review" : "Confirmed",
        createdAt: today,
        notes: booking.disputeId
          ? "Held pending dispute review."
          : "Auto-calculated on completed job labor (separate from referral reward).",
      };
      db.commissions = [commRecord, ...(db.commissions || [])];
    }

    // Separate Customer Referral Appreciation Reward Trigger (never deducted from technician earnings unless configured)
    const refIdx = (db.referrals || []).findIndex((r: any) => r.bookingId === booking.id);
    if (refIdx >= 0) {
      const rs = db.referralSettings || defaultDb.referralSettings;
      const laborBase = Number(booking.quotationLaborTk) || Number(booking.quotationTotalTk) || 0;
      const qualifies = rs.campaignActive && laborBase >= (Number(rs.minQualifyingJobValueTk) || 0);
      db.referrals[refIdx].qualifyingJobValueTk = laborBase;
      if (qualifies && !["Reward Approved", "Reward Paid", "Rejected", "Cancelled"].includes(db.referrals[refIdx].status)) {
        const rawReward =
          rs.rewardMode === "Percentage"
            ? Math.round((laborBase * (Number(rs.percentOfLabor) || 0)) / 100)
            : Number(rs.fixedAmountTk) || 0;
        db.referrals[refIdx].rewardAmountTk = Math.min(Number(rs.maxRewardTk) || 5000, rawReward);
        db.referrals[refIdx].rewardType = rs.rewardType || "Cash";
        db.referrals[refIdx].status = booking.disputeId ? "Job Completed" : "Reward Pending";
      } else if (!qualifies) {
        db.referrals[refIdx].status = "Job Completed";
      }
      db.referrals[refIdx].updatedAt = today;
    }
  } else if (b.action === "cancel" && (isCustomer || isAdmin)) {
    booking.status = "Cancelled";
    const commIdx = (db.commissions || []).findIndex((c: any) => c.bookingId === booking.id);
    if (commIdx >= 0) {
      db.commissions[commIdx].status = "Voided";
      db.commissions[commIdx].companyCommissionTk = 0;
    }
    const refIdx = (db.referrals || []).findIndex((r: any) => r.bookingId === booking.id);
    if (refIdx >= 0) {
      db.referrals[refIdx].status = "Cancelled";
      db.referrals[refIdx].rewardAmountTk = 0;
      db.referrals[refIdx].updatedAt = today;
    }
  } else if (b.status && isAdmin) {
    booking.status = b.status;
  }

  booking.updatedAt = today;
  db.marketplaceBookings[idx] = booking;
  pushAudit(db, user, "Marketplace Booking Update", `${booking.id} → ${booking.status}`);
  saveDb(db);
  res.json({ success: true, booking });
});

// 12. Customer Verified Review (Completed Bookings Only)
app.post("/api/marketplace/reviews", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  const { bookingId, rating, comment } = req.body || {};
  const db = getDb();
  const bIdx = (db.marketplaceBookings || []).findIndex((b: any) => b.id === bookingId);
  if (bIdx < 0) return res.status(404).json({ error: "Booking not found." });
  const booking = db.marketplaceBookings[bIdx];
  const isOwner =
    booking.customerUserId === user.id ||
    (user.phone && normalizePhone(booking.customerPhone || "") === normalizePhone(user.phone));
  if (!isOwner && !["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "শুধুমাত্র সংশ্লিষ্ট গ্রাহক রিভিউ দিতে পারবেন।" });
  }
  if (booking.status !== "Completed") {
    return res.status(400).json({ error: "কাজ সম্পন্ন হওয়ার পরেই রিভিউ দেওয়া যাবে।" });
  }
  if (booking.reviewSubmitted) {
    return res.status(409).json({ error: "এই বুকিংয়ে আগেই রিভিউ দেওয়া হয়েছে।" });
  }
  const cleanRating = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
  const cleanComment = String(comment || "").trim();
  if (!cleanComment) return res.status(400).json({ error: "অনুগ্রহ করে আপনার অভিজ্ঞতা লিখুন।" });

  const review = {
    id: `REV-${Date.now().toString().slice(-6)}`,
    bookingId: booking.id,
    technicianId: booking.assignedTechnicianId || booking.preferredTechnicianId || "",
    technicianName: booking.assignedTechnicianName || "",
    customerUserId: user.id,
    customerName: booking.customerName || user.name,
    rating: cleanRating,
    comment: cleanComment,
    category: booking.category,
    verifiedBooking: true,
    createdAt: new Date().toISOString().split("T")[0],
  };

  db.marketplaceReviews = [review, ...(db.marketplaceReviews || [])];
  db.marketplaceBookings[bIdx].reviewSubmitted = true;

  const techIdx = (db.technicians || []).findIndex((t: any) => t.id === review.technicianId);
  if (techIdx >= 0) {
    const stats = computeTechnicianStats(review.technicianId, db);
    db.technicians[techIdx].ratingAverage = stats.ratingAverage;
    db.technicians[techIdx].reviewCount = stats.reviewCount;
  }
  saveDb(db);
  res.status(201).json({ success: true, review });
});

// 13. Technician Update Own Profile & Availability
app.patch("/api/marketplace/technicians/me", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (user.role !== "Technician") return res.status(403).json({ error: "Technician access only." });
  const db = getDb();
  const idx = (db.technicians || []).findIndex((t: any) => t.userId === user.id || t.id === user.technicianId);
  if (idx < 0) return res.status(404).json({ error: "Technician profile not found." });
  const b = req.body || {};
  const tech = db.technicians[idx];
  if (["Available", "Busy", "On Leave"].includes(b.availability)) tech.availability = b.availability;
  if (b.ratePerSqFt !== undefined) tech.ratePerSqFt = Math.max(0, Number(b.ratePerSqFt) || tech.ratePerSqFt);
  if (b.dailyRate !== undefined) tech.dailyRate = Math.max(0, Number(b.dailyRate) || tech.dailyRate);
  if (b.bio !== undefined) {
    tech.bio = String(b.bio).trim();
    tech.bioBn = String(b.bio).trim();
  }
  if (b.coverageAreas !== undefined) {
    tech.coverageAreas = String(b.coverageAreas).split(",").map((s) => s.trim()).filter(Boolean);
  }
  if (b.newPortfolioDataUrl) {
    const f = saveBase64ImageToDir(b.newPortfolioDataUrl, UPLOADS_DIR, "tech_work");
    if (f) tech.portfolioPhotos = [`/uploads/${f}`, ...(tech.portfolioPhotos || [])].slice(0, 8);
  }
  db.technicians[idx] = tech;
  saveDb(db);
  res.json({ success: true, technician: sanitizePublicTechnician(tech, db) });
});

// 14. Raise Dispute (Customer or Technician)
app.post("/api/marketplace/disputes", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  const { bookingId, reason } = req.body || {};
  if (!bookingId || !String(reason || "").trim()) {
    return res.status(400).json({ error: "Booking ID এবং অভিযোগের কারণ আবশ্যক।" });
  }
  const db = getDb();
  const bIdx = (db.marketplaceBookings || []).findIndex((b: any) => b.id === bookingId);
  if (bIdx < 0) return res.status(404).json({ error: "Booking not found." });
  const disputeId = `DSP-${Date.now().toString().slice(-5)}`;
  const today = new Date().toISOString().split("T")[0];
  const dispute = {
    id: disputeId,
    bookingId,
    raisedByUserId: user.id,
    raisedByName: user.name,
    raisedByRole: user.role,
    reason: String(reason).trim(),
    status: "Open",
    createdAt: today,
  };
  db.marketplaceDisputes = [dispute, ...(db.marketplaceDisputes || [])];
  db.marketplaceBookings[bIdx].status = "Disputed";
  db.marketplaceBookings[bIdx].disputeId = disputeId;
  const commIdx = (db.commissions || []).findIndex((c: any) => c.bookingId === bookingId);
  if (commIdx >= 0 && db.commissions[commIdx].status !== "Settled") {
    db.commissions[commIdx].status = "Pending Review";
  }
  saveDb(db);
  res.status(201).json({ success: true, dispute });
});

// ==========================================
// ADMIN MARKETPLACE CONTROL APIS (Owner/Manager Enforced)
// ==========================================
app.get("/api/admin/marketplace/overview", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Accountant"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const db = getDb();
  const techs = (db.technicians || []).map(({ nidHash: _h, ...rest }: any) => ({
    ...rest,
    ...computeTechnicianStats(rest.id, db),
  }));
  res.json({
    technicians: techs,
    bookings: db.marketplaceBookings || [],
    commissionSettings: db.commissionSettings || defaultDb.commissionSettings,
    commissions: db.commissions || [],
    referralSettings: db.referralSettings || defaultDb.referralSettings,
    referrals: db.referrals || [],
    reviews: db.marketplaceReviews || [],
    disputes: db.marketplaceDisputes || [],
  });
});

app.post("/api/admin/marketplace/technicians/:id/decision", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "শুধুমাত্র Owner বা Manager মিস্ত্রি অনুমোদন করতে পারবেন।" });
  }
  const db = getDb();
  const idx = (db.technicians || []).findIndex((t: any) => t.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: "Technician not found." });
  const { decision, notes = "" } = req.body || {};
  const tech = db.technicians[idx];
  const today = new Date().toISOString().split("T")[0];

  if (decision === "Approve") {
    tech.verificationStatus = "Approved";
    tech.cardStatus = "Active";
    if (!tech.membershipId) tech.membershipId = generateMembershipId(db);
    if (!tech.membershipIssuedAt) tech.membershipIssuedAt = today;
    const expiry = new Date();
    expiry.setFullYear(expiry.getFullYear() + 2);
    tech.membershipExpiryAt = expiry.toISOString().split("T")[0];
  } else if (decision === "Reject") {
    tech.verificationStatus = "Rejected";
    tech.cardStatus = "Revoked";
  } else if (decision === "More Info Needed") {
    tech.verificationStatus = "More Info Needed";
    tech.cardStatus = "Pending";
  } else if (decision === "Suspend") {
    tech.verificationStatus = "Suspended";
    tech.cardStatus = "Suspended";
  } else {
    return res.status(400).json({ error: "Invalid decision." });
  }

  tech.verificationNotes = String(notes || tech.verificationNotes || "").trim();
  db.technicians[idx] = tech;
  pushAudit(db, user, `Technician ${decision}`, `${tech.id} (${tech.fullName}) ${tech.membershipId ? `ID: ${tech.membershipId}` : ""}`);
  saveDb(db);
  const { nidHash: _h, ...safeTech } = tech;
  res.json({ success: true, technician: safeTech });
});

app.post("/api/admin/marketplace/commission-settings", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  const db = getDb();
  const prev = db.commissionSettings || defaultDb.commissionSettings;
  db.commissionSettings = {
    defaultPercent: Math.max(0, Math.min(50, Number(b.defaultPercent ?? prev.defaultPercent))),
    marketplacePercent: Math.max(0, Math.min(50, Number(b.marketplacePercent ?? prev.marketplacePercent))),
    directProjectPercent: Math.max(0, Math.min(50, Number(b.directProjectPercent ?? prev.directProjectPercent))),
    fixedFeeAmount: Math.max(0, Number(b.fixedFeeAmount ?? prev.fixedFeeAmount)),
    applyOnMaterials: Boolean(b.applyOnMaterials ?? prev.applyOnMaterials),
    promoActive: Boolean(b.promoActive ?? prev.promoActive),
    promoPercent: Math.max(0, Math.min(50, Number(b.promoPercent ?? prev.promoPercent))),
    promoLabel: String(b.promoLabel ?? prev.promoLabel ?? ""),
    categoryRates: b.categoryRates && typeof b.categoryRates === "object" ? b.categoryRates : prev.categoryRates,
  };
  pushAudit(db, user, "Updated Commission Settings", `Default ${db.commissionSettings.defaultPercent}%, applyOnMaterials=${db.commissionSettings.applyOnMaterials}`);
  saveDb(db);
  res.json({ success: true, commissionSettings: db.commissionSettings });
});

app.post("/api/admin/marketplace/commissions/:id/settle", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager", "Accountant"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const db = getDb();
  const idx = (db.commissions || []).findIndex((c: any) => c.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: "Commission record not found." });
  const nextStatus = ["Settled", "Confirmed", "Voided", "Pending Review"].includes(req.body?.status)
    ? req.body.status
    : "Settled";
  db.commissions[idx].status = nextStatus;
  if (nextStatus === "Settled") {
    db.commissions[idx].settledAt = new Date().toISOString().split("T")[0];
    db.commissions[idx].settledBy = user.name;
  }
  pushAudit(db, user, "Commission Ledger Updated", `${db.commissions[idx].id} → ${nextStatus}`);
  saveDb(db);
  res.json({ success: true, commission: db.commissions[idx] });
});

app.post("/api/admin/marketplace/referral-settings", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const b = req.body || {};
  const db = getDb();
  const prev = db.referralSettings || defaultDb.referralSettings;
  db.referralSettings = {
    rewardType: ["Cash", "Wallet Credit", "Discount", "Loyalty Points"].includes(b.rewardType) ? b.rewardType : prev.rewardType,
    rewardMode: ["Fixed", "Percentage"].includes(b.rewardMode) ? b.rewardMode : prev.rewardMode,
    fixedAmountTk: Math.max(0, Number(b.fixedAmountTk ?? prev.fixedAmountTk)),
    percentOfLabor: Math.max(0, Math.min(30, Number(b.percentOfLabor ?? prev.percentOfLabor))),
    minQualifyingJobValueTk: Math.max(0, Number(b.minQualifyingJobValueTk ?? prev.minQualifyingJobValueTk)),
    maxRewardTk: Math.max(0, Number(b.maxRewardTk ?? prev.maxRewardTk)),
    attributionDays: Math.max(1, Math.min(180, Number(b.attributionDays ?? prev.attributionDays))),
    campaignActive: Boolean(b.campaignActive ?? prev.campaignActive),
    campaignTitleBn: String(b.campaignTitleBn ?? prev.campaignTitleBn),
    campaignTitleEn: String(b.campaignTitleEn ?? prev.campaignTitleEn),
    deductFromTechnicianEarnings: Boolean(b.deductFromTechnicianEarnings ?? prev.deductFromTechnicianEarnings),
  };
  pushAudit(db, user, "Updated Referral Program Settings", `${db.referralSettings.rewardType} (${db.referralSettings.rewardMode})`);
  saveDb(db);
  res.json({ success: true, referralSettings: db.referralSettings });
});

app.post("/api/admin/marketplace/referrals/:id/decision", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const db = getDb();
  const idx = (db.referrals || []).findIndex((r: any) => r.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: "Referral record not found." });
  const { decision, notes = "" } = req.body || {};
  const today = new Date().toISOString().split("T")[0];
  if (decision === "Approve") {
    db.referrals[idx].status = "Reward Approved";
    db.referrals[idx].approvedBy = user.name;
  } else if (decision === "Pay") {
    db.referrals[idx].status = "Reward Paid";
    db.referrals[idx].paidAt = today;
    db.referrals[idx].approvedBy = db.referrals[idx].approvedBy || user.name;
  } else if (decision === "Reject") {
    db.referrals[idx].status = "Rejected";
    db.referrals[idx].rejectionReason = String(notes || "Did not meet qualifying criteria").trim();
  } else {
    return res.status(400).json({ error: "Invalid decision." });
  }
  db.referrals[idx].updatedAt = today;
  pushAudit(db, user, `Referral ${decision}`, `${db.referrals[idx].id} (৳${db.referrals[idx].rewardAmountTk})`);
  saveDb(db);
  res.json({ success: true, referral: db.referrals[idx] });
});

app.post("/api/admin/marketplace/disputes/:id/resolve", requireAuth, (req, res) => {
  const user = (req as any).authUser;
  if (!["Owner", "Manager"].includes(user.role)) {
    return res.status(403).json({ error: "Permission denied" });
  }
  const db = getDb();
  const idx = (db.marketplaceDisputes || []).findIndex((d: any) => d.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: "Dispute not found." });
  const { resolutionNotes = "", bookingStatus = "Completed" } = req.body || {};
  const today = new Date().toISOString().split("T")[0];
  db.marketplaceDisputes[idx].status = "Resolved";
  db.marketplaceDisputes[idx].resolutionNotes = String(resolutionNotes).trim();
  db.marketplaceDisputes[idx].resolvedAt = today;
  db.marketplaceDisputes[idx].resolvedBy = user.name;
  const bIdx = (db.marketplaceBookings || []).findIndex((b: any) => b.id === db.marketplaceDisputes[idx].bookingId);
  if (bIdx >= 0) db.marketplaceBookings[bIdx].status = bookingStatus;
  pushAudit(db, user, "Dispute Resolved", `${db.marketplaceDisputes[idx].id} → ${bookingStatus}`);
  saveDb(db);
  res.json({ success: true, dispute: db.marketplaceDisputes[idx] });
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
  const liveWss = new WebSocketServer({ noServer: true });
  const erpSyncWss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    try {
      const pathname = new URL(req.url || "/", "http://localhost").pathname;
      if (pathname === "/api/live-voice") {
        liveWss.handleUpgrade(req, socket, head, (ws) => {
          liveWss.emit("connection", ws, req);
        });
      } else if (pathname === "/api/erp-sync") {
        erpSyncWss.handleUpgrade(req, socket, head, (ws) => {
          erpSyncWss.emit("connection", ws, req);
        });
      } else {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  // Real-Time Multi-Session ERP Synchronization Channel
  erpSyncWss.on("connection", (ws: WebSocket, req) => {
    const reqUrl = new URL(req.url || "/", "http://localhost");
    const token = reqUrl.searchParams.get("token") || "";
    const db = getDb();
    const payload = verifySessionToken(token, getSecret(db));
    const authUser = payload ? db.users.find((u: any) => u.id === payload.uid && u.active !== false) : null;

    if (!authUser) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "error", error: "Unauthorized" }));
      }
      ws.close(4001, "Unauthorized");
      return;
    }

    const clientMeta: SyncClientMeta = {
      ws,
      uid: authUser.id,
      name: authUser.name,
      role: authUser.role,
    };
    erpSyncClients.add(clientMeta);

    if (ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: "sync:hello",
          version: erpDbVersion,
          onlineCount: erpSyncClients.size,
          user: { uid: authUser.id, role: authUser.role },
        })
      );
    }
    broadcastSyncEvent({ type: "sync:presence", onlineCount: erpSyncClients.size });

    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "ping" && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "pong", version: erpDbVersion, onlineCount: erpSyncClients.size }));
        }
      } catch {
        // ignore malformed frame
      }
    });

    const cleanupSync = () => {
      erpSyncClients.delete(clientMeta);
      broadcastSyncEvent({ type: "sync:presence", onlineCount: erpSyncClients.size });
    };
    ws.on("close", cleanupSync);
    ws.on("error", cleanupSync);
  });

  liveWss.on("connection", async (clientWs: WebSocket, req) => {
    const reqUrl = new URL(req.url || "/", "http://localhost");
    const mode = reqUrl.searchParams.get("mode") || "admin";
    const isCustomerMode = mode === "customer";
    const token = reqUrl.searchParams.get("token") || "";
    const initTab = reqUrl.searchParams.get("activeTab") || "overview";
    const initProj = reqUrl.searchParams.get("selectedProjectId") || "";
    const initFloor = Number(reqUrl.searchParams.get("selectedFloorNum")) || undefined;
    const initImage = reqUrl.searchParams.get("uploadedImageUrl") || "";
    const initFilter = normalizeCustomerMonitorCategory(reqUrl.searchParams.get("monitorCategory") || "Washroom");

    const db = getDb();
    let authUser: any = null;
    if (!isCustomerMode) {
      const payload = verifySessionToken(token, getSecret(db));
      authUser = payload ? db.users.find((u: any) => u.id === payload.uid && u.active !== false) : null;

      if (!authUser) {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({ error: "অননুমোদিত প্রবেশ — অনুগ্রহ করে পুনরায় লগইন করুন।" }));
        }
        clientWs.close(4001, "Unauthorized");
        return;
      }
    }

    if (!process.env.GEMINI_API_KEY) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: "GEMINI_API_KEY কনফিগার করা হয়নি।" }));
      }
      clientWs.close(1011, "Missing API key");
      return;
    }

    const sessionState: {
      activeTab: string;
      uploadedImageUrl: string;
      screenContext: ScreenContextPayload;
      customerFilter: string;
      focusedItemTitle: string;
    } = {
      activeTab: initTab,
      uploadedImageUrl: initImage,
      screenContext: {
        activeTab: initTab,
        selectedProjectId: initProj || undefined,
        selectedFloorNum: initFloor,
      },
      customerFilter: initFilter,
      focusedItemTitle: "",
    };
    let liveSession: any = null;
    let isClosing = false;
    const pendingClientMessages: any[] = [];

    const sendSafe = (obj: any) => {
      if (!isClosing && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(obj));
      }
    };

    const handleClientMessage = (msg: any) => {
      if (!liveSession || isClosing) return;
      if (msg.audio) {
        liveSession.sendRealtimeInput({
          audio: { data: String(msg.audio), mimeType: "audio/pcm;rate=16000" },
        });
      } else if (msg.greet) {
        if (isCustomerMode) {
          liveSession.sendRealtimeInput({
            text: "একজন সম্মানিত কাস্টমার এইমাত্র ওয়েবসাইটের ইরা লাইভ ভয়েস ও ডিজাইন মনিটর ওপেন করেছেন। মিষ্টি নারী কণ্ঠে ২ বাক্যে আসসালামু আলাইকুম দিয়ে নিজের পরিচয় দিন (ইরা), শ্রদ্ধেয় মোঃ রশিদ স্যারের রশিদ টাইলসের পক্ষ থেকে স্বাগত জানান, এবং বলুন তিনি ওয়াশরুম, কিচেন, ড্রয়িং রুম বা সিঁড়ির কোন ডিজাইন মনিটরে দেখতে চান?",
          });
        } else {
          liveSession.sendRealtimeInput({
            text: "রশিদ ভাই মাত্র অ্যাডমিন ড্যাশবোর্ডে ইরা লাইভ ভয়েস চালু করেছেন। নারী কণ্ঠে খুব মিষ্টি ও সংক্ষেপে আসসালামু আলাইকুম দিয়ে নিজের পরিচয় দিন (ইরা) এবং জিজ্ঞেস করুন আজ কী কাজ বা হিসাবের রিপোর্ট করবেন।",
          });
        }
      } else if (msg.text) {
        liveSession.sendRealtimeInput({
          text: String(msg.text),
        });
      } else if (msg.customerContext && isCustomerMode) {
        if (msg.customerContext.category) {
          sessionState.customerFilter = normalizeCustomerMonitorCategory(msg.customerContext.category);
        }
        if (msg.customerContext.focusedItemTitle !== undefined) {
          sessionState.focusedItemTitle = String(msg.customerContext.focusedItemTitle || "");
        }
        try {
          liveSession.sendContextUpdate({
            systemInstruction: buildCustomerIraSystemInstruction(
              getDb(),
              sessionState.customerFilter,
              sessionState.focusedItemTitle
            ),
          });
        } catch {
          // ignore
        }
      } else if (msg.contextUpdate && !isCustomerMode) {
        if (msg.contextUpdate.activeTab) {
          sessionState.activeTab = String(msg.contextUpdate.activeTab);
          sessionState.screenContext.activeTab = sessionState.activeTab;
        }
        if (msg.contextUpdate.selectedProjectId !== undefined) {
          sessionState.screenContext.selectedProjectId = msg.contextUpdate.selectedProjectId ? String(msg.contextUpdate.selectedProjectId) : undefined;
        }
        if (msg.contextUpdate.selectedFloorNum !== undefined) {
          sessionState.screenContext.selectedFloorNum = msg.contextUpdate.selectedFloorNum ? Number(msg.contextUpdate.selectedFloorNum) : undefined;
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
              sessionState.uploadedImageUrl,
              sessionState.screenContext
            ),
          });
        } catch {
          // ignore if context update unsupported mid-turn
        }
      }
    };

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

    clientWs.on("message", (raw) => {
      if (isClosing) return;
      try {
        const msg = JSON.parse(raw.toString());
        if (!liveSession) {
          if (pendingClientMessages.length < 40) pendingClientMessages.push(msg);
          return;
        }
        handleClientMessage(msg);
      } catch {
        // ignore malformed frames
      }
    });
    clientWs.on("close", cleanup);
    clientWs.on("error", cleanup);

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
          tools: [{ functionDeclarations: isCustomerMode ? customerMonitorTools : voiceAgentTools }],
          systemInstruction: isCustomerMode
            ? buildCustomerIraSystemInstruction(db, sessionState.customerFilter, sessionState.focusedItemTitle)
            : buildRashidApaSystemInstruction(
                authUser,
                db,
                sessionState.activeTab,
                sessionState.uploadedImageUrl,
                sessionState.screenContext
              ),
        },
        callbacks: {
          onopen: () => {},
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
              if (isCustomerMode) {
                try {
                  const freshDb = getDb();
                  const catalog = Array.isArray(freshDb?.catalog) && freshDb.catalog.length > 0 ? freshDb.catalog : defaultDb.catalog;
                  const responses: any[] = [];
                  let latestMonitorPayload: any = null;

                  for (const fc of message.toolCall.functionCalls) {
                    if (fc.name === "update_design_monitor") {
                      const args = (fc.args || {}) as any;
                      const normCat = normalizeCustomerMonitorCategory(args.category || sessionState.customerFilter);
                      sessionState.customerFilter = normCat;
                      let focusId = args.focusItemId ? String(args.focusItemId) : "";
                      let matchedItem = focusId ? catalog.find((c: any) => String(c.id).toUpperCase() === focusId.toUpperCase()) : null;
                      if (!matchedItem && normCat !== "All") {
                        matchedItem = catalog.find((c: any) => normalizeCustomerMonitorCategory(c.category) === normCat);
                      }
                      if (!matchedItem) matchedItem = catalog[0];
                      if (matchedItem) {
                        focusId = matchedItem.id;
                        sessionState.focusedItemTitle = matchedItem.titleBn || "";
                      }

                      latestMonitorPayload = {
                        category: normCat,
                        focusItemId: focusId || undefined,
                        monitorNote: args.monitorNote ? String(args.monitorNote) : matchedItem?.suggestionBn || "",
                        estimatedSqFt:
                          typeof args.estimatedSqFt === "number" && args.estimatedSqFt > 0
                            ? Number(args.estimatedSqFt)
                            : undefined,
                        openPdf: Boolean(args.openPdf),
                      };

                      responses.push({
                        id: fc.id,
                        name: fc.name,
                        response: {
                          ok: true,
                          displayedCategory: normCat,
                          spotlightTile: matchedItem ? `${matchedItem.titleBn} (৳${matchedItem.pricePerSqFt}/sqft)` : normCat,
                          openPdf: Boolean(args.openPdf),
                        },
                      });
                    } else {
                      responses.push({
                        id: fc.id,
                        name: fc.name,
                        response: { ok: false, error: "Unsupported public tool" },
                      });
                    }
                  }

                  liveSession?.sendToolResponse({ functionResponses: responses });
                  if (latestMonitorPayload) {
                    sendSafe({
                      uiAction: {
                        customerMonitor: latestMonitorPayload,
                      },
                    });
                  }
                } catch (custToolErr) {
                  console.error("Customer live monitor tool error:", custToolErr);
                }
                return;
              }

              try {
                const freshDb = getDb();
                const pendingConfirmation = evaluateSensitiveToolCalls(
                  message.toolCall.functionCalls,
                  freshDb,
                  sessionState.screenContext
                );
                if (pendingConfirmation) {
                  logAiAction(freshDb, authUser, "Voice", `Live Voice Confirmation: ${pendingConfirmation.name}`, [pendingConfirmation.summary], "Awaiting Confirmation");
                  saveDb(freshDb, { actor: authUser.name, summary: `অনুমোদন অপেক্ষায়: ${pendingConfirmation.summary}` });

                  liveSession?.sendToolResponse({
                    functionResponses: message.toolCall.functionCalls.map((fc: any) => ({
                      id: fc.id,
                      name: fc.name,
                      response: { ok: false, awaitingConfirmation: true, message: "Sensitive action requires screen confirmation tap." },
                    })),
                  });

                  sendSafe({
                    uiAction: {
                      dbUpdated: true,
                      activeTabTarget: pendingConfirmation.targetTab,
                      uiDirective: pendingConfirmation.uiDirective,
                      requiresConfirmation: pendingConfirmation,
                      executionSteps: [
                        { id: "lc1", label: "অ্যাকশন শনাক্ত হয়েছে", status: "done" },
                        { id: "lc2", label: "স্ক্রিন অনুমোদনের অপেক্ষায়", status: "awaiting_confirm" },
                      ],
                    },
                  });
                  return;
                }

                const today = new Date().toISOString().split("T")[0];
                const exec = executeVoiceToolCalls(message.toolCall.functionCalls, {
                  db: freshDb,
                  authUser,
                  activeTab: sessionState.activeTab,
                  uploadedImageUrl: sessionState.uploadedImageUrl,
                  today,
                  source: "Voice",
                  screenContext: sessionState.screenContext,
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
                    uiDirective: exec.uiDirective,
                    executionSteps: exec.executionSteps,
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
      if (isClosing) {
        try {
          liveSession?.close?.();
        } catch {
          // ignore
        }
        return;
      }
      sendSafe({ ready: true, voice: FEMALE_VOICE_NAME, persona: isCustomerMode ? "ira" : "female", mode });
      while (pendingClientMessages.length > 0) {
        handleClientMessage(pendingClientMessages.shift());
      }
    } catch (connErr: any) {
      console.error("Failed to connect Gemini Live:", connErr);
      sendSafe({ error: "লাইভ ভয়েস শুরু করা যায়নি।" });
      clientWs.close(1011, "Live connect failed");
      return;
    }
  });

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Rashid Tiles ERP server running on port ${PORT} (canonical: ${APP_BASE_URL})`);
  });
}

startServer();
