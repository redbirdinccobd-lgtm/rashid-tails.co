import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  initializeFirestore,
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  collection,
  query,
  where,
  limit,
  writeBatch,
  serverTimestamp,
  type Firestore,
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

let dbInstance: Firestore;
try {
  dbInstance = initializeFirestore(
    app,
    {
      experimentalForceLongPolling: true,
      experimentalLongPollingOptions: { timeoutSeconds: 10 },
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}
export const db: Firestore = dbInstance;

export const ADMIN_EMAIL = "rdiswk3@gmail.com";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();

export { onAuthStateChanged, type FirebaseUser };

function sanitizeId(raw: string, fallbackPrefix = "DOC"): string {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 120);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

function clampStr(val: unknown, fallback: string, minLen: number, maxLen: number): string {
  const trimmed = String(val ?? "").trim();
  const base = trimmed.length >= minLen ? trimmed : fallback;
  return base.slice(0, maxLen);
}

function clampNum(val: unknown, fallback: number, min: number, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function isFirebaseAdminUser(user: FirebaseUser | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

export async function ensureCloudUserProfile(user: FirebaseUser): Promise<void> {
  if (!user.emailVerified) return;
  const userPath = `users/${user.uid}`;
  try {
    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: sanitizeId(user.uid, "USER"),
        displayName: clampStr(user.displayName || user.email?.split("@")[0], "Client User", 1, 120),
        role: "Customer",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (user.photoURL && user.photoURL.length <= 500) {
        payload.photoUrl = user.photoURL;
      }
      await setDoc(userRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  const privatePath = `users/${user.uid}/private/info`;
  try {
    const privateRef = doc(db, "users", user.uid, "private", "info");
    const privSnap = await getDoc(privateRef);
    if (!privSnap.exists()) {
      await setDoc(privateRef, {
        uid: sanitizeId(user.uid, "USER"),
        email: clampStr(user.email, "client@rashidtiles.com", 3, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export async function signInWithGoogle(): Promise<FirebaseUser> {
  const result = await signInWithPopup(auth, googleProvider);
  if (result.user) {
    await ensureCloudUserProfile(result.user);
  }
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export interface CloudQuotationInput {
  id: string;
  customerName: string;
  phone: string;
  buildingName?: string;
  location?: string;
  buildingType?: string;
  floors?: number;
  category?: string;
  area?: number;
  materials?: string;
  standardRatePerSqFt?: number;
  customRatePerSqFt?: number | string | null;
  unitRate?: number;
  totalAmount?: number;
  estimatedAmount?: number;
  requirements?: string;
  status?: string;
}

export async function saveQuotationAndCustomerToCloud(
  user: FirebaseUser,
  input: CloudQuotationInput
): Promise<{ quotationId: string; customerId: string }> {
  if (!user.emailVerified) {
    throw new Error("Verified Google account required to save to cloud.");
  }

  const quotationId = sanitizeId(input.id || `QT-${Date.now()}`, "QT");
  const phoneNormalized = clampStr(input.phone, "01700000000", 6, 30);
  const phoneKey = sanitizeId(phoneNormalized.replace(/[^0-9a-zA-Z]/g, ""), "PHONE");
  const customerId = sanitizeId(`CUST_${user.uid.slice(0, 12)}_${phoneKey}`, "CUST");

  const customerRef = doc(db, "customers", customerId);
  const quotationRef = doc(db, "quotations", quotationId);

  let existingCustomerCreatedAt: unknown = null;
  try {
    const custSnap = await getDoc(customerRef);
    if (custSnap.exists()) {
      existingCustomerCreatedAt = custSnap.data().createdAt;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `customers/${customerId}`);
  }

  let existingQuotationCreatedAt: unknown = null;
  try {
    const quotSnap = await getDoc(quotationRef);
    if (quotSnap.exists()) {
      existingQuotationCreatedAt = quotSnap.data().createdAt;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `quotations/${quotationId}`);
  }

  const batch = writeBatch(db);

  if (!existingCustomerCreatedAt) {
    batch.set(customerRef, {
      id: customerId,
      ownerUid: sanitizeId(user.uid, "USER"),
      name: clampStr(input.customerName, "Valued Client", 1, 120),
      phone: phoneNormalized,
      buildingName: clampStr(input.buildingName, "New Building Project", 1, 160),
      location: clampStr(input.location, "Ambikapur, Faridpur", 1, 240),
      totalProjects: 1,
      status: "Active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(customerRef, {
      name: clampStr(input.customerName, "Valued Client", 1, 120),
      phone: phoneNormalized,
      buildingName: clampStr(input.buildingName, "New Building Project", 1, 160),
      location: clampStr(input.location, "Ambikapur, Faridpur", 1, 240),
      updatedAt: serverTimestamp(),
    });
  }

  const area = clampNum(input.area, 1000, 1, 10000000);
  const standardRatePerSqFt = clampNum(input.standardRatePerSqFt, 120, 0, 100000);
  const rawCustom =
    input.customRatePerSqFt !== undefined &&
    input.customRatePerSqFt !== null &&
    input.customRatePerSqFt !== ""
      ? Number(input.customRatePerSqFt)
      : null;
  const customRateValid =
    rawCustom !== null && Number.isFinite(rawCustom) && rawCustom >= 0 && rawCustom <= 100000
      ? rawCustom
      : null;
  const unitRate = clampNum(
    input.unitRate ?? customRateValid ?? standardRatePerSqFt,
    standardRatePerSqFt,
    0,
    100000
  );
  const totalAmount = clampNum(
    input.totalAmount ?? input.estimatedAmount ?? area * unitRate,
    area * unitRate,
    0,
    1000000000
  );

  const quotationPayload: Record<string, unknown> = {
    id: quotationId,
    ownerUid: sanitizeId(user.uid, "USER"),
    customerId,
    customerName: clampStr(input.customerName, "Valued Client", 1, 120),
    phone: phoneNormalized,
    buildingName: clampStr(input.buildingName, "New Building Project", 1, 160),
    location: clampStr(input.location, "Ambikapur, Faridpur", 1, 240),
    buildingType: input.buildingType === "Commercial" ? "Commercial" : "Residential",
    floors: clampNum(input.floors, 1, 1, 100),
    category: clampStr(input.category, "Floor Tiles Installation", 1, 120),
    area,
    materials: clampStr(input.materials, "Porcelain 600x600", 0, 200),
    standardRatePerSqFt,
    unitRate,
    totalAmount,
    status: "Pending",
    createdAt: existingQuotationCreatedAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (customRateValid !== null) {
    quotationPayload.customRatePerSqFt = customRateValid;
  }
  const reqText = String(input.requirements || "").trim().slice(0, 1000);
  if (reqText.length > 0) {
    quotationPayload.requirements = reqText;
  }

  if (!existingQuotationCreatedAt) {
    batch.set(quotationRef, quotationPayload);
  } else {
    const {
      id: _id,
      ownerUid: _owner,
      customerId: _cid,
      createdAt: _ca,
      customerName: _cn,
      phone: _ph,
      buildingName: _bn,
      location: _loc,
      buildingType: _bt,
      floors: _fl,
      category: _cat,
      standardRatePerSqFt: _sr,
      ...updatableFields
    } = quotationPayload;
    batch.update(quotationRef, updatableFields);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `quotations/${quotationId}`);
  }

  return { quotationId, customerId };
}

export async function fetchMyCloudQuotations(user: FirebaseUser): Promise<any[]> {
  if (!user.emailVerified) return [];
  const path = "quotations";
  try {
    const q = query(
      collection(db, path),
      where("ownerUid", "==", user.uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncAdminRecordsToCloud(
  user: FirebaseUser,
  adminDb: any
): Promise<{
  customersCount: number;
  quotationsCount: number;
  projectsCount: number;
  catalogCount: number;
}> {
  if (!isFirebaseAdminUser(user)) {
    throw new Error(`Admin sync requires signing in with ${ADMIN_EMAIL}`);
  }

  const batch = writeBatch(db);
  let customersCount = 0;
  let quotationsCount = 0;
  let projectsCount = 0;
  let catalogCount = 0;

  // Map existing doc IDs & createdAt timestamps so updates never fail createdAt immutability
  const existingMap = async (colName: string) => {
    const out = new Map<string, unknown>();
    try {
      const snap = await getDocs(query(collection(db, colName), limit(100)));
      snap.forEach((docSnap) => out.set(docSnap.id, docSnap.data().createdAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
    return out;
  };

  const [existingCustomers, existingQuotations, existingProjects, existingCatalog] =
    await Promise.all([
      existingMap("customers"),
      existingMap("quotations"),
      existingMap("projects"),
      existingMap("catalog"),
    ]);

  const ownerUid = sanitizeId(user.uid, "ADMIN");
  const syncedCustomerIds = new Set<string>();

  // 1. Sync customers from quotations + adminDb.customers
  const customerList: any[] = Array.isArray(adminDb?.customers) ? adminDb.customers : [];
  for (const c of customerList.slice(0, 40)) {
    const custId = sanitizeId(c.id || `CUST_${c.phone || customersCount}`, "CUST");
    if (syncedCustomerIds.has(custId)) continue;
    syncedCustomerIds.add(custId);

    const prevCreated = existingCustomers.get(custId);
    const custRef = doc(db, "customers", custId);
    const payload = {
      id: custId,
      ownerUid,
      name: clampStr(c.name, "Client", 1, 120),
      phone: clampStr(c.phone, "01700000000", 6, 30),
      buildingName: clampStr(c.buildingName || c.lastBuildingName, "Building Project", 1, 160),
      location: clampStr(c.location, "Faridpur, Bangladesh", 1, 240),
      totalProjects: clampNum(c.totalProjects, 1, 0, 1000),
      status: ["Active", "Completed", "Archived"].includes(c.status) ? c.status : "Active",
      createdAt: prevCreated || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(custRef, payload);
    customersCount++;
  }

  // 2. Sync quotations (ensuring referenced customer exists in same batch or Firestore)
  const quotationList: any[] = Array.isArray(adminDb?.quotations) ? adminDb.quotations : [];
  for (const qItem of quotationList.slice(0, 40)) {
    const quotId = sanitizeId(qItem.id || `QT_${quotationsCount + 1}`, "QT");
    const custId = sanitizeId(
      qItem.customerId || `CUST_${String(qItem.phone || quotId).replace(/[^0-9a-zA-Z]/g, "")}`,
      "CUST"
    );

    if (!syncedCustomerIds.has(custId) && !existingCustomers.has(custId)) {
      syncedCustomerIds.add(custId);
      batch.set(doc(db, "customers", custId), {
        id: custId,
        ownerUid,
        name: clampStr(qItem.customerName, "Client", 1, 120),
        phone: clampStr(qItem.phone, "01700000000", 6, 30),
        buildingName: clampStr(qItem.buildingName, "Building Project", 1, 160),
        location: clampStr(qItem.location, "Faridpur, Bangladesh", 1, 240),
        totalProjects: 1,
        status: "Active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      customersCount++;
    }

    const area = clampNum(qItem.area, 1000, 1, 10000000);
    const stdRate = clampNum(qItem.standardRatePerSqFt ?? qItem.unitRate, 120, 0, 100000);
    const unitRate = clampNum(qItem.unitRate, stdRate, 0, 100000);
    const totalAmount = clampNum(qItem.totalAmount ?? area * unitRate, area * unitRate, 0, 1000000000);
    const validStatus = ["Pending", "Approved", "Converted", "Rejected"].includes(qItem.status)
      ? qItem.status
      : "Pending";

    const quotPayload: Record<string, unknown> = {
      id: quotId,
      ownerUid,
      customerId: custId,
      customerName: clampStr(qItem.customerName, "Client", 1, 120),
      phone: clampStr(qItem.phone, "01700000000", 6, 30),
      buildingName: clampStr(qItem.buildingName, "Building Project", 1, 160),
      location: clampStr(qItem.location, "Faridpur, Bangladesh", 1, 240),
      buildingType: qItem.buildingType === "Commercial" ? "Commercial" : "Residential",
      floors: clampNum(qItem.floors, 1, 1, 100),
      category: clampStr(qItem.category, "Floor Tiles Installation", 1, 120),
      area,
      materials: clampStr(qItem.materials, "Porcelain 600x600", 0, 200),
      standardRatePerSqFt: stdRate,
      unitRate,
      totalAmount,
      status: validStatus,
      createdAt: existingQuotations.get(quotId) || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const customNum = Number(qItem.customRatePerSqFt);
    if (
      qItem.customRatePerSqFt !== null &&
      qItem.customRatePerSqFt !== undefined &&
      qItem.customRatePerSqFt !== "" &&
      Number.isFinite(customNum) &&
      customNum >= 0 &&
      customNum <= 100000
    ) {
      quotPayload.customRatePerSqFt = customNum;
    }
    const reqNote = String(qItem.requirements || "").trim().slice(0, 1000);
    if (reqNote.length > 0) {
      quotPayload.requirements = reqNote;
    }

    batch.set(doc(db, "quotations", quotId), quotPayload);
    quotationsCount++;
  }

  // 3. Sync projects
  const projectList: any[] = Array.isArray(adminDb?.projects) ? adminDb.projects : [];
  for (const pItem of projectList.slice(0, 40)) {
    const projId = sanitizeId(pItem.id || `PRJ_${projectsCount + 1}`, "PRJ");
    const validStatus = ["Planning", "In Progress", "Completed", "On Hold"].includes(pItem.status)
      ? pItem.status
      : "In Progress";

    const projPayload: Record<string, unknown> = {
      id: projId,
      ownerUid,
      name: clampStr(pItem.name, "Flooring Project", 1, 200),
      clientName: clampStr(pItem.clientName || pItem.client, "Rashid Tiles Client", 1, 120),
      address: clampStr(pItem.address, "Faridpur, Bangladesh", 1, 240),
      floorsCount: clampNum(Array.isArray(pItem.floors) ? pItem.floors.length : pItem.floorsCount, 1, 1, 100),
      contractedArea: clampNum(pItem.contractedArea, 1000, 1, 10000000),
      contractAmount: clampNum(pItem.contractAmount, 0, 0, 1000000000),
      status: validStatus,
      createdAt: existingProjects.get(projId) || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const phoneStr = String(pItem.clientPhone || "").trim().slice(0, 30);
    if (phoneStr.length > 0) {
      projPayload.clientPhone = phoneStr;
    }

    batch.set(doc(db, "projects", projId), projPayload);
    projectsCount++;
  }

  // 4. Sync catalog items
  const catalogList: any[] = Array.isArray(adminDb?.catalog) ? adminDb.catalog : [];
  for (const cItem of catalogList.slice(0, 50)) {
    const itemId = sanitizeId(cItem.id || `CAT_${catalogCount + 1}`, "CAT");
    const catPayload: Record<string, unknown> = {
      id: itemId,
      titleBn: clampStr(cItem.titleBn || cItem.titleEn, "টাইলস ডিজাইন", 1, 200),
      category: clampStr(cItem.category, "Flooring", 1, 80),
      pricePerSqFt: clampNum(cItem.pricePerSqFt, 150, 0, 100000),
      featured: Boolean(cItem.featured),
      createdAt: existingCatalog.get(itemId) || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const titleEn = String(cItem.titleEn || "").trim().slice(0, 200);
    if (titleEn) catPayload.titleEn = titleEn;
    const imgUrl = String(cItem.imageUrl || "").trim();
    if (imgUrl && imgUrl.length <= 500) catPayload.imageUrl = imgUrl;
    const suggestionBn = String(cItem.suggestionBn || "").trim().slice(0, 1200);
    if (suggestionBn) catPayload.suggestionBn = suggestionBn;

    batch.set(doc(db, "catalog", itemId), catPayload);
    catalogCount++;
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, "admin-sync-batch");
  }

  return { customersCount, quotationsCount, projectsCount, catalogCount };
}
