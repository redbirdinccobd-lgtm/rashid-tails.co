import React, { useState, useEffect } from "react";
import {
  Plus,
  Download,
  Archive,
  RotateCcw,
  AlertTriangle,
  Copy,
  Check,
  ImagePlus,
  Sparkles,
  Upload,
  Send,
  XCircle,
} from "lucide-react";
import type { ErpModuleProps } from "./ErpModulesPart1";

async function uploadErpPhoto(file: File, authToken: string, prefix: string): Promise<string | null> {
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
// 5. INVENTORY & SUPPLIERS / PURCHASE ORDERS
// ==========================================
export function InventoryAndProcurementPanel({
  adminDb,
  authToken,
  currentUser,
  refreshData,
  initialSubTab = "inventory",
  uiDirective,
}: ErpModuleProps & { initialSubTab?: "inventory" | "procurement" }) {
  const canEditStock = ["Owner", "Manager", "Project Supervisor"].includes(currentUser?.role);
  const canManageOrders = ["Owner", "Manager"].includes(currentUser?.role);

  const [subTab, setSubTab] = useState<"inventory" | "procurement">(initialSubTab);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // New Material state
  const [showMatForm, setShowMatForm] = useState(false);
  const [matName, setMatName] = useState("");
  const [matCategory, setMatCategory] = useState("Tiles");
  const [matSpec, setMatSpec] = useState("600x600mm Grade A");
  const [matUnit, setMatUnit] = useState("Sq. Ft.");
  const [matStock, setMatStock] = useState(500);
  const [matMin, setMatMin] = useState(150);
  const [matCost, setMatCost] = useState(125);

  // Stock Movement state
  const [moveMatId, setMoveMatId] = useState(adminDb.materials?.[0]?.id || "");
  const [moveType, setMoveType] = useState<"Stock In" | "Stock Out" | "Allocation" | "Transfer" | "Damage">("Stock In");
  const [moveQty, setMoveQty] = useState(50);
  const [moveProjId, setMoveProjId] = useState(adminDb.projects?.[0]?.id || "");
  const [moveNote, setMoveNote] = useState("");

  useEffect(() => {
    if (uiDirective?.prefillForm?.module === "inventory") {
      const f = uiDirective.prefillForm.fields || {};
      setSubTab("inventory");
      if (f.materialId) setMoveMatId(String(f.materialId));
      if (f.projectId) setMoveProjId(String(f.projectId));
      if (f.quantity !== undefined) setMoveQty(Number(f.quantity) || 1);
      setMsg({ type: "ok", text: uiDirective.bannerText || "AI দ্বারা স্টক এন্ট্রি ফর্ম প্রস্তুত করা হয়েছে।" });
    }
  }, [uiDirective]);

  // Supplier state
  const [showSupForm, setShowSupForm] = useState(false);
  const [supName, setSupName] = useState("");
  const [supContact, setSupContact] = useState("");
  const [supPhone, setSupPhone] = useState("");
  const [supCategory, setSupCategory] = useState("Tiles & Porcelain");
  const [supAddress, setSupAddress] = useState("Dhaka / Faridpur");

  // PO state
  const [poSupId, setPoSupId] = useState(adminDb.suppliers?.[0]?.id || "");
  const [poMatId, setPoMatId] = useState(adminDb.materials?.[0]?.id || "");
  const [poProjId, setPoProjId] = useState(adminDb.projects?.[0]?.id || "PRJ-001");
  const [poQty, setPoQty] = useState(100);
  const [poPrice, setPoPrice] = useState(120);

  const materials = adminDb.materials || [];
  const movements = adminDb.inventoryMovements || [];
  const suppliers = adminDb.suppliers || [];
  const purchaseOrders = adminDb.purchaseOrders || [];
  const totalStockValue = materials.reduce(
    (acc: number, m: any) => acc + (Number(m.stockQty) || 0) * (Number(m.unitCost) || 0),
    0
  );

  const saveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          name: matName,
          category: matCategory,
          specification: matSpec,
          unit: matUnit,
          stockQty: matStock,
          minStockThreshold: matMin,
          unitCost: matCost,
        }),
      });
      const data = await res.json();
      if (!res.ok) setMsg({ type: "err", text: data.error || "ম্যাটেরিয়াল সেভ হয়নি।" });
      else {
        setMsg({ type: "ok", text: `${data.material.name} (${data.material.id}) স্টকে যুক্ত হয়েছে!` });
        setMatName("");
        setShowMatForm(false);
        await refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const recordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/inventory/move", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          materialId: moveMatId || materials[0]?.id,
          type: moveType,
          qty: moveQty,
          projectId: moveProjId,
          note: moveNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) setMsg({ type: "err", text: data.error || "স্টক আপডেট ব্যর্থ।" });
      else {
        setMsg({ type: "ok", text: `স্টক মুভমেন্ট সম্পন্ন: ${data.movement.type} (${data.movement.qty})` });
        setMoveNote("");
        await refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const saveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          name: supName,
          contactPerson: supContact,
          phone: supPhone,
          category: supCategory,
          address: supAddress,
        }),
      });
      const data = await res.json();
      if (!res.ok) setMsg({ type: "err", text: data.error || "সাপ্লায়ার সেভ হয়নি।" });
      else {
        setMsg({ type: "ok", text: `সাপ্লায়ার ${data.supplier.name} সংরক্ষিত হয়েছে।` });
        setSupName("");
        setSupPhone("");
        setShowSupForm(false);
        await refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const createPo = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          supplierId: poSupId || suppliers[0]?.id,
          materialId: poMatId || materials[0]?.id,
          projectId: poProjId,
          qty: poQty,
          unitPrice: poPrice,
        }),
      });
      const data = await res.json();
      if (!res.ok) setMsg({ type: "err", text: data.error || "PO তৈরি হয়নি।" });
      else {
        setMsg({ type: "ok", text: `ক্রয় আদেশ ${data.purchaseOrder.id} তৈরি হয়েছে!` });
        await refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const updatePoStatus = async (id: string, status: string) => {
    const res = await fetch(`/api/admin/purchase-orders/${encodeURIComponent(id)}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setMsg({ type: "ok", text: status === "Delivered" ? `${id} ডেলিভারি ও অটো স্টক-ইন সম্পন্ন!` : `${id} -> ${status}` });
      await refreshData();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">মালামাল, ইনভেন্টরি ও ক্রয় (Procurement)</h2>
          <p className="text-xs text-[#A7B2C7]">
            মোট ইনভেন্টরি মূল্য: <span className="text-[#D6AE55] font-mono-tabular font-bold">৳ {totalStockValue.toLocaleString()}</span>
          </p>
        </div>
        <div className="flex gap-1.5 bg-[#080E1C] p-1 rounded-xl border border-white/10">
          {[
            { id: "inventory", label: "স্টক ও মুভমেন্ট" },
            { id: "procurement", label: "সাপ্লায়ার ও PO" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as any)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                subTab === t.id ? "bg-[#D6AE55] text-[#080E1C]" : "text-[#A7B2C7] hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className={`p-3 rounded-xl text-xs border ${msg.type === "ok" ? "bg-emerald-950/70 border-emerald-500/40 text-emerald-200" : "bg-red-950/70 border-red-500/40 text-red-200"}`}>
          {msg.text}
        </div>
      )}

      {subTab === "inventory" ? (
        <div className="space-y-4">
          {canEditStock && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowMatForm((s) => !s)}
                className="min-h-[44px] px-4 py-2 bg-[#D6AE55] text-[#080E1C] text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{showMatForm ? "ফর্ম বন্ধ করুন" : "নতুন ম্যাটেরিয়াল যোগ"}</span>
              </button>
            </div>
          )}

          {showMatForm && canEditStock && (
            <form onSubmit={saveMaterial} className="erp-glass-card rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <input type="text" required value={matName} onChange={(e) => setMatName(e.target.value)} placeholder="উপাদানের নাম *" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
              <input type="text" value={matCategory} onChange={(e) => setMatCategory(e.target.value)} placeholder="ক্যাটাগরি (Tiles/Adhesive)" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
              <input type="text" value={matSpec} onChange={(e) => setMatSpec(e.target.value)} placeholder="স্পেসিফিকেশন" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
              <input type="text" value={matUnit} onChange={(e) => setMatUnit(e.target.value)} placeholder="একক (Sq. Ft. / Bag)" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
              <input type="number" min={0} value={matStock} onChange={(e) => setMatStock(Math.max(0, Number(e.target.value) || 0))} placeholder="বর্তমান স্টক" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular" />
              <input type="number" min={0} value={matMin} onChange={(e) => setMatMin(Math.max(0, Number(e.target.value) || 0))} placeholder="সতর্কতা সীমা" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular" />
              <input type="number" min={0} value={matCost} onChange={(e) => setMatCost(Math.max(0, Number(e.target.value) || 0))} placeholder="একক মূল্য (৳)" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular" />
              <button type="submit" disabled={busy} className="min-h-[44px] bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">
                সংরক্ষণ করুন
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {materials.map((m: any) => {
              const isLow = Number(m.stockQty) <= Number(m.minStockThreshold);
              return (
                <div key={m.id} className={`erp-glass-card rounded-2xl p-4 space-y-2 text-xs ${isLow ? "border-amber-500/60" : ""}`}>
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="font-mono-tabular text-[11px] text-[#D6AE55]">{m.id} · {m.category}</div>
                      <h4 className="text-sm font-bold text-white">{m.name}</h4>
                      <div className="text-[11px] text-[#A7B2C7]">{m.specification} · {m.warehouseLocation}</div>
                    </div>
                    {isLow && <span className="px-2 py-0.5 bg-amber-950 text-amber-300 border border-amber-500/40 rounded text-[10px] font-bold">LOW STOCK</span>}
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-white/10 font-mono-tabular">
                    <span className={`text-sm font-bold ${isLow ? "text-amber-300" : "text-emerald-400"}`}>
                      {Number(m.stockQty).toLocaleString()} {m.unit}
                    </span>
                    <span className="text-[#A7B2C7]">৳ {Number(m.unitCost).toLocaleString()} / {m.unit}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {canEditStock && (
              <form onSubmit={recordMovement} className="erp-glass-card rounded-2xl p-5 space-y-3 text-xs">
                <h3 className="text-sm font-bold text-[#D6AE55]">স্টক ইন / আউট / সাইট বরাদ্দ</h3>
                <select value={moveMatId} onChange={(e) => setMoveMatId(e.target.value)} className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white">
                  {materials.map((m: any) => (
                    <option key={m.id} value={m.id}>{m.id} · {m.name} ({m.stockQty} {m.unit})</option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select value={moveType} onChange={(e) => setMoveType(e.target.value as any)} className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white">
                    <option value="Stock In">Stock In (+)</option>
                    <option value="Stock Out">Stock Out (-)</option>
                    <option value="Allocation">Project Allocation (-)</option>
                    <option value="Transfer">Transfer (-)</option>
                    <option value="Damage">Damage / Wastage (-)</option>
                  </select>
                  <input type="number" min={1} value={moveQty} onChange={(e) => setMoveQty(Math.max(1, Number(e.target.value) || 1))} placeholder="পরিমাণ" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular" />
                </div>
                <select value={moveProjId} onChange={(e) => setMoveProjId(e.target.value)} className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white">
                  <option value="">জেনারেল ওয়্যারহাউস</option>
                  {(adminDb.projects || []).map((p: any) => (
                    <option key={p.id} value={p.id}>{p.id} · {p.name}</option>
                  ))}
                </select>
                <input type="text" value={moveNote} onChange={(e) => setMoveNote(e.target.value)} placeholder="নোট (যেমন: Floor 3 কাজ)" className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
                <button type="submit" disabled={busy} className="w-full min-h-[44px] bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">
                  স্টক আপডেট করুন
                </button>
              </form>
            )}

            <div className="erp-glass-card rounded-2xl p-5 space-y-2.5 max-h-[360px] overflow-y-auto text-xs">
              <h3 className="text-sm font-bold text-white">সাম্প্রতিক স্টক মুভমেন্ট লেজার</h3>
              {movements.map((mv: any) => (
                <div key={mv.id} className="flex justify-between items-center bg-[#080E1C] p-3 rounded-xl border border-white/5">
                  <div>
                    <div className="font-semibold text-white">{mv.materialName}</div>
                    <div className="text-[11px] text-[#A7B2C7]">{mv.date} · {mv.projectId || "Store"} · {mv.note}</div>
                  </div>
                  <span className={`font-mono-tabular font-bold ${mv.type === "Stock In" ? "text-emerald-400" : "text-amber-300"}`}>
                    {mv.type === "Stock In" ? "+" : "-"}{mv.qty} ({mv.type})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {canManageOrders && (
              <form onSubmit={createPo} className="erp-glass-card rounded-2xl p-5 space-y-3 text-xs">
                <h3 className="text-sm font-bold text-[#D6AE55]">নতুন ক্রয় আদেশ (Purchase Order)</h3>
                <select value={poSupId} onChange={(e) => setPoSupId(e.target.value)} className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white">
                  {suppliers.map((s: any) => (
                    <option key={s.id} value={s.id}>{s.id} · {s.name}</option>
                  ))}
                </select>
                <select value={poMatId} onChange={(e) => setPoMatId(e.target.value)} className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white">
                  {materials.map((m: any) => (
                    <option key={m.id} value={m.id}>{m.id} · {m.name}</option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-2">
                  <select value={poProjId} onChange={(e) => setPoProjId(e.target.value)} className="min-h-[44px] px-2.5 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white">
                    {(adminDb.projects || []).map((p: any) => (
                      <option key={p.id} value={p.id}>{p.id}</option>
                    ))}
                  </select>
                  <input type="number" min={1} value={poQty} onChange={(e) => setPoQty(Math.max(1, Number(e.target.value) || 1))} placeholder="পরিমাণ" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular" />
                  <input type="number" min={1} value={poPrice} onChange={(e) => setPoPrice(Math.max(1, Number(e.target.value) || 1))} placeholder="দর (৳)" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular" />
                </div>
                <button type="submit" disabled={busy} className="w-full min-h-[44px] bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">
                  অর্ডার নিশ্চিত করুন (৳{(poQty * poPrice).toLocaleString()})
                </button>
              </form>
            )}

            <div className="erp-glass-card rounded-2xl p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">সাপ্লায়ার ডিরেক্টরি ({suppliers.length})</h3>
                {canManageOrders && (
                  <button type="button" onClick={() => setShowSupForm((s) => !s)} className="text-[#D6AE55] font-bold">
                    {showSupForm ? "বন্ধ" : "+ সাপ্লায়ার যোগ"}
                  </button>
                )}
              </div>
              {showSupForm && canManageOrders && (
                <form onSubmit={saveSupplier} className="space-y-2 bg-[#080E1C] p-3 rounded-xl border border-white/10">
                  <input type="text" required value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="সাপ্লায়ার / কোম্পানির নাম *" className="w-full min-h-[40px] px-3 bg-[#121B30] border border-white/15 rounded-lg text-white" />
                  <div className="grid grid-cols-2 gap-2">
                    <input type="text" value={supContact} onChange={(e) => setSupContact(e.target.value)} placeholder="যোগাযোগের ব্যক্তি" className="min-h-[40px] px-3 bg-[#121B30] border border-white/15 rounded-lg text-white" />
                    <input type="tel" value={supPhone} onChange={(e) => setSupPhone(e.target.value)} placeholder="ফোন নম্বর" className="min-h-[40px] px-3 bg-[#121B30] border border-white/15 rounded-lg text-white font-mono-tabular" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input type="text" value={supCategory} onChange={(e) => setSupCategory(e.target.value)} placeholder="পণ্য ক্যাটাগরি" className="min-h-[40px] px-3 bg-[#121B30] border border-white/15 rounded-lg text-white" />
                    <input type="text" value={supAddress} onChange={(e) => setSupAddress(e.target.value)} placeholder="ঠিকানা" className="min-h-[40px] px-3 bg-[#121B30] border border-white/15 rounded-lg text-white" />
                  </div>
                  <button type="submit" disabled={busy} className="w-full min-h-[40px] bg-[#D6AE55] text-[#080E1C] font-bold rounded-lg">সেভ সাপ্লায়ার</button>
                </form>
              )}
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {suppliers.map((s: any) => (
                  <div key={s.id} className="bg-[#080E1C] p-3 rounded-xl border border-white/5 flex justify-between">
                    <div>
                      <div className="font-bold text-white">{s.name}</div>
                      <div className="text-[#A7B2C7]">{s.category} · {s.address}</div>
                    </div>
                    <div className="text-right font-mono-tabular text-[#D6AE55]">{s.phone}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="erp-glass-card rounded-2xl p-5 space-y-2.5 text-xs">
            <h3 className="text-sm font-bold text-white">ক্রয় আদেশসমূহ (Purchase Orders)</h3>
            {purchaseOrders.map((po: any) => (
              <div key={po.id} className="flex flex-wrap justify-between items-center gap-3 bg-[#080E1C] p-3.5 rounded-xl border border-white/10">
                <div>
                  <div className="font-bold text-white">{po.id} · {po.materialName} ({po.qty} একক)</div>
                  <div className="text-[#A7B2C7]">{po.supplierName} · {po.projectId} · {po.date}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-tabular font-bold text-[#D6AE55]">৳ {Number(po.totalAmount).toLocaleString()}</span>
                  {po.status === "Delivered" ? (
                    <span className="px-2.5 py-1 bg-emerald-950 text-emerald-300 border border-emerald-500/40 rounded-lg font-bold">Delivered (Stocked)</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updatePoStatus(po.id, "Delivered")}
                      className="min-h-[38px] px-3 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg"
                    >
                      Mark Delivered (Auto Stock-In)
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 6. FINANCE, INVOICES, PROFITABILITY & QUOTATIONS
// ==========================================
export function FinanceAccountsPanel({
  adminDb,
  authToken,
  currentUser,
  refreshData,
  initialSubTab = "accounts",
}: ErpModuleProps & { initialSubTab?: "accounts" | "invoices" | "profitability" | "quotations" }) {
  const canSeeFinance = ["Owner", "Manager", "Accountant"].includes(currentUser?.role);
  const [subTab, setSubTab] = useState<"accounts" | "invoices" | "profitability" | "quotations">(initialSubTab);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState("");
  const [busy, setBusy] = useState(false);

  // Transaction form
  const [trxProj, setTrxProj] = useState(adminDb.projects?.[0]?.id || "PRJ-001");
  const [trxType, setTrxType] = useState<"Income" | "Expense">("Expense");
  const [trxCat, setTrxCat] = useState("Material Purchase");
  const [trxDesc, setTrxDesc] = useState("");
  const [trxAmount, setTrxAmount] = useState(5000);
  const [trxMethod, setTrxMethod] = useState("Cash");

  // Invoice form
  const [invProj, setInvProj] = useState(adminDb.projects?.[0]?.id || "PRJ-001");
  const [invClient, setInvClient] = useState("");
  const [invTitle, setInvTitle] = useState("Flooring Milestone Bill");
  const [invAmount, setInvAmount] = useState(50000);

  const transactions = adminDb.transactions || [];
  const invoices = adminDb.invoices || [];
  const projects = adminDb.projects || [];
  const quotations = adminDb.quotations || [];

  const totalIn = transactions.filter((t: any) => t.type === "Income").reduce((a: number, t: any) => a + (Number(t.amount) || 0), 0);
  const totalOut = transactions.filter((t: any) => t.type === "Expense").reduce((a: number, t: any) => a + (Number(t.amount) || 0), 0);
  const totalDue = invoices.reduce((a: number, i: any) => a + Math.max(0, (Number(i.amount) || 0) - (Number(i.paidAmount) || 0)), 0);

  const addTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ projectId: trxProj, type: trxType, category: trxCat, description: trxDesc, amount: trxAmount, method: trxMethod }),
      });
      const data = await res.json();
      if (!res.ok) setMsg({ type: "err", text: data.error || "লেনদেন এন্ট্রি ব্যর্থ।" });
      else {
        setMsg({ type: "ok", text: `লেনদেন ${data.transaction.id} সফলভাবে যুক্ত হয়েছে!` });
        setTrxDesc("");
        await refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const createInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ projectId: invProj, clientName: invClient, title: invTitle, amount: invAmount }),
      });
      const data = await res.json();
      if (!res.ok) setMsg({ type: "err", text: data.error || "ইনভয়েস তৈরি হয়নি।" });
      else {
        setMsg({ type: "ok", text: `ইনভয়েস ${data.invoice.id} তৈরি হয়েছে!` });
        setInvClient("");
        await refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const markInvoicePaid = async (inv: any) => {
    const res = await fetch(`/api/admin/invoices/${encodeURIComponent(inv.id)}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ status: "Paid" }),
    });
    if (res.ok) {
      setMsg({ type: "ok", text: `${inv.id} সম্পূর্ণ পরিশোধিত হিসেবে চিহ্নিত হয়েছে।` });
      await refreshData();
    }
  };

  const updateQuotationStatus = async (id: string, status: string) => {
    const res = await fetch("/api/admin/quotations/status", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) await refreshData();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">অ্যাকাউন্টস, ইনভয়েস ও কোটেশন</h2>
          <p className="text-xs text-[#A7B2C7]">ক্যাশ ফ্লো, প্রজেক্ট লাভ-ক্ষতি ও ক্লায়েন্ট প্রাক্কলন</p>
        </div>
        <div className="flex flex-wrap gap-1.5 bg-[#080E1C] p-1 rounded-xl border border-white/10">
          {[
            { id: "accounts", label: "লেজার" },
            { id: "invoices", label: "ইনভয়েস" },
            { id: "profitability", label: "প্রজেক্ট লাভ-ক্ষতি" },
            { id: "quotations", label: "কোটেশন ও রেট" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as any)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold ${
                subTab === t.id ? "bg-[#D6AE55] text-[#080E1C]" : "text-[#A7B2C7] hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className={`p-3 rounded-xl text-xs border ${msg.type === "ok" ? "bg-emerald-950/70 border-emerald-500/40 text-emerald-200" : "bg-red-950/70 border-red-500/40 text-red-200"}`}>
          {msg.text}
        </div>
      )}

      {canSeeFinance && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="erp-glass-card rounded-2xl p-4">
            <div className="text-[#A7B2C7]">মোট আয়</div>
            <div className="text-lg font-bold text-emerald-400 font-mono-tabular mt-1">৳ {totalIn.toLocaleString()}</div>
          </div>
          <div className="erp-glass-card rounded-2xl p-4">
            <div className="text-[#A7B2C7]">মোট ব্যয়</div>
            <div className="text-lg font-bold text-rose-400 font-mono-tabular mt-1">৳ {totalOut.toLocaleString()}</div>
          </div>
          <div className="erp-glass-card rounded-2xl p-4">
            <div className="text-[#A7B2C7]">নিট ক্যাশ ব্যালেন্স</div>
            <div className="text-lg font-bold text-[#D6AE55] font-mono-tabular mt-1">৳ {(totalIn - totalOut).toLocaleString()}</div>
          </div>
          <div className="erp-glass-card rounded-2xl p-4">
            <div className="text-[#A7B2C7]">ক্লায়েন্ট বকেয়া</div>
            <div className="text-lg font-bold text-amber-300 font-mono-tabular mt-1">৳ {totalDue.toLocaleString()}</div>
          </div>
        </div>
      )}

      {subTab === "accounts" && (
        !canSeeFinance ? (
          <div className="erp-glass-card rounded-2xl p-5 text-xs text-[#A7B2C7]">এই রোলের জন্য আর্থিক লেজার সীমাবদ্ধ।</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={addTransaction} className="erp-glass-card rounded-2xl p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#D6AE55]">নতুন আয় / ব্যয় এন্ট্রি</h3>
              <div className="grid grid-cols-2 gap-2">
                <select value={trxType} onChange={(e) => setTrxType(e.target.value as any)} className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white">
                  <option value="Income">Income (+)</option>
                  <option value="Expense">Expense (-)</option>
                </select>
                <select value={trxProj} onChange={(e) => setTrxProj(e.target.value)} className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white">
                  {projects.map((p: any) => (
                    <option key={p.id} value={p.id}>{p.id} · {p.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" value={trxCat} onChange={(e) => setTrxCat(e.target.value)} placeholder="খাত (যেমন: Advance / Material)" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
                <select value={trxMethod} onChange={(e) => setTrxMethod(e.target.value)} className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white">
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="bKash">bKash</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>
              <input type="number" min={1} value={trxAmount} onChange={(e) => setTrxAmount(Math.max(1, Number(e.target.value) || 1))} placeholder="পরিমাণ (৳)" className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular" />
              <input type="text" required value={trxDesc} onChange={(e) => setTrxDesc(e.target.value)} placeholder="লেনদেনের বিবরণ..." className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
              <button type="submit" disabled={busy} className="w-full min-h-[44px] bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">
                লেজারে যুক্ত করুন
              </button>
            </form>

            <div className="erp-glass-card rounded-2xl p-5 space-y-2.5 max-h-[420px] overflow-y-auto text-xs">
              <h3 className="text-sm font-bold text-white">আর্থিক লেনদেন সমূহ</h3>
              {transactions.map((t: any) => (
                <div key={t.id} className="flex justify-between items-center bg-[#080E1C] p-3 rounded-xl border border-white/5">
                  <div>
                    <div className="font-semibold text-white">{t.category} — {t.description}</div>
                    <div className="text-[11px] text-[#A7B2C7]">{t.date} · {t.projectId} · {t.method}</div>
                  </div>
                  <span className={`font-mono-tabular font-bold ${t.type === "Income" ? "text-emerald-400" : "text-rose-400"}`}>
                    {t.type === "Income" ? "+" : "-"} ৳ {Number(t.amount).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )
      )}

      {subTab === "invoices" && (
        !canSeeFinance ? (
          <div className="erp-glass-card rounded-2xl p-5 text-xs text-[#A7B2C7]">ইনভয়েস দেখতে Owner, Manager বা Accountant রোল প্রয়োজন।</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={createInvoice} className="erp-glass-card rounded-2xl p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#D6AE55]">নতুন ক্লায়েন্ট ইনভয়েস</h3>
              <select value={invProj} onChange={(e) => setInvProj(e.target.value)} className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white">
                {projects.map((p: any) => (
                  <option key={p.id} value={p.id}>{p.id} · {p.name}</option>
                ))}
              </select>
              <input type="text" value={invClient} onChange={(e) => setInvClient(e.target.value)} placeholder="ক্লায়েন্টের নাম (খালি রাখলে প্রজেক্ট ক্লায়েন্ট)" className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
              <input type="text" value={invTitle} onChange={(e) => setInvTitle(e.target.value)} placeholder="বিল শিরোনাম" className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
              <input type="number" min={1} value={invAmount} onChange={(e) => setInvAmount(Math.max(1, Number(e.target.value) || 1))} placeholder="বিলের পরিমাণ (৳)" className="w-full min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular" />
              <button type="submit" disabled={busy} className="w-full min-h-[44px] bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">
                ইনভয়েস তৈরি করুন
              </button>
            </form>

            <div className="erp-glass-card rounded-2xl p-5 space-y-2.5 max-h-[420px] overflow-y-auto text-xs">
              <h3 className="text-sm font-bold text-white">ইনভয়েস তালিকা ({invoices.length})</h3>
              {invoices.map((inv: any) => (
                <div key={inv.id} className="bg-[#080E1C] p-3.5 rounded-xl border border-white/10 space-y-2">
                  <div className="flex justify-between font-bold text-white">
                    <span>{inv.id} · {inv.clientName}</span>
                    <span className="font-mono-tabular text-[#D6AE55]">৳ {Number(inv.amount).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center text-[11px] text-[#A7B2C7]">
                    <span>{inv.projectId} · Paid: ৳{Number(inv.paidAmount).toLocaleString()} · Due: {inv.dueDate}</span>
                    {inv.status === "Paid" ? (
                      <span className="text-emerald-400 font-bold">Paid</span>
                    ) : (
                      <button type="button" onClick={() => markInvoicePaid(inv)} className="min-h-[34px] px-2.5 bg-emerald-700 text-white font-bold rounded-lg">
                        Mark Paid
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      )}

      {subTab === "profitability" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {projects.map((p: any) => {
            const pIn = transactions.filter((t: any) => t.projectId === p.id && t.type === "Income").reduce((a: number, t: any) => a + Number(t.amount || 0), 0);
            const pOut = transactions.filter((t: any) => t.projectId === p.id && t.type === "Expense").reduce((a: number, t: any) => a + Number(t.amount || 0), 0);
            const margin = pIn - pOut;
            return (
              <div key={p.id} className="erp-glass-card rounded-2xl p-5 space-y-2">
                <div className="flex justify-between font-bold text-white">
                  <span>{p.id} · {p.name}</span>
                  <span className="text-[#D6AE55] font-mono-tabular">চুক্তি: ৳ {Number(p.contractAmount).toLocaleString()}</span>
                </div>
                {canSeeFinance ? (
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 font-mono-tabular">
                    <div>
                      <div className="text-[10px] text-[#A7B2C7]">জমা (Income)</div>
                      <div className="font-bold text-emerald-400">৳ {pIn.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#A7B2C7]">খরচ (Cost)</div>
                      <div className="font-bold text-rose-400">৳ {pOut.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#A7B2C7]">নিট মার্জিন</div>
                      <div className={`font-bold ${margin >= 0 ? "text-[#D6AE55]" : "text-red-400"}`}>৳ {margin.toLocaleString()}</div>
                    </div>
                  </div>
                ) : (
                  <div className="text-[#A7B2C7]">আর্থিক বিস্তারিত সীমাবদ্ধ</div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {subTab === "quotations" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="erp-glass-card rounded-2xl p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-[#D6AE55]">অফিশিয়াল সার্ভিস রেট কার্ড</h3>
            {(adminDb.rates || []).map((r: any, idx: number) => (
              <div key={idx} className="flex justify-between bg-[#080E1C] p-3 rounded-xl border border-white/5">
                <span className="text-white">{r.category}</span>
                <span className="font-mono-tabular font-bold text-[#D6AE55]">৳ {r.rate} / {r.unit}</span>
              </div>
            ))}
          </div>

          <div className="erp-glass-card rounded-2xl p-5 space-y-2.5 max-h-[460px] overflow-y-auto">
            <h3 className="text-sm font-bold text-white">জমাকৃত কোটেশন ({quotations.length})</h3>
            {quotations.map((q: any) => (
              <div key={q.id} className="bg-[#080E1C] p-3.5 rounded-xl border border-white/10 space-y-2">
                <div className="flex justify-between font-bold text-white">
                  <span>{q.id} · {q.customerName} ({q.buildingName})</span>
                  <span className="font-mono-tabular text-[#D6AE55]">৳ {Number(q.totalAmount).toLocaleString()}</span>
                </div>
                <div className="text-[#A7B2C7]">{q.category} · {q.area} sq ft · Status: <strong className="text-white">{q.status}</strong></div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {canSeeFinance && (
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => updateQuotationStatus(q.id, "Approved")} className="min-h-[34px] px-2.5 bg-emerald-800 text-white rounded-lg font-semibold">Approve</button>
                      <button type="button" onClick={() => updateQuotationStatus(q.id, "Rejected")} className="min-h-[34px] px-2.5 bg-red-900 text-red-100 rounded-lg font-semibold">Reject</button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/q/${q.id}`);
                      setCopiedId(q.id);
                      setTimeout(() => setCopiedId(""), 2000);
                    }}
                    className="text-[#D6AE55] inline-flex items-center gap-1 font-semibold"
                  >
                    {copiedId === q.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === q.id ? "Copied" : "Copy Short Link"}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 7. DOCUMENT MANAGEMENT CENTER (PRIVATE STORAGE + AUTH DOWNLOAD)
// ==========================================
export function DocumentsCenterPanel({
  adminDb,
  authToken,
  currentUser,
  refreshData,
  uiDirective,
}: ErpModuleProps) {
  const canUpload = ["Owner", "Manager", "Accountant", "Project Supervisor"].includes(currentUser?.role);
  const canArchive = ["Owner", "Manager"].includes(currentUser?.role);

  const [folderFilter, setFolderFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    if (uiDirective?.targetTab === "documents" && uiDirective.searchQuery !== undefined && uiDirective.searchQuery !== null) {
      setFolderFilter("All");
      setSearch(uiDirective.searchQuery);
    }
  }, [uiDirective]);

  const [title, setTitle] = useState("");
  const [folderType, setFolderType] = useState("Project");
  const [entityId, setEntityId] = useState(adminDb.projects?.[0]?.id || "PRJ-001");
  const [docType, setDocType] = useState("Blueprint");
  const [tags, setTags] = useState("site, verified");
  const [dataUrl, setDataUrl] = useState("");
  const [selectedFileName, setSelectedFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const docs = (adminDb.documents || []).filter((d: any) => {
    if (Boolean(d.archived) !== showArchived) return false;
    if (folderFilter !== "All" && d.folderType !== folderFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(d.title).toLowerCase().includes(q) ||
      String(d.entityId || d.projectId || "").toLowerCase().includes(q) ||
      (Array.isArray(d.tags) && d.tags.some((t: string) => t.toLowerCase().includes(q)))
    );
  });

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, ""));
    const reader = new FileReader();
    reader.onload = () => setDataUrl(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const uploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          title,
          folderType,
          entityId,
          projectId: folderType === "Project" ? entityId : "",
          type: docType,
          tags,
          dataUrl: dataUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) setMsg({ type: "err", text: data.error || "আপলোড ব্যর্থ হয়েছে।" });
      else {
        setMsg({ type: "ok", text: `সুরক্ষিত ডকুমেন্ট ${data.document.id} সংরক্ষিত হয়েছে!` });
        setTitle("");
        setDataUrl("");
        setSelectedFileName("");
        await refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  const downloadAuthenticatedDoc = async (doc: any) => {
    setMsg(null);
    const res = await fetch(`/api/admin/documents/${encodeURIComponent(doc.id)}/download`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setMsg({ type: "err", text: err.error || "ডাউনলোড করা যায়নি।" });
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = doc.storageFile || `${doc.id}-${doc.title}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleArchive = async (docId: string) => {
    const res = await fetch(`/api/admin/documents/${encodeURIComponent(docId)}/archive`, {
      method: "POST",
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) await refreshData();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">সুরক্ষিত ডকুমেন্ট ভল্ট (Document Center)</h2>
          <p className="text-xs text-[#A7B2C7]">প্রজেক্ট, কর্মী, ক্লায়েন্ট ও ফাইন্যান্স ফোল্ডার · শুধুমাত্র অনুমোদিত ডাউনলোড</p>
        </div>
        <button
          type="button"
          onClick={() => setShowArchived((s) => !s)}
          className="min-h-[40px] px-3.5 py-1.5 bg-[#080E1C] border border-white/15 rounded-xl text-xs text-slate-200"
        >
          {showArchived ? "সক্রিয় ফাইল দেখুন" : "আর্কাইভ দেখুন"}
        </button>
      </div>

      {msg && (
        <div className={`p-3 rounded-xl text-xs border ${msg.type === "ok" ? "bg-emerald-950/70 border-emerald-500/40 text-emerald-200" : "bg-red-950/70 border-red-500/40 text-red-200"}`}>
          {msg.text}
        </div>
      )}

      {/* Folder Pills + Search */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex flex-wrap gap-1.5">
          {["All", "Project", "Employee", "Client", "Supplier", "Finance"].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFolderFilter(f)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border ${
                folderFilter === f ? "bg-[#D6AE55] text-[#080E1C] border-[#D6AE55]" : "bg-[#080E1C] text-[#A7B2C7] border-white/10"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ডকুমেন্ট বা ট্যাগ খুঁজুন..."
          className="min-h-[42px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-xs text-white sm:w-64"
        />
      </div>

      {canUpload && (
        <form onSubmit={uploadDoc} className="erp-glass-card rounded-2xl p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-[#D6AE55]">নতুন প্রাইভেট ডকুমেন্ট আপলোড করুন</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ডকুমেন্ট শিরোনাম *" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
            <select value={folderType} onChange={(e) => setFolderType(e.target.value)} className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white">
              <option value="Project">Project Folder</option>
              <option value="Employee">Employee Folder</option>
              <option value="Client">Client Folder</option>
              <option value="Supplier">Supplier Folder</option>
              <option value="Finance">Finance Folder</option>
            </select>
            <input type="text" value={entityId} onChange={(e) => setEntityId(e.target.value)} placeholder="আইডি (যেমন PRJ-001)" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular" />
            <input type="text" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="ট্যাগ (comma separated)" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="min-h-[44px] px-4 py-2 bg-[#121B30] border border-[#D6AE55]/40 text-white rounded-xl cursor-pointer inline-flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#D6AE55]" />
              <span>{selectedFileName || "ফাইল বাছাই (PDF, JPG, PNG, DOCX, XLSX)"}</span>
              <input type="file" onChange={handleFilePick} className="hidden" />
            </label>
            <button type="submit" disabled={busy} className="min-h-[44px] px-5 py-2 bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">
              {busy ? "সংরক্ষণ হচ্ছে..." : "ভল্টে সংরক্ষণ করুন"}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-2.5 text-xs">
        {docs.map((d: any) => (
          <div key={d.id} className="erp-glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-[#080E1C] text-[#D6AE55] font-bold text-[10px] border border-[#D6AE55]/30">
                  {d.folderType || "Project"}
                </span>
                <span className="font-bold text-white text-sm">{d.title}</span>
              </div>
              <div className="text-[#A7B2C7]">
                {d.id} · {d.entityId || d.projectId} · {d.size} · v{d.version || 1} · {d.uploadDate}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {d.storageFile && (
                <button
                  type="button"
                  onClick={() => downloadAuthenticatedDoc(d)}
                  className="min-h-[40px] px-3.5 bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>ডাউনলোড</span>
                </button>
              )}
              {canArchive && (
                <button
                  type="button"
                  onClick={() => toggleArchive(d.id)}
                  className="min-h-[40px] px-3 bg-[#080E1C] border border-white/15 text-slate-300 rounded-xl inline-flex items-center gap-1"
                >
                  {d.archived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                  <span>{d.archived ? "পুনরুদ্ধার" : "আর্কাইভ"}</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ==========================================
// 8. CLIENT CRM
// ==========================================
export function ClientsCrmPanel({
  adminDb,
  authToken,
  currentUser,
  refreshData,
}: ErpModuleProps) {
  const canEdit = ["Owner", "Manager", "Accountant"].includes(currentUser?.role);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [buildingName, setBuildingName] = useState("");
  const [location, setLocation] = useState("Faridpur");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");

  const customers = adminDb.customers || [];

  const saveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ name, phone, buildingName, location }),
    });
    if (res.ok) {
      setMsg("নতুন ক্লায়েন্ট প্রোফাইল সংরক্ষিত হয়েছে!");
      setName("");
      setPhone("");
      setBuildingName("");
      await refreshData();
    }
  };

  const addNote = async (custId: string) => {
    const note = (noteDrafts[custId] || "").trim();
    if (!note) return;
    const res = await fetch(`/api/admin/customers/${encodeURIComponent(custId)}/note`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ note }),
    });
    if (res.ok) {
      setNoteDrafts((p) => ({ ...p, [custId]: "" }));
      await refreshData();
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white">ক্লায়েন্ট ও কাস্টমার CRM</h2>
        <p className="text-xs text-[#A7B2C7]">গ্রাহক প্রোফাইল, যোগাযোগ নোট ও প্রজেক্ট সংযোগ</p>
      </div>

      {msg && <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-xs">{msg}</div>}

      {canEdit && (
        <form onSubmit={saveClient} className="erp-glass-card rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="গ্রাহকের নাম *" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
          <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="মোবাইল নম্বর *" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular" />
          <input type="text" value={buildingName} onChange={(e) => setBuildingName(e.target.value)} placeholder="ভবনের নাম" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
          <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="লোকেশন" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
          <button type="submit" className="min-h-[44px] bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">ক্লায়েন্ট যোগ</button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {customers.map((c: any) => (
          <div key={c.id} className="erp-glass-card rounded-2xl p-5 space-y-3">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] text-[#D6AE55] font-mono-tabular">{c.id}</div>
                <h3 className="text-base font-bold text-white">{c.name}</h3>
                <div className="text-[#A7B2C7]">{c.buildingName || "Project Client"} · {c.location}</div>
              </div>
              <span className="font-mono-tabular text-sky-300 font-semibold">{c.phone}</span>
            </div>

            {Array.isArray(c.communicationLogs) && c.communicationLogs.length > 0 && (
              <div className="space-y-1.5 bg-[#080E1C] p-3 rounded-xl border border-white/5 max-h-32 overflow-y-auto">
                {c.communicationLogs.map((log: any, idx: number) => (
                  <div key={idx} className="text-[11px]">
                    <span className="text-[#D6AE55] font-mono-tabular">{log.date}:</span>{" "}
                    <span className="text-slate-200">{log.note}</span>
                  </div>
                ))}
              </div>
            )}

            {canEdit && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={noteDrafts[c.id] || ""}
                  onChange={(e) => setNoteDrafts((p) => ({ ...p, [c.id]: e.target.value }))}
                  placeholder="যোগাযোগ / ফলো-আপ নোট লিখুন..."
                  className="flex-1 min-h-[40px] px-3 bg-[#080E1C] border border-white/15 rounded-xl text-white"
                />
                <button type="button" onClick={() => addNote(c.id)} className="min-h-[40px] px-3.5 bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">
                  নোট যোগ
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ==========================================
// 9. QUALITY CONTROL & SITE INSPECTIONS
// ==========================================
export function QualityInspectionPanel({
  adminDb,
  authToken,
  currentUser,
  refreshData,
}: ErpModuleProps) {
  const canInspect = ["Owner", "Manager", "Project Supervisor"].includes(currentUser?.role);
  const [projectId, setProjectId] = useState(adminDb.projects?.[0]?.id || "PRJ-001");
  const [floorNum, setFloorNum] = useState(1);
  const [category, setCategory] = useState("Tiles");
  const [checks, setChecks] = useState([
    { label: "Laser Level Flatness Check", passed: true },
    { label: "Joint Alignment & Epoxy Grouting", passed: true },
    { label: "Hollowness Tap Test", passed: true },
    { label: "Waterproofing & Slope Check", passed: true },
  ]);
  const [defectsFound, setDefectsFound] = useState("None");
  const [correctiveAction, setCorrectiveAction] = useState("Approved for next stage");
  const [photoUrl, setPhotoUrl] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await uploadErpPhoto(file, authToken, "qc");
    if (url) setPhotoUrl(url);
  };

  const submitQc = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/inspections", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ projectId, floorNum, category, checklistItems: checks, defectsFound, correctiveAction, photoUrl }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg(`কোয়ালিটি পরিদর্শন ${data.inspection.id} (${data.inspection.scorePercent}%) সংরক্ষিত হয়েছে!`);
        setPhotoUrl("");
        await refreshData();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white">কোয়ালিটি কন্ট্রোল ও সাইট পরিদর্শন (QC)</h2>
        <p className="text-xs text-[#A7B2C7]">লেজার লেভেল, ইপক্সি গ্রাউটিং এবং হলোনেন্স টেস্ট চেকলিস্ট</p>
      </div>

      {msg && <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-xs">{msg}</div>}

      {canInspect && (
        <form onSubmit={submitQc} className="erp-glass-card rounded-2xl p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#D6AE55]">নতুন সাইট কোয়ালিটি চেক</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white">
              {(adminDb.projects || []).map((p: any) => (
                <option key={p.id} value={p.id}>{p.id} · {p.name}</option>
              ))}
            </select>
            <input type="number" min={1} value={floorNum} onChange={(e) => setFloorNum(Math.max(1, Number(e.target.value) || 1))} placeholder="ফ্লোর" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white font-mono-tabular" />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white">
              <option value="Tiles">Floor & Wall Tiles</option>
              <option value="Marble">Marble Flooring</option>
              <option value="Granite">Granite Staircase</option>
              <option value="Waterproofing">Bathroom Waterproofing</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {checks.map((ck, i) => (
              <label key={ck.label} className="min-h-[44px] flex items-center gap-2.5 bg-[#080E1C] px-3.5 py-2.5 rounded-xl border border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ck.passed}
                  onChange={(e) =>
                    setChecks((prev) => prev.map((it, idx) => (idx === i ? { ...it, passed: e.target.checked } : it)))
                  }
                  className="w-4 h-4 accent-[#D6AE55]"
                />
                <span className="text-white font-medium">{ck.label}</span>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="text" value={defectsFound} onChange={(e) => setDefectsFound(e.target.value)} placeholder="ত্রুটি বা পর্যবেক্ষণ" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
            <input type="text" value={correctiveAction} onChange={(e) => setCorrectiveAction(e.target.value)} placeholder="সংশোধনমূলক পদক্ষেপ" className="min-h-[44px] px-3 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-white" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label className="min-h-[44px] px-3.5 py-2 bg-[#121B30] border border-[#D6AE55]/40 text-white rounded-xl cursor-pointer inline-flex items-center gap-1.5">
                <ImagePlus className="w-4 h-4 text-[#D6AE55]" />
                <span>পরিদর্শনের ছবি তুলুন</span>
                <input type="file" accept="image/*" capture="environment" onChange={handlePhoto} className="hidden" />
              </label>
              {photoUrl && <img src={photoUrl} alt="" className="w-12 h-10 object-cover rounded-lg border border-[#D6AE55]" />}
            </div>
            <button type="submit" disabled={busy} className="min-h-[44px] px-5 py-2 bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl">
              {busy ? "সেভ হচ্ছে..." : "পরিদর্শন রিপোর্ট জমা দিন"}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {(adminDb.inspections || []).map((ins: any) => (
          <div key={ins.id} className="erp-glass-card rounded-2xl p-4 space-y-2.5">
            <div className="flex justify-between items-center font-bold">
              <span className="text-white">{ins.id} · {ins.projectId} Floor {ins.floorNum} ({ins.category})</span>
              <span className={`px-2 py-0.5 rounded font-mono-tabular ${ins.scorePercent >= 85 ? "bg-emerald-950 text-emerald-300" : "bg-amber-950 text-amber-300"}`}>
                {ins.scorePercent}% · {ins.status}
              </span>
            </div>
            <div className="text-[#A7B2C7]">Inspector: {ins.inspector} · {ins.date}</div>
            <div className="text-slate-200">Defects: {ins.defectsFound} · Action: {ins.correctiveAction}</div>
            {ins.photoUrl && <img src={ins.photoUrl} alt={ins.id} className="w-full h-32 object-cover rounded-xl border border-white/10" />}
          </div>
        ))}
      </div>
    </div>
  );
}

// ==========================================
// 10. UNIVERSAL AI AGENT CONTROL CENTER & LIVE WORKSPACE
// ==========================================
interface ControlCenterMessage {
  role: "user" | "assistant";
  text: string;
  actions?: string[];
  activeTabTarget?: string | null;
}

export function AiControlCenterPanel({
  adminDb,
  authToken,
  currentUser,
  refreshData,
  onNavigateTab,
  onOpenPdf,
  onActivateVoice,
  currentScreenTab = "ai",
  screenContext,
  onApplyLiveAction,
}: ErpModuleProps & {
  currentScreenTab?: string;
  screenContext?: any;
  onApplyLiveAction?: (action: any) => Promise<void> | void;
}) {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ControlCenterMessage[]>([
    {
      role: "assistant",
      text: `আসসালামু আলাইকুম ${currentUser?.name || "রশিদ ভাই"}! আমি রশিদ টাইলস AI কন্ট্রোল সেন্টার। আপনার অনুমোদিত ক্ষমতা (${currentUser?.role}) অনুযায়ী প্রজেক্ট, ফ্লোর, স্টক, টাস্ক, ইনভয়েস, কোয়ালিটি চেক, ডকুমেন্ট এবং ক্যাটালগ CMS সরাসরি পরিচালনা করতে পারেন।`,
    },
  ]);
  const [busy, setBusy] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<{
    id: string;
    name: string;
    args: any;
    summary: string;
  } | null>(null);

  const sendCommand = async (customText?: string) => {
    const clean = (customText ?? prompt).trim();
    if (!clean || busy) return;
    if (!customText) setPrompt("");

    const nextHist = [...messages, { role: "user" as const, text: clean }];
    setMessages(nextHist);
    setBusy(true);
    setPendingConfirm(null);

    try {
      const res = await fetch("/api/ai-control-center", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          message: clean,
          history: nextHist.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          activeTab: currentScreenTab,
          screenContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [...prev, { role: "assistant", text: data.error || "কমান্ড প্রসেস করা যায়নি।" }]);
      } else {
        if (data.requiresConfirmation) {
          setPendingConfirm(data.requiresConfirmation);
        }
        if (onApplyLiveAction) {
          await onApplyLiveAction({
            dbUpdated: data.dbUpdated,
            activeTabTarget: data.activeTabTarget,
            pdfExportRequest: data.pdfExportRequest,
            actionsExecuted: data.actionsExecuted,
            uiDirective: data.uiDirective,
            executionSteps: data.executionSteps,
          });
        } else {
          if (data.dbUpdated) await refreshData();
          if (data.pdfExportRequest) {
            onOpenPdf(
              data.pdfExportRequest.section,
              data.pdfExportRequest.title,
              data.pdfExportRequest.summaryNote,
              data.pdfExportRequest.customKpis || data.pdfExportRequest.customColumns || data.pdfExportRequest.customRows
                ? {
                    kpis: data.pdfExportRequest.customKpis,
                    columns: data.pdfExportRequest.customColumns,
                    rows: data.pdfExportRequest.customRows,
                  }
                : undefined
            );
          }
        }
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: data.reply || "কাজ সম্পন্ন হয়েছে।",
            actions: data.actionsExecuted || [],
            activeTabTarget: data.activeTabTarget || null,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", text: "নেটওয়ার্ক সমস্যার কারণে অনুরোধ পাঠানো যায়নি।" }]);
    } finally {
      setBusy(false);
    }
  };

  const confirmSensitiveAction = async () => {
    if (!pendingConfirm || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/ai-control-center", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          confirmedAction: { name: pendingConfirm.name, args: pendingConfirm.args },
          activeTab: currentScreenTab,
          screenContext,
        }),
      });
      const data = await res.json();
      setPendingConfirm(null);
      if (onApplyLiveAction) {
        await onApplyLiveAction({
          dbUpdated: data.dbUpdated,
          activeTabTarget: data.activeTabTarget,
          pdfExportRequest: data.pdfExportRequest,
          actionsExecuted: data.actionsExecuted,
          uiDirective: data.uiDirective,
          executionSteps: data.executionSteps,
        });
      } else if (data.dbUpdated) {
        await refreshData();
      }
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.reply || "অনুমোদিত অ্যাকশন সম্পন্ন হয়েছে।",
          actions: data.actionsExecuted || [],
          activeTabTarget: data.activeTabTarget || null,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const quickCommands = [
    "সব প্রজেক্টের ফ্লোর অগ্রগতি ও লো-স্টক রিপোর্ট দাও",
    "PRJ-001 এর জন্য ইপক্সি গ্রাউটিং পরীক্ষা করার একটি Urgent টাস্ক তৈরি করো",
    "ডকুমেন্ট ভল্ট থেকে প্রজেক্ট ডকুমেন্টগুলো দেখাও",
    "সকল প্রজেক্টের একটি সামারি PDF রিপোর্ট তৈরি করো",
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#D6AE55]" />
            <span>AI কন্ট্রোল সেন্টার ও লাইভ ওয়ার্কস্পেস</span>
          </h2>
          <p className="text-xs text-[#A7B2C7]">টুল-কলিং অটোমেশন, কনফার্মেশন গার্ড ও রিয়েল-টাইম অ্যাকশন লগ</p>
        </div>
        <button
          type="button"
          onClick={onActivateVoice}
          className="min-h-[44px] px-4 py-2 bg-gradient-to-r from-[#0F3556] to-[#124B64] border border-sky-400/50 text-white text-xs font-bold rounded-xl"
        >
          ইরা লাইভ ভয়েস চালু করুন
        </button>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {quickCommands.map((qc) => (
          <button
            key={qc}
            type="button"
            disabled={busy}
            onClick={() => sendCommand(qc)}
            className="min-h-[38px] px-3 py-1.5 bg-[#121B30] hover:bg-[#192644] border border-[#D6AE55]/30 text-[11px] text-[#F4F6FA] rounded-xl text-left"
          >
            {qc}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Live Control Chat */}
        <div className="lg:col-span-2 erp-glass-card rounded-2xl flex flex-col h-[500px]">
          <div className="p-4 border-b border-white/10 flex items-center justify-between text-xs">
            <span className="font-bold text-[#D6AE55]">AI কমান্ড টার্মিনাল · Active User: {currentUser?.name}</span>
            <span className="text-[#A7B2C7] font-mono-tabular">Role: {currentUser?.role}</span>
          </div>

          <div className="flex-1 p-4 overflow-y-auto space-y-3">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] p-3.5 rounded-2xl text-xs leading-relaxed space-y-2 ${
                    m.role === "user"
                      ? "bg-[#D6AE55] text-[#080E1C] font-semibold"
                      : "bg-[#080E1C] text-slate-200 border border-white/10"
                  }`}
                >
                  <div className="whitespace-pre-wrap">{m.text}</div>
                  {m.actions && m.actions.length > 0 && (
                    <div className="pt-1.5 border-t border-white/10 space-y-1 text-[11px] text-emerald-300">
                      {m.actions.map((a, i) => (
                        <div key={i}>✓ {a}</div>
                      ))}
                    </div>
                  )}
                  {m.activeTabTarget && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab(m.activeTabTarget!)}
                      className="mt-1 px-2.5 py-1 bg-[#121B30] border border-[#D6AE55]/40 text-[#D6AE55] rounded-lg text-[11px] font-bold"
                    >
                      স্ক্রিন দেখুন ({m.activeTabTarget})
                    </button>
                  )}
                </div>
              </div>
            ))}

            {pendingConfirm && (
              <div className="p-4 rounded-2xl bg-amber-950/60 border border-amber-500/50 space-y-3 text-xs">
                <div className="font-bold text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  <span>গুরুত্বপূর্ণ অ্যাকশন অনুমোদন (Confirmation Guard)</span>
                </div>
                <p className="text-amber-100">{pendingConfirm.summary}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={confirmSensitiveAction}
                    className="min-h-[40px] px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl"
                  >
                    অনুমোদন ও সম্পন্ন করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingConfirm(null)}
                    className="min-h-[40px] px-4 bg-[#080E1C] text-slate-300 rounded-xl border border-white/15 inline-flex items-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>বাতিল</span>
                  </button>
                </div>
              </div>
            )}

            {busy && <div className="text-xs text-[#D6AE55]">AI কমান্ড যাচাই ও কার্যকর হচ্ছে...</div>}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendCommand();
            }}
            className="p-3 border-t border-white/10 flex gap-2"
          >
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="নির্দেশ লিখুন (যেমন: PRJ-001 Floor 2 তে 1200 sq ft আপডেট করো)..."
              className="flex-1 min-h-[44px] px-3.5 py-2 bg-[#080E1C] border border-white/15 rounded-xl text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-4 bg-[#D6AE55] text-[#080E1C] font-bold rounded-xl inline-flex items-center gap-1.5 text-xs"
            >
              <Send className="w-4 h-4" />
              <span>চালান</span>
            </button>
          </form>
        </div>

        {/* Live AI Action Logs */}
        <div className="erp-glass-card rounded-2xl p-4 flex flex-col h-[500px]">
          <h3 className="text-sm font-bold text-white pb-3 border-b border-white/10">সাম্প্রতিক AI অ্যাকশন মনিটর</h3>
          <div className="flex-1 overflow-y-auto space-y-2.5 pt-3 text-xs">
            {(adminDb.aiActionLogs || []).length === 0 ? (
              <p className="text-[#A7B2C7]">এখনো কোনো টুল-ভিত্তিক AI অ্যাকশন রেকর্ড হয়নি।</p>
            ) : (
              (adminDb.aiActionLogs || []).map((log: any) => (
                <div key={log.id} className="bg-[#080E1C] p-3 rounded-xl border border-white/10 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-[#D6AE55] text-[11px]">{log.source} · {log.status}</span>
                    <span className="font-mono-tabular text-[10px] text-[#A7B2C7]">{log.timestamp}</span>
                  </div>
                  <div className="text-slate-200 font-medium">{log.prompt}</div>
                  {Array.isArray(log.actionsExecuted) && log.actionsExecuted.length > 0 && (
                    <div className="text-[11px] text-emerald-300">{log.actionsExecuted.join(" · ")}</div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
