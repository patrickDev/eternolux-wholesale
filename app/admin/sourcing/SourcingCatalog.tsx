"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Toast, type ToastState, ConfirmModal, type ConfirmState } from "@/lib/admin-ui";
import { makeSourcingApi } from "@/lib/sourcing-api";
import { cheapestSupplier, unitProfit, verdict } from "@/lib/calc";

/* ─── Types ─────────────────────────────────────────────────────────────────── */
type Platform = { id: string; name: string; feePct: number; feeFlat: number };
type Supplier = { id: string; name: string; buyPrice: number; inboundShipping: number; units: number; sourcedDate?: string | null };
type Listing  = { id: string; platformId: string; sellPrice: number };
type Product  = { id: string; name: string; brand?: string | null; suppliers: Supplier[]; listings: Listing[] };

type CatalogRow = {
  productId: string; productName: string; brand: string;
  platform: string; platformId: string;
  sell: number; fee: number; landed: number; profit: number; margin: number;
  units: number;
  verdict: { min: number; ok: boolean; short: number; impossible: boolean };
  cheapestSupplierName: string | null;
  product: Product;
};

type FormSupplier = { name: string; buyPrice: string; inboundShipping: string; units: string; sourcedDate: string };
type FormListing  = { platformId: string; sellPrice: string };
type ProdForm     = { id: string; name: string; brand: string; suppliers: FormSupplier[]; listings: FormListing[] };
type PfForm       = { id: string; name: string; feePct: string; feeFlat: string };

/* ─── Formatters ─────────────────────────────────────────────────────────────── */
const money = (n: number) => (n < 0 ? "-$" : "$") + Math.abs(n).toFixed(2);
const pct   = (n: number) => n.toFixed(1) + "%";
const clr   = (n: number) => (n >= 0 ? "#1B6B3A" : "#C41230");

/* ─── Design tokens ─────────────────────────────────────────────────────────── */
const INK    = "#1C1612";
const CREAM  = "#FAF7F2";
const CARD   = "#FFFFFF";
const BORDER = "#E2D9CE";
const MUTED  = "#8A7968";
const GOLD   = "#A07840";
const RED    = "#C41230";

/* ─── Shared style objects ──────────────────────────────────────────────────── */
const card: React.CSSProperties = {
  background: CARD,
  border: `1px solid ${BORDER}`,
  borderRadius: 4,
  boxShadow: "0 2px 8px rgba(28,22,18,.07), 0 1px 2px rgba(28,22,18,.04)",
};
const labelStyle: React.CSSProperties = {
  display: "block", fontSize: 9, fontWeight: 700,
  letterSpacing: "0.14em", textTransform: "uppercase", color: GOLD, marginBottom: 6,
};
const inputStyle: React.CSSProperties = {
  border: `1px solid ${BORDER}`, borderRadius: 3, padding: "8px 12px",
  fontSize: 13, width: "100%", fontFamily: "inherit",
  background: CREAM, color: INK,
  transition: "border-color .15s",
};
const selectStyle: React.CSSProperties = { ...inputStyle, cursor: "pointer" };
const btnPrimary: React.CSSProperties = {
  background: RED, color: "#fff", padding: "9px 22px", borderRadius: 3,
  fontWeight: 700, fontSize: 11, letterSpacing: "0.1em", cursor: "pointer",
  border: "none", fontFamily: "inherit", textTransform: "uppercase" as const,
};
const btnGhost: React.CSSProperties = {
  background: "transparent", color: INK, padding: "8px 16px", borderRadius: 3,
  fontWeight: 600, fontSize: 11, cursor: "pointer",
  border: `1px solid ${BORDER}`, fontFamily: "inherit",
  letterSpacing: "0.04em",
};
const btnDanger: React.CSSProperties = {
  background: "transparent", color: RED, padding: "5px 10px", borderRadius: 3,
  fontWeight: 600, fontSize: 11, cursor: "pointer",
  border: `1px solid #F0C8CF`, fontFamily: "inherit",
};
const thStyle: React.CSSProperties = {
  fontWeight: 700, fontSize: 9, textTransform: "uppercase",
  letterSpacing: "0.12em", color: GOLD,
};

/* ─── Defaults ──────────────────────────────────────────────────────────────── */
const emptyPf   = (): PfForm   => ({ id: "", name: "", feePct: "0", feeFlat: "0" });
const emptyProd = (): ProdForm => ({
  id: "", name: "", brand: "",
  suppliers: [{ name: "", buyPrice: "", inboundShipping: "", units: "", sourcedDate: "" }],
  listings:  [{ platformId: "", sellPrice: "" }],
});

/* ─── Component ─────────────────────────────────────────────────────────────── */
export function SourcingCatalog() {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const api = useMemo(() => makeSourcingApi(() => getTokenRef.current()), []);

  /* Server data */
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [products,  setProducts]  = useState<Product[]>([]);
  const [soldRecords, setSoldRecords] = useState<{ productId: string; platformId?: string | null; unitsSold: number }[]>([]);
  const [targetPct, setTargetPct] = useState(10);
  const [basis,     setBasis]     = useState<"price" | "cost">("price");
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState<string | null>(null);
  const [toast,        setToast]       = useState<ToastState>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);

  /* Platform form */
  const [pfOpen, setPfOpen] = useState(false);
  const [pfForm, setPfForm] = useState<PfForm | null>(null);

  /* Product form */
  const [prodOpen, setProdOpen] = useState(false);
  const [prodForm, setProdForm] = useState<ProdForm>(emptyProd());

  /* Catalog UI */
  const [search,         setSearch]         = useState("");
  const [filterPlatform, setFilterPlatform] = useState("all");
  const [filterVerdict,  setFilterVerdict]  = useState("all");
  const [sortKey,        setSortKey]        = useState<"product" | "platform" | "profit" | "margin">("product");
  const [expanded,       setExpanded]       = useState<Set<string>>(new Set());

  /* ── Load ── */
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pfs, prods, setts, demand] = await Promise.all([
        api.listPlatforms(),
        api.listProducts(),
        api.getSettings(),
        api.listDemand(),
      ]);
      setPlatforms(pfs as Platform[]);
      setProducts(prods as Product[]);
      setTargetPct((setts as any).targetPct ?? 10);
      setBasis(((setts as any).targetBasis ?? "price") as "price" | "cost");
      setSoldRecords((demand as any).records ?? []);
      setError(null);
    } catch (e: any) {
      setError(e.message ?? "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { load(); }, [load]);

  /* ── Derived data ── */
  const pfMap = useMemo(() => {
    const m: Record<string, Platform> = {};
    for (const p of platforms) m[p.id] = p;
    return m;
  }, [platforms]);

  const catalogRows = useMemo((): CatalogRow[] => {
    const rows: CatalogRow[] = [];
    for (const prod of products) {
      const cs = cheapestSupplier(prod.suppliers);
      const landedCost = cs ? cs.buyPrice + cs.inboundShipping : 0;
      const units = prod.suppliers.reduce((a, s) => a + (s.units || 0), 0);
      for (const lst of prod.listings) {
        const pf = pfMap[lst.platformId];
        if (!pf) continue;
        const p = unitProfit(pf, landedCost, lst.sellPrice);
        const v = verdict(pf, landedCost, lst.sellPrice, targetPct, basis);
        rows.push({
          productId: prod.id, productName: prod.name, brand: prod.brand ?? "",
          platform: pf.name, platformId: pf.id,
          sell: lst.sellPrice, fee: p.fee, landed: landedCost,
          profit: p.profit, margin: p.margin,
          units, verdict: v,
          cheapestSupplierName: cs?.name ?? null,
          product: prod,
        });
      }
    }
    return rows;
  }, [products, pfMap, targetPct, basis]);

  const stats = useMemo(() => {
    const productCount = products.length;

    // Inventory cost: landed cost × units in stock per product
    let inventoryCost = 0;
    for (const prod of products) {
      const cs = cheapestSupplier(prod.suppliers);
      if (!cs) continue;
      const lc = cs.buyPrice + cs.inboundShipping;
      const units = prod.suppliers.reduce((a, s) => a + (s.units || 0), 0);
      inventoryCost += lc * units;
    }

    // Build a lookup: productId+platformId → profit per unit
    const profitKey = (productId: string, platformId: string) => `${productId}|${platformId}`;
    const profitMap: Record<string, number> = {};
    for (const r of catalogRows) profitMap[profitKey(r.productId, r.platformId)] = r.profit;

    // Realized profit & avg from actual sold records
    let realizedProfit = 0, totalUnitsSold = 0;
    for (const rec of soldRecords) {
      const unitsSold = rec.unitsSold || 0;
      if (unitsSold <= 0) continue;
      // Use platform-specific profit if available, else best profit for that product
      let profitPerUnit = rec.platformId ? profitMap[profitKey(rec.productId, rec.platformId)] : undefined;
      if (profitPerUnit === undefined) {
        // fallback: best profit across all platforms for this product
        const productRows = catalogRows.filter(r => r.productId === rec.productId);
        profitPerUnit = productRows.length ? Math.max(...productRows.map(r => r.profit)) : 0;
      }
      realizedProfit += profitPerUnit * unitsSold;
      totalUnitsSold += unitsSold;
    }

    const avgProfit = totalUnitsSold > 0 ? realizedProfit / totalUnitsSold : 0;
    const avgMargin = totalUnitsSold > 0
      ? catalogRows.reduce((a, r) => {
          const sold = soldRecords
            .filter(s => s.productId === r.productId && (s.platformId === r.platformId || !s.platformId))
            .reduce((n, s) => n + (s.unitsSold || 0), 0);
          return a + r.margin * sold;
        }, 0) / totalUnitsSold
      : 0;

    return { productCount, avgProfit, avgMargin, inventoryCost, realizedProfit };
  }, [products, pfMap, catalogRows, soldRecords]);

  const displayRows = useMemo(() => {
    let rows = [...catalogRows];
    if (search) {
      const q = search.toLowerCase();
      rows = rows.filter(r =>
        r.productName.toLowerCase().includes(q) ||
        r.brand.toLowerCase().includes(q) ||
        r.platform.toLowerCase().includes(q)
      );
    }
    if (filterPlatform !== "all") rows = rows.filter(r => r.platformId === filterPlatform);
    if (filterVerdict === "ok")   rows = rows.filter(r => r.verdict.ok);
    if (filterVerdict === "fail") rows = rows.filter(r => !r.verdict.ok);
    rows.sort((a, b) => {
      if (sortKey === "platform") return a.platform.localeCompare(b.platform) || a.productName.localeCompare(b.productName);
      if (sortKey === "profit")   return b.profit - a.profit;
      if (sortKey === "margin")   return b.margin - a.margin;
      return a.productName.localeCompare(b.productName);
    });
    return rows;
  }, [catalogRows, search, filterPlatform, filterVerdict, sortKey]);

  /* ── Live preview (product form) ── */
  const livePreview = useMemo(() => {
    const sups = prodForm.suppliers.map(s => ({
      name: s.name, buyPrice: +s.buyPrice || 0,
      inboundShipping: +s.inboundShipping || 0, units: +s.units || 0,
    }));
    const cs = cheapestSupplier(sups);
    const lc = cs ? cs.buyPrice + cs.inboundShipping : 0;
    return prodForm.listings
      .map(l => {
        const pf = pfMap[l.platformId];
        if (!pf) return null;
        const p = unitProfit(pf, lc, +l.sellPrice || 0);
        const v = verdict(pf, lc, +l.sellPrice || 0, targetPct, basis);
        return { platform: pf.name, sell: +l.sellPrice || 0, fee: p.fee, profit: p.profit, margin: p.margin, verdict: v };
      })
      .filter(Boolean) as { platform: string; sell: number; fee: number; profit: number; margin: number; verdict: { min: number; ok: boolean; short: number; impossible: boolean } }[];
  }, [prodForm, pfMap, targetPct, basis]);

  /* ── Actions ── */
  const saveSettings = async () => {
    try {
      await api.saveSettings({ targetPct, targetBasis: basis });
      setToast({ msg: "Settings saved.", type: "success" });
    } catch (e: any) {
      setToast({ msg: "Failed to save settings: " + (e.message ?? "unknown error"), type: "error" });
    }
  };

  const savePlatform = async () => {
    if (!pfForm) return;
    try {
      const body = { name: pfForm.name, feePct: +pfForm.feePct, feeFlat: +pfForm.feeFlat };
      if (pfForm.id) {
        await api.updatePlatform(pfForm.id, body);
        const { id, name, feePct, feeFlat } = pfForm;
        setPlatforms(ps => ps.map(p => p.id === id ? { ...p, name, feePct: +feePct, feeFlat: +feeFlat } : p));
      } else {
        const created = await api.createPlatform(body);
        setPlatforms(ps => [...ps, created as Platform]);
      }
      setPfForm(null);
    } catch (e: any) {
      setToast({ msg: "Failed to save platform: " + (e.message ?? "unknown error"), type: "error" });
    }
  };

  const deletePlatform = (id: string) => {
    setConfirmState({
      title: "Delete platform?",
      msg: "This will permanently remove the platform and all its listings. This cannot be undone.",
      onConfirm: async () => {
        await api.deletePlatform(id);
        setPlatforms(ps => ps.filter(p => p.id !== id));
      },
    });
  };

  const openAddProduct = () => {
    setProdForm({ ...emptyProd(), listings: [{ platformId: platforms[0]?.id ?? "", sellPrice: "" }] });
    setProdOpen(true);
  };

  const openEditProduct = (prod: Product) => {
    setProdForm({
      id: prod.id, name: prod.name, brand: prod.brand ?? "",
      suppliers: prod.suppliers.map(s => ({
        name: s.name,
        buyPrice: String(s.buyPrice),
        inboundShipping: String(s.inboundShipping),
        units: String(s.units),
        sourcedDate: s.sourcedDate ?? "",
      })),
      listings: prod.listings.map(l => ({
        platformId: l.platformId,
        sellPrice: String(l.sellPrice),
      })),
    });
    setProdOpen(true);
  };

  const saveProduct = async () => {
    if (!prodForm.name.trim()) { setToast({ msg: "Product name is required.", type: "error" }); return; }
    try {
      const body = {
        name: prodForm.name, brand: prodForm.brand,
        suppliers: prodForm.suppliers.map(s => ({
          name: s.name, buyPrice: +s.buyPrice || 0,
          inboundShipping: +s.inboundShipping || 0,
          units: +s.units || 0,
          sourcedDate: s.sourcedDate || null,
        })),
        listings: prodForm.listings
          .filter(l => l.platformId)
          .map(l => ({
            platformId: l.platformId, sellPrice: +l.sellPrice || 0,
          })),
      };
      if (prodForm.id) {
        const updated = await api.updateProduct(prodForm.id, body);
        setProducts(ps => ps.map(p => p.id === prodForm.id ? updated as Product : p));
      } else {
        const created = await api.createProduct(body);
        setProducts(ps => [...ps, created as Product]);
      }
      setProdOpen(false);
    } catch (e: any) {
      setToast({ msg: "Failed to save product: " + (e.message ?? "unknown error"), type: "error" });
    }
  };

  const deleteProduct = (id: string) => {
    setConfirmState({
      title: "Delete product?",
      msg: "This will permanently remove the product, all its supplier data and listings. This cannot be undone.",
      onConfirm: async () => {
        await api.deleteProduct(id);
        setProducts(ps => ps.filter(p => p.id !== id));
        setProdOpen(false);
      },
    });
  };

  const toggleExpand = (key: string) =>
    setExpanded(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });

  const exportCSV = () => {
    const hdr = "Product,Brand,Platform,Sell,Fee,Landed,Profit,Margin%,Min list,OK,Units\n";
    const body = displayRows.map(r =>
      [r.productName, r.brand, r.platform,
       r.sell.toFixed(2), r.fee.toFixed(2), r.landed.toFixed(2),
       r.profit.toFixed(2), r.margin.toFixed(1),
       r.verdict.impossible ? "" : r.verdict.min.toFixed(2),
       r.verdict.ok ? "YES" : "NO", r.units].join(",")
    ).join("\n");
    const a = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(new Blob([hdr + body], { type: "text/csv" })),
      download: "eternolux-sourcing.csv",
    });
    a.click();
  };

  /* ── Supplier row helper ── */
  const setSup = (i: number, patch: Partial<FormSupplier>) =>
    setProdForm(f => { const ss = [...f.suppliers]; ss[i] = { ...ss[i], ...patch }; return { ...f, suppliers: ss }; });
  const setLst = (i: number, patch: Partial<FormListing>) =>
    setProdForm(f => { const ls = [...f.listings]; ls[i] = { ...ls[i], ...patch }; return { ...f, listings: ls }; });

  /* ── Loading / error ── */
  if (loading) return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100vh", background: CREAM, gap: 12 }}>
      <span style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 32, color: INK, letterSpacing: 1 }}>
        Eterno<span style={{ color: RED }}>Lux</span>
      </span>
      <span style={{ fontSize: 9, letterSpacing: "0.2em", textTransform: "uppercase", color: GOLD, fontWeight: 700 }}>Loading…</span>
    </div>
  );
  if (error) return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100vh", gap: 16 }}>
      <p style={{ color: RED, fontWeight: 600 }}>{error}</p>
      <button style={btnGhost} onClick={load}>Retry</button>
    </div>
  );

  /* ──────────────────────────────────────────────────────────────────────────── */
  return (
    <div style={{ background: CREAM, minHeight: "100vh" }}>
      <Toast toast={toast} onClose={() => setToast(null)} />
      <ConfirmModal state={confirmState} onClose={() => setConfirmState(null)} />
      <div className="sc-page">

        {/* ── Page header ─────────────────────────────────────────────────────── */}
        <header style={{ borderBottom: `1px solid ${BORDER}`, marginBottom: 40, padding: "32px 0 24px" }}>
          <div className="sc-header-inner">
            <div>
              <h1 style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 26, fontWeight: 600, margin: 0, color: INK, letterSpacing: 0.5 }}>
                Sourcing Ledger
              </h1>
              <p style={{ margin: "4px 0 0", fontSize: 11, color: MUTED, letterSpacing: "0.06em" }}>
                Wholesale &amp; product intelligence
              </p>
            </div>
            <div className="sc-header-actions">
              <button style={btnGhost} onClick={exportCSV}>↓ Export CSV</button>
              <button style={btnPrimary} onClick={openAddProduct}>+ Add Product</button>
            </div>
          </div>
        </header>

        {/* ── Dashboard ──────────────────────────────────────────────────────── */}
        <div className="sc-stats">
          {([
            { label: "Products",        value: String(stats.productCount),    neutral: true },
            { label: "Avg profit",      value: money(stats.avgProfit),        n: stats.avgProfit },
            { label: "Avg margin",      value: pct(stats.avgMargin),          n: stats.avgMargin },
            { label: "Inventory cost",  value: money(stats.inventoryCost),    neutral: true },
            { label: "Realized profit", value: money(stats.realizedProfit),   n: stats.realizedProfit },
          ] as { label: string; value: string; neutral?: boolean; n?: number }[]).map(s => (
            <div key={s.label} className="sc-stat-card" style={{ ...card }}>
              <div className="sc-stat-label">{s.label}</div>
              <div className="sc-stat-value" style={{ color: s.neutral ? INK : clr(s.n ?? 0) }}>
                {s.value}
              </div>
            </div>
          ))}
        </div>

        {/* ── Benefit target ─────────────────────────────────────────────────── */}
        <div className="sc-target-row" style={{ ...card, padding: "12px 20px", marginBottom: 12 }}>
          <span style={{ ...labelStyle, margin: 0, flexShrink: 0 }}>Min benefit target</span>
          <input
            type="number" value={targetPct} min={0} step={0.5}
            onChange={e => setTargetPct(+e.target.value)}
            style={{ ...inputStyle, width: 80 }}
          />
          <span style={{ color: MUTED }}>%</span>
          <select value={basis} onChange={e => setBasis(e.target.value as "price" | "cost")}
            style={{ ...selectStyle, width: "auto" }}>
            <option value="price">of selling price</option>
            <option value="cost">of cost</option>
          </select>
          <button style={btnPrimary} onClick={saveSettings}>Save</button>
        </div>

        {/* ── Platforms & Fees ───────────────────────────────────────────────── */}
        <div style={{ ...card, marginBottom: 16 }}>
          <div
            style={{ display: "flex", alignItems: "center", gap: 16, padding: "12px 20px", cursor: "pointer", userSelect: "none" }}
            onClick={() => setPfOpen(o => !o)}
          >
            <span style={{ ...labelStyle, margin: 0, flexShrink: 0 }}>Platforms &amp; Fees</span>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", flex: 1 }}>
              {platforms.map(p => (
                <span key={p.id} style={{ fontSize: 11, background: CREAM, border: `1px solid ${BORDER}`, borderRadius: 20, padding: "3px 10px", color: INK, fontWeight: 500 }}>
                  {p.name} — {p.feePct}%{p.feeFlat > 0 ? ` + $${p.feeFlat.toFixed(2)}` : ""}
                </span>
              ))}
              {platforms.length === 0 && <span style={{ fontSize: 12, color: MUTED, fontStyle: "italic" }}>No platforms yet</span>}
            </div>
            <span style={{ color: MUTED, fontSize: 11 }}>{pfOpen ? "▲ Hide" : "▼ Manage"}</span>
          </div>

          {pfOpen && (
            <div style={{ borderTop: `1px solid ${BORDER}`, padding: 20 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 16 }}>
                <thead>
                  <tr style={{ textAlign: "left" }}>
                    <th style={{ ...thStyle, padding: "0 0 8px" }}>Platform</th>
                    <th style={{ ...thStyle, padding: "0 16px 8px" }}>Fee %</th>
                    <th style={{ ...thStyle, padding: "0 16px 8px" }}>Flat $</th>
                    <th style={{ padding: "0 0 8px" }}></th>
                  </tr>
                </thead>
                <tbody>
                  {platforms.map(p => pfForm?.id === p.id ? (
                    <tr key={p.id}>
                      <td style={{ padding: "4px 0" }}><input value={pfForm.name} onChange={e => setPfForm({ ...pfForm, name: e.target.value })} style={{ ...inputStyle, width: 160 }} /></td>
                      <td style={{ padding: "4px 16px" }}><input type="number" value={pfForm.feePct} onChange={e => setPfForm({ ...pfForm, feePct: e.target.value })} style={{ ...inputStyle, width: 80 }} /></td>
                      <td style={{ padding: "4px 16px" }}><input type="number" value={pfForm.feeFlat} onChange={e => setPfForm({ ...pfForm, feeFlat: e.target.value })} style={{ ...inputStyle, width: 80 }} /></td>
                      <td style={{ padding: "4px 0", whiteSpace: "nowrap", display: "flex", gap: 6, paddingTop: 8 }}>
                        <button style={btnPrimary} onClick={savePlatform}>Save</button>
                        <button style={btnGhost}  onClick={() => setPfForm(null)}>Cancel</button>
                      </td>
                    </tr>
                  ) : (
                    <tr key={p.id} style={{ borderTop: `1px solid ${BORDER}` }}>
                      <td style={{ padding: "9px 0", fontWeight: 500 }}>{p.name}</td>
                      <td style={{ padding: "9px 16px", color: MUTED }}>{p.feePct}%</td>
                      <td style={{ padding: "9px 16px", color: MUTED }}>{p.feeFlat > 0 ? `$${p.feeFlat.toFixed(2)}` : "—"}</td>
                      <td style={{ padding: "9px 0", whiteSpace: "nowrap", display: "flex", gap: 6 }}>
                        <button style={btnGhost}   onClick={() => setPfForm({ id: p.id, name: p.name, feePct: String(p.feePct), feeFlat: String(p.feeFlat) })}>Edit</button>
                        <button style={btnDanger}  onClick={() => deletePlatform(p.id)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                  {pfForm && !pfForm.id && (
                    <tr style={{ borderTop: `1px solid ${BORDER}` }}>
                      <td style={{ padding: "8px 0" }}><input placeholder="Platform name" value={pfForm.name} onChange={e => setPfForm({ ...pfForm, name: e.target.value })} style={{ ...inputStyle, width: 160 }} /></td>
                      <td style={{ padding: "8px 16px" }}><input type="number" placeholder="0" value={pfForm.feePct} onChange={e => setPfForm({ ...pfForm, feePct: e.target.value })} style={{ ...inputStyle, width: 80 }} /></td>
                      <td style={{ padding: "8px 16px" }}><input type="number" placeholder="0" value={pfForm.feeFlat} onChange={e => setPfForm({ ...pfForm, feeFlat: e.target.value })} style={{ ...inputStyle, width: 80 }} /></td>
                      <td style={{ padding: "8px 0", display: "flex", gap: 6, paddingTop: 12 }}>
                        <button style={btnPrimary} onClick={savePlatform}>Add</button>
                        <button style={btnGhost}   onClick={() => setPfForm(null)}>Cancel</button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {!pfForm && (
                <button style={btnGhost} onClick={() => setPfForm(emptyPf())}>+ Add Platform</button>
              )}
            </div>
          )}
        </div>

        {/* ── Product Form ───────────────────────────────────────────────────── */}
        {prodOpen && (
          <div style={{ ...card, padding: 28, marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <h2 style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 22, fontWeight: 600, margin: 0 }}>
                {prodForm.id ? "Edit Product" : "Add Product"}
              </h2>
              <button style={btnGhost} onClick={() => setProdOpen(false)}>✕ Close</button>
            </div>

            {/* Basic info */}
            <div className="sc-basic-grid">
              <div>
                <label style={labelStyle}>Product name *</label>
                <input value={prodForm.name} onChange={e => setProdForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Lattafa Khamrah" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Brand</label>
                <input value={prodForm.brand} onChange={e => setProdForm(f => ({ ...f, brand: e.target.value }))}
                  placeholder="e.g. Lattafa" style={inputStyle} />
              </div>
            </div>

            <div className="sc-form-grid">

              {/* Suppliers */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <span style={{ ...labelStyle, margin: 0 }}>Suppliers (cost side)</span>
                  <button style={btnGhost}
                    onClick={() => setProdForm(f => ({ ...f, suppliers: [...f.suppliers, { name: "", buyPrice: "", inboundShipping: "", units: "", sourcedDate: "" }] }))}>
                    + Add row
                  </button>
                </div>
                {prodForm.suppliers.map((s, i) => (
                  <div key={i} style={{ background: CREAM, border: `1px solid ${BORDER}`, borderRadius: 6, padding: 12, marginBottom: 8 }}>
                    <div style={{ marginBottom: 8 }}>
                      <label style={labelStyle}>Supplier name</label>
                      <input value={s.name} onChange={e => setSup(i, { name: e.target.value })}
                        placeholder="e.g. DHgate supplier" style={inputStyle} />
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 80px", gap: 8, marginBottom: 8 }}>
                      <div>
                        <label style={labelStyle}>Buy price $</label>
                        <input type="number" min={0} step={0.01} value={s.buyPrice}
                          onChange={e => setSup(i, { buyPrice: e.target.value })} style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>Inbound ship $</label>
                        <input type="number" min={0} step={0.01} value={s.inboundShipping}
                          onChange={e => setSup(i, { inboundShipping: e.target.value })} style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>Units</label>
                        <input type="number" min={0} value={s.units}
                          onChange={e => setSup(i, { units: e.target.value })} style={inputStyle} />
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
                      <div style={{ flex: 1 }}>
                        <label style={labelStyle}>Sourced date</label>
                        <input type="date" value={s.sourcedDate}
                          onChange={e => setSup(i, { sourcedDate: e.target.value })} style={inputStyle} />
                      </div>
                      {(+s.buyPrice || 0) + (+s.inboundShipping || 0) > 0 && (
                        <div style={{ fontSize: 11, color: MUTED, paddingBottom: 8, flexShrink: 0 }}>
                          Landed: <strong style={{ color: INK }}>{money((+s.buyPrice || 0) + (+s.inboundShipping || 0))}</strong>
                        </div>
                      )}
                      <button style={{ ...btnDanger, flexShrink: 0 }}
                        onClick={() => setProdForm(f => ({ ...f, suppliers: f.suppliers.filter((_, j) => j !== i) }))}>
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Listings + Live preview */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <span style={{ ...labelStyle, margin: 0 }}>Listings (price side)</span>
                  <button style={btnGhost}
                    onClick={() => setProdForm(f => ({ ...f, listings: [...f.listings, { platformId: platforms[0]?.id ?? "", sellPrice: "" }] }))}>
                    + Add row
                  </button>
                </div>
                {prodForm.listings.map((l, i) => (
                  <div key={i} style={{ background: CREAM, border: `1px solid ${BORDER}`, borderRadius: 6, padding: 12, marginBottom: 8 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 100px", gap: 8 }}>
                      <div>
                        <label style={labelStyle}>Platform</label>
                        <select value={l.platformId} onChange={e => setLst(i, { platformId: e.target.value })} style={selectStyle}>
                          <option value="">— select —</option>
                          {platforms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label style={labelStyle}>Sell $</label>
                        <input type="number" min={0} step={0.01} value={l.sellPrice}
                          onChange={e => setLst(i, { sellPrice: e.target.value })} style={inputStyle} />
                      </div>
                    </div>
                    <div style={{ textAlign: "right", marginTop: 8 }}>
                      <button style={btnDanger}
                        onClick={() => setProdForm(f => ({ ...f, listings: f.listings.filter((_, j) => j !== i) }))}>
                        Remove
                      </button>
                    </div>
                  </div>
                ))}

                {/* Live preview table */}
                {livePreview.length > 0 && (
                  <div style={{ marginTop: 16, background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 6, padding: 14 }}>
                    <div style={{ ...labelStyle, marginBottom: 10 }}>Live profit preview</div>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                      <thead>
                        <tr>
                          {["Platform", "Sell", "Fee", "Profit", "Margin", "✓"].map(h => (
                            <th key={h} style={{ ...thStyle, fontSize: 9, padding: "0 0 7px", textAlign: h === "Platform" ? "left" : "right" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {livePreview.map((r, i) => (
                          <tr key={i} style={{ borderTop: `1px solid ${BORDER}` }}>
                            <td style={{ padding: "6px 0" }}>{r.platform}</td>
                            <td style={{ padding: "6px 0", textAlign: "right" }}>{money(r.sell)}</td>
                            <td style={{ padding: "6px 0", textAlign: "right", color: MUTED }}>{money(r.fee)}</td>
                            <td style={{ padding: "6px 0", textAlign: "right", fontWeight: 700, color: clr(r.profit) }}>{money(r.profit)}</td>
                            <td style={{ padding: "6px 0", textAlign: "right", color: clr(r.margin) }}>{pct(r.margin)}</td>
                            <td style={{ padding: "6px 0", textAlign: "right", fontWeight: 700, color: r.verdict.ok ? "#1B7A4B" : "#C41230" }}>
                              {r.verdict.ok ? "✓" : "✗"}
                              {!r.verdict.ok && !r.verdict.impossible && (
                                <div style={{ fontSize: 9, color: RED, fontWeight: 400 }}>min {money(r.verdict.min)}</div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Form actions */}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 28, paddingTop: 20, borderTop: `1px solid ${BORDER}` }}>
              {prodForm.id && (
                <button style={{ ...btnDanger, padding: "8px 16px" }}
                  onClick={() => deleteProduct(prodForm.id)}>
                  Delete product
                </button>
              )}
              <button style={btnGhost} onClick={() => setProdOpen(false)}>Cancel</button>
              <button style={btnPrimary} onClick={saveProduct}>Save product</button>
            </div>
          </div>
        )}

        {/* ── Catalog table ──────────────────────────────────────────────────── */}
        <div style={card}>
          {/* Filters bar */}
          <div className="sc-filters" style={{ borderBottom: `1px solid ${BORDER}` }}>
            <input
              placeholder="Search products…" value={search} onChange={e => setSearch(e.target.value)}
              style={{ ...inputStyle, width: 220 }}
            />
            <select value={filterPlatform} onChange={e => setFilterPlatform(e.target.value)} style={{ ...selectStyle, width: "auto" }}>
              <option value="all">All platforms</option>
              {platforms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select value={filterVerdict} onChange={e => setFilterVerdict(e.target.value)} style={{ ...selectStyle, width: "auto" }}>
              <option value="all">All verdicts</option>
              <option value="ok">Profitable ✓</option>
              <option value="fail">Under target ✗</option>
            </select>
            <select value={sortKey} onChange={e => setSortKey(e.target.value as typeof sortKey)} style={{ ...selectStyle, width: "auto" }}>
              <option value="product">Sort: Product</option>
              <option value="platform">Sort: Platform</option>
              <option value="profit">Sort: Profit ↓</option>
              <option value="margin">Sort: Margin ↓</option>
            </select>
            <span style={{ marginLeft: "auto", fontSize: 11, color: MUTED }}>
              {displayRows.length} row{displayRows.length !== 1 ? "s" : ""}
            </span>
          </div>

          {/* Table */}
          <div className="sc-table-scroll">
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 780 }}>
            <thead>
              <tr style={{ textAlign: "right", background: CREAM, borderBottom: `2px solid ${BORDER}` }}>
                <th style={{ ...thStyle, padding: "13px 22px", textAlign: "left" }}>Product</th>
                <th style={{ ...thStyle, padding: "13px 10px", textAlign: "left" }}>Platform</th>
                <th style={{ ...thStyle, padding: "13px 10px" }}>Sell</th>
                <th style={{ ...thStyle, padding: "13px 10px" }}>Fee</th>
                <th style={{ ...thStyle, padding: "13px 10px" }}>Landed</th>
                <th style={{ ...thStyle, padding: "13px 10px" }}>Profit</th>
                <th style={{ ...thStyle, padding: "13px 10px" }}>Margin</th>
                <th style={{ ...thStyle, padding: "13px 10px" }}>Min list</th>
                <th style={{ ...thStyle, padding: "13px 10px" }}>Target</th>
                <th style={{ ...thStyle, padding: "13px 10px" }}>Units</th>
                <th style={{ padding: "13px 22px" }}></th>
              </tr>
            </thead>
            <tbody>
              {displayRows.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ padding: "80px 22px", textAlign: "center" }}>
                    <div style={{ fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 28, color: INK, marginBottom: 10, letterSpacing: 0.5 }}>No products yet</div>
                    <div style={{ fontSize: 11, color: MUTED, letterSpacing: "0.06em" }}>Add your first product using the button above.</div>
                  </td>
                </tr>
              ) : displayRows.map((r, i) => {
                const key = `${r.productId}|${r.platformId}`;
                const isExp = expanded.has(key);
                const isFirstPlatform = i === 0 || displayRows[i - 1].productId !== r.productId;
                return (
                  <Fragment key={key}>
                    <tr style={{ borderTop: `1px solid ${BORDER}`, background: i % 2 === 0 ? CARD : "#FDFAF6", textAlign: "right" }}>
                      <td style={{ padding: "13px 22px", textAlign: "left" }}>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{r.productName}</div>
                        {r.brand && <div style={{ fontSize: 10, color: GOLD, marginTop: 2, letterSpacing: "0.06em", textTransform: "uppercase" }}>{r.brand}</div>}
                      </td>
                      <td style={{ padding: "13px 10px", textAlign: "left" }}>
                        <span style={{ fontSize: 10, background: CREAM, border: `1px solid ${BORDER}`, borderRadius: 2, padding: "3px 9px", whiteSpace: "nowrap", letterSpacing: "0.06em", color: MUTED, fontWeight: 600 }}>
                          {r.platform}
                        </span>
                      </td>
                      <td style={{ padding: "13px 10px", fontWeight: 500 }}>{money(r.sell)}</td>
                      <td style={{ padding: "13px 10px", color: MUTED }}>{money(r.fee)}</td>
                      <td style={{ padding: "13px 10px", color: MUTED }}>{money(r.landed)}</td>
                      <td style={{ padding: "13px 10px", fontWeight: 700, color: clr(r.profit), fontFamily: "var(--font-display,'Cormorant Garamond',serif)", fontSize: 16 }}>{money(r.profit)}</td>
                      <td style={{ padding: "13px 10px", fontWeight: 600, color: clr(r.margin) }}>{pct(r.margin)}</td>
                      <td style={{ padding: "13px 10px", fontSize: 12, color: MUTED }}>
                        {r.verdict.impossible ? "—" : money(r.verdict.min)}
                      </td>
                      <td style={{ padding: "13px 10px" }}>
                        <span style={{
                          display: "inline-block", fontWeight: 700, fontSize: 11,
                          color: r.verdict.ok ? "#1B6B3A" : RED,
                          background: r.verdict.ok ? "#E4F0E9" : "#FAEAEC",
                          border: `1px solid ${r.verdict.ok ? "#B8D9C4" : "#F0C0C8"}`,
                          borderRadius: 2, padding: "2px 8px", letterSpacing: "0.06em",
                        }}>
                          {r.verdict.ok ? "PASS" : "FAIL"}
                        </span>
                      </td>
                      <td style={{ padding: "13px 10px", color: MUTED }}>{isFirstPlatform ? r.units : "—"}</td>
                      <td style={{ padding: "13px 22px", whiteSpace: "nowrap", display: "flex", gap: 6, justifyContent: "flex-end" }}>
                        <button style={{ ...btnGhost, fontSize: 10, padding: "4px 12px" }} onClick={() => openEditProduct(r.product)}>Edit</button>
                        <button style={{ ...btnGhost, fontSize: 10, padding: "4px 10px" }} onClick={() => toggleExpand(key)}>
                          {isExp ? "▲" : "▼"}
                        </button>
                      </td>
                    </tr>
                    {isExp && (
                      <tr style={{ background: CREAM }}>
                        <td colSpan={11} style={{ padding: "12px 20px 16px 48px" }}>
                          <div style={{ ...labelStyle, marginBottom: 10 }}>Supplier detail</div>
                          <table style={{ borderCollapse: "collapse", fontSize: 12 }}>
                            <thead>
                              <tr>
                                {["Supplier", "Buy", "Inbound ship", "Landed", "Units", "Sourced"].map(h => (
                                  <th key={h} style={{ ...thStyle, fontSize: 9, padding: "0 20px 6px 0", textAlign: h === "Supplier" ? "left" : "right" }}>{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {r.product.suppliers.map((s, j) => {
                                const lc = s.buyPrice + s.inboundShipping;
                                const isBest = r.cheapestSupplierName === s.name;
                                return (
                                  <tr key={j} style={{ borderTop: `1px solid ${BORDER}` }}>
                                    <td style={{ padding: "7px 20px 7px 0", fontWeight: isBest ? 700 : 400, color: isBest ? "#1B6B3A" : INK }}>
                                      {s.name}
                                      {isBest && <span style={{ marginLeft: 6, fontSize: 9, fontWeight: 400, color: "#1B6B3A" }}>★ cheapest</span>}
                                    </td>
                                    <td style={{ padding: "7px 20px", textAlign: "right" }}>{money(s.buyPrice)}</td>
                                    <td style={{ padding: "7px 20px", textAlign: "right" }}>{money(s.inboundShipping)}</td>
                                    <td style={{ padding: "7px 20px", textAlign: "right", fontWeight: 600 }}>{money(lc)}</td>
                                    <td style={{ padding: "7px 20px", textAlign: "right" }}>{s.units}</td>
                                    <td style={{ padding: "7px 0", color: MUTED }}>{s.sourcedDate ?? "—"}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          </div>

          {/* Table footer */}
          <div style={{ borderTop: `1px solid ${BORDER}`, padding: "14px 22px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <span style={{ fontSize: 9, color: MUTED, letterSpacing: "0.1em", textTransform: "uppercase" }}>
              EternoLux — Internal use only
            </span>
            <button style={{ ...btnGhost, fontSize: 10 }} onClick={exportCSV}>↓ Export CSV</button>
          </div>
        </div>

      </div>
    </div>
  );
}
