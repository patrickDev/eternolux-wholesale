"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Toast, type ToastState, ConfirmModal, type ConfirmState } from "@/lib/admin-ui";

const INK = "#1C1612", CREAM = "#FAF7F2", CARD = "#FFFFFF", BORDER = "#E2D9CE";
const MUTED = "#8A7968", GOLD = "#A07840", RED = "#C41230", GREEN = "#1B6B3A";

const card: React.CSSProperties = { background: CARD, border: `1px solid ${BORDER}`, borderRadius: 4, boxShadow: "0 2px 8px rgba(28,22,18,.07)" };
const lbl: React.CSSProperties = { display: "block", fontSize: 9, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: GOLD, marginBottom: 6 };
const inp: React.CSSProperties = { border: `1px solid ${BORDER}`, borderRadius: 3, padding: "8px 12px", fontSize: 13, width: "100%", fontFamily: "inherit", background: CREAM, color: INK };
const sel: React.CSSProperties = { ...inp, cursor: "pointer" };
const btnP: React.CSSProperties = { background: RED, color: "#fff", padding: "9px 20px", borderRadius: 3, fontWeight: 700, fontSize: 11, letterSpacing: "0.1em", cursor: "pointer", border: "none", fontFamily: "inherit", textTransform: "uppercase" as const };
const btnG: React.CSSProperties = { background: "transparent", color: INK, padding: "7px 14px", borderRadius: 3, fontWeight: 600, fontSize: 11, cursor: "pointer", border: `1px solid ${BORDER}`, fontFamily: "inherit" };
const th: React.CSSProperties = { fontWeight: 700, fontSize: 9, textTransform: "uppercase", letterSpacing: "0.12em", color: GOLD };

const STATUSES = ["draft", "sent", "confirmed", "received", "cancelled"];
const statusColor = (s: string) => ({
  draft: { color: MUTED, bg: "#F5F2EE", border: BORDER },
  sent: { color: "#5B6FA6", bg: "#EEF1F9", border: "#C0CAE4" },
  confirmed: { color: GOLD, bg: "#F7F0E6", border: "#E2C98A" },
  received: { color: GREEN, bg: "#E4F0E9", border: "#B8D9C4" },
  cancelled: { color: RED, bg: "#FAEAEC", border: "#F0C0C8" },
}[s] ?? { color: MUTED, bg: CREAM, border: BORDER });

type Product = { id: string; name: string };
type PFItem = { productId: string; productName: string; quantity: string; unitPrice: string };
type PFForm = { id: string; supplierName: string; status: string; expectedDate: string; currency: string; notes: string; items: PFItem[] };
type Proforma = { id: string; supplierName: string; status: string; expectedDate?: string; currency: string; notes?: string; createdAt: number; items: { id: string; productName: string; quantity: number; unitPrice: number }[] };

const emptyItem = (): PFItem => ({ productId: "", productName: "", quantity: "", unitPrice: "" });
const emptyForm = (): PFForm => ({ id: "", supplierName: "", status: "draft", expectedDate: "", currency: "USD", notes: "", items: [emptyItem()] });

const total = (pf: Proforma) => pf.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
const money = (n: number) => "$" + n.toFixed(2);

export function ProformaManager() {
  const { getToken } = useAuth();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;

  const [proformas, setProformas] = useState<Proforma[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState<PFForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);

  const headers = useCallback(async () => {
    const t = await tokenRef.current();
    return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pfRes, prodRes] = await Promise.all([
        fetch("/api/admin/sourcing/proformas", { headers: await headers() }),
        fetch("/api/admin/sourcing/products", { headers: await headers() }),
      ]);
      if (!pfRes.ok) throw new Error((await pfRes.json().catch(() => ({}))).error ?? pfRes.statusText);
      if (!prodRes.ok) throw new Error((await prodRes.json().catch(() => ({}))).error ?? prodRes.statusText);
      setProformas(await pfRes.json());
      setProducts(await prodRes.json());
    } catch (e: any) {
      setToast({ msg: e.message ?? "Failed to load proformas", type: "error" });
    } finally { setLoading(false); }
  }, [headers]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!form || !form.supplierName) return;
    setSaving(true);
    try {
      const body = {
        ...form,
        items: form.items.filter(i => i.productName).map(i => ({
          productId: i.productId || null, productName: i.productName,
          quantity: +i.quantity || 0, unitPrice: +i.unitPrice || 0,
        })),
      };
      if (form.id) {
        const res = await fetch(`/api/admin/sourcing/proformas/${form.id}`, { method: "PUT", headers: await headers(), body: JSON.stringify(body) });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
        const updated = await res.json();
        setProformas(ps => ps.map(p => p.id === form.id ? updated : p));
      } else {
        const res = await fetch("/api/admin/sourcing/proformas", { method: "POST", headers: await headers(), body: JSON.stringify(body) });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
        const created = await res.json();
        setProformas(ps => [created, ...ps]);
      }
      setForm(null);
      setToast({ msg: "Proforma saved.", type: "success" });
    } catch (e: any) {
      setToast({ msg: e.message ?? "Failed to save proforma", type: "error" });
    } finally { setSaving(false); }
  };

  const del = (id: string) => {
    setConfirmState({
      title: "Delete proforma?",
      msg: "This proforma and all its line items will be permanently deleted. This cannot be undone.",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/sourcing/proformas/${id}`, { method: "DELETE", headers: await headers() });
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
          setProformas(ps => ps.filter(p => p.id !== id));
          setToast({ msg: "Proforma deleted.", type: "success" });
        } catch (e: any) {
          setToast({ msg: e.message ?? "Failed to delete proforma", type: "error" });
        }
      },
    });
  };

  const openEdit = (pf: Proforma) => setForm({
    id: pf.id, supplierName: pf.supplierName, status: pf.status,
    expectedDate: pf.expectedDate ?? "", currency: pf.currency, notes: pf.notes ?? "",
    items: pf.items.length > 0
      ? pf.items.map(i => ({ productId: "", productName: i.productName, quantity: String(i.quantity), unitPrice: String(i.unitPrice) }))
      : [emptyItem()],
  });

  const setItem = (i: number, patch: Partial<PFItem>) =>
    setForm(f => f ? { ...f, items: f.items.map((it, j) => j === i ? { ...it, ...patch } : it) } : f);

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "60vh", background: CREAM }}>
      <span style={{ fontSize: 9, letterSpacing: "0.2em", textTransform: "uppercase", color: GOLD, fontWeight: 700 }}>Loading…</span>
    </div>
  );

  return (
    <div style={{ background: CREAM, minHeight: "100vh" }}>
      <Toast toast={toast} onClose={() => setToast(null)} />
      <ConfirmModal state={confirmState} onClose={() => setConfirmState(null)} />
      <div className="sc-page">
        <header style={{ borderBottom: `1px solid ${BORDER}`, marginBottom: 36, padding: "36px 0 28px", display: "flex", alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
          <div>
            <span style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontWeight: 600, fontSize: 36, letterSpacing: 1, color: INK }}>Proformas</span>
            <p style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 15, color: MUTED, fontStyle: "italic", margin: "6px 0 0" }}>Purchase orders &amp; supplier proforma invoices</p>
          </div>
          <button style={btnP} onClick={() => setForm(emptyForm())}>+ New Proforma</button>
        </header>

        {/* Form */}
        {form && (
          <div style={{ ...card, padding: "28px 32px", marginBottom: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <span style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 22, fontWeight: 600, color: INK }}>
                {form.id ? "Edit Proforma" : "New Proforma"}
              </span>
              <button style={btnG} onClick={() => setForm(null)}>✕ Close</button>
            </div>
            <div className="sc-form-grid" style={{ marginBottom: 20 }}>
              <div>
                <label style={lbl}>Supplier name *</label>
                <input value={form.supplierName} onChange={e => setForm(f => f ? { ...f, supplierName: e.target.value } : f)} style={inp} placeholder="e.g. DHgate — Ali Store" />
              </div>
              <div>
                <label style={lbl}>Status</label>
                <select value={form.status} onChange={e => setForm(f => f ? { ...f, status: e.target.value } : f)} style={sel}>
                  {STATUSES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                </select>
              </div>
              <div>
                <label style={lbl}>Expected delivery</label>
                <input type="date" value={form.expectedDate} onChange={e => setForm(f => f ? { ...f, expectedDate: e.target.value } : f)} style={inp} />
              </div>
              <div>
                <label style={lbl}>Currency</label>
                <select value={form.currency} onChange={e => setForm(f => f ? { ...f, currency: e.target.value } : f)} style={sel}>
                  {["USD", "EUR", "GBP", "AED", "CNY"].map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div style={{ marginBottom: 24 }}>
              <label style={lbl}>Notes</label>
              <input value={form.notes} onChange={e => setForm(f => f ? { ...f, notes: e.target.value } : f)} style={inp} placeholder="Optional" />
            </div>

            {/* Line items */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <span style={{ ...lbl, margin: 0 }}>Line Items</span>
                <button style={btnG} onClick={() => setForm(f => f ? { ...f, items: [...f.items, emptyItem()] } : f)}>+ Add row</button>
              </div>
              {form.items.map((item, i) => (
                <div key={i} style={{ background: CREAM, border: `1px solid ${BORDER}`, borderRadius: 3, padding: 14, marginBottom: 8 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr auto", gap: 10, alignItems: "end" }}>
                    <div>
                      <label style={lbl}>Product</label>
                      <select value={item.productId} onChange={e => {
                        const p = products.find(p => p.id === e.target.value);
                        setItem(i, { productId: e.target.value, productName: p?.name ?? item.productName });
                      }} style={sel}>
                        <option value="">— or type name below —</option>
                        {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                      <input value={item.productName} onChange={e => setItem(i, { productName: e.target.value })}
                        style={{ ...inp, marginTop: 6 }} placeholder="Product name" />
                    </div>
                    <div>
                      <label style={lbl}>Qty</label>
                      <input type="number" min={0} value={item.quantity} onChange={e => setItem(i, { quantity: e.target.value })} style={inp} />
                    </div>
                    <div>
                      <label style={lbl}>Unit price</label>
                      <input type="number" min={0} step={0.01} value={item.unitPrice} onChange={e => setItem(i, { unitPrice: e.target.value })} style={inp} />
                    </div>
                    <button style={{ ...btnG, color: RED, borderColor: "#F0C0C8", alignSelf: "flex-end" }}
                      onClick={() => setForm(f => f ? { ...f, items: f.items.filter((_, j) => j !== i) } : f)}>✕</button>
                  </div>
                  {(+item.quantity || 0) > 0 && (+item.unitPrice || 0) > 0 && (
                    <div style={{ marginTop: 8, fontSize: 12, color: MUTED, textAlign: "right" }}>
                      Subtotal: <strong style={{ color: INK }}>{money((+item.quantity || 0) * (+item.unitPrice || 0))} {form.currency}</strong>
                    </div>
                  )}
                </div>
              ))}
              <div style={{ textAlign: "right", fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 22, fontWeight: 600, color: INK, marginTop: 12 }}>
                Total: {money(form.items.reduce((s, i) => s + (+i.quantity || 0) * (+i.unitPrice || 0), 0))} {form.currency}
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, borderTop: `1px solid ${BORDER}`, paddingTop: 20 }}>
              <button style={btnG} onClick={() => setForm(null)}>Cancel</button>
              <button style={btnP} onClick={save} disabled={saving}>{saving ? "Saving…" : "Save Proforma"}</button>
            </div>
          </div>
        )}

        {/* List */}
        <div style={card}>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 700 }}>
              <thead>
                <tr style={{ background: CREAM, borderBottom: `2px solid ${BORDER}` }}>
                  <th style={{ ...th, padding: "13px 22px", textAlign: "left" }}>Supplier</th>
                  <th style={{ ...th, padding: "13px 16px", textAlign: "left" }}>Status</th>
                  <th style={{ ...th, padding: "13px 16px" }}>Items</th>
                  <th style={{ ...th, padding: "13px 16px", textAlign: "right" }}>Total</th>
                  <th style={{ ...th, padding: "13px 16px", textAlign: "left" }}>Expected</th>
                  <th style={{ ...th, padding: "13px 16px", textAlign: "left" }}>Created</th>
                  <th style={{ padding: "13px 22px" }} />
                </tr>
              </thead>
              <tbody>
                {proformas.length === 0 ? (
                  <tr><td colSpan={7} style={{ padding: "60px 22px", textAlign: "center" }}>
                    <div style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 24, color: INK, marginBottom: 8 }}>No proformas yet</div>
                    <div style={{ fontSize: 11, color: MUTED }}>Create your first proforma above.</div>
                  </td></tr>
                ) : proformas.map((pf, i) => {
                  const sc = statusColor(pf.status);
                  return (
                    <tr key={pf.id} style={{ borderTop: `1px solid ${BORDER}`, background: i % 2 === 0 ? CARD : "#FDFAF6" }}>
                      <td style={{ padding: "13px 22px", fontWeight: 600 }}>{pf.supplierName}</td>
                      <td style={{ padding: "13px 16px" }}>
                        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", padding: "3px 10px", borderRadius: 2, textTransform: "uppercase", color: sc.color, background: sc.bg, border: `1px solid ${sc.border}` }}>
                          {pf.status}
                        </span>
                      </td>
                      <td style={{ padding: "13px 16px", textAlign: "center", color: MUTED }}>{pf.items.length}</td>
                      <td style={{ padding: "13px 16px", textAlign: "right", fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 18, fontWeight: 600 }}>
                        {money(total(pf))} <span style={{ fontSize: 10, color: MUTED }}>{pf.currency}</span>
                      </td>
                      <td style={{ padding: "13px 16px", color: MUTED, fontSize: 12 }}>{pf.expectedDate ?? "—"}</td>
                      <td style={{ padding: "13px 16px", color: MUTED, fontSize: 12 }}>
                        {new Date(pf.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </td>
                      <td style={{ padding: "13px 22px", whiteSpace: "nowrap", display: "flex", gap: 6 }}>
                        <button style={{ ...btnG, fontSize: 10 }} onClick={() => openEdit(pf)}>Edit</button>
                        <button style={{ ...btnG, fontSize: 10, color: RED, borderColor: "#F0C0C8" }} onClick={() => del(pf.id)}>Delete</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
