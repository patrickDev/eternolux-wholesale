"use client";

import { useEffect } from "react";

const INK    = "#1C1612";
const BORDER = "#E2D9CE";
const RED    = "#C41230";
const GREEN  = "#1B6B3A";

/* ── Toast ───────────────────────────────────────────────────────────────── */

export type ToastState = { msg: string; type: "error" | "success" | "info" } | null;

export function Toast({ toast, onClose }: { toast: ToastState; onClose: () => void }) {
  useEffect(() => {
    if (!toast || toast.type === "error") return;
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [toast, onClose]);

  if (!toast) return null;

  const cfg = {
    error:   { bg: "#FFF1F2", border: "#F5C2C7", dot: RED,       icon: "✕" },
    success: { bg: "#F0FBF4", border: "#B8D9C4", dot: GREEN,     icon: "✓" },
    info:    { bg: "#F5F8FF", border: "#C0CAE4", dot: "#5B6FA6", icon: "i" },
  }[toast.type];

  return (
    <>
      <style>{`
        @keyframes _toast-in {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      <div style={{
        position: "fixed", bottom: 24, right: 24, zIndex: 9999,
        background: cfg.bg, border: `1px solid ${cfg.border}`,
        borderRadius: 4, padding: "14px 16px 14px 14px",
        boxShadow: "0 4px 24px rgba(28,22,18,.16)",
        display: "flex", alignItems: "flex-start", gap: 12,
        maxWidth: 380, minWidth: 240,
        animation: "_toast-in .2s ease",
      }}>
        <span style={{
          flexShrink: 0, width: 20, height: 20, borderRadius: "50%",
          background: cfg.dot, color: "#fff",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 10, fontWeight: 700, marginTop: 1,
        }}>
          {cfg.icon}
        </span>
        <p style={{ margin: 0, fontSize: 13, color: INK, lineHeight: 1.55, flex: 1 }}>
          {toast.msg}
        </p>
        <button
          onClick={onClose}
          aria-label="Dismiss"
          style={{
            background: "none", border: "none", cursor: "pointer",
            color: "#A09080", fontSize: 18, lineHeight: 1, padding: 0,
            flexShrink: 0, marginTop: -1,
          }}
        >
          ×
        </button>
      </div>
    </>
  );
}

/* ── Confirm modal ───────────────────────────────────────────────────────── */

export type ConfirmState = {
  title: string;
  msg: string;
  onConfirm: () => void;
} | null;

export function ConfirmModal({
  state,
  onClose,
}: {
  state: ConfirmState;
  onClose: () => void;
}) {
  if (!state) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "fixed", inset: 0,
          background: "rgba(28,22,18,.45)",
          zIndex: 9000,
        }}
      />

      {/* Dialog */}
      <div
        role="dialog"
        aria-modal="true"
        style={{
          position: "fixed", top: "50%", left: "50%",
          transform: "translate(-50%,-50%)",
          zIndex: 9001,
          background: "#fff",
          border: `1px solid ${BORDER}`,
          borderRadius: 4,
          padding: "32px 32px 24px",
          boxShadow: "0 8px 40px rgba(28,22,18,.18)",
          width: "min(400px, 90vw)",
        }}
      >
        <h3 style={{
          margin: "0 0 10px",
          fontFamily: "var(--font-display,'Cormorant Garamond',serif)",
          fontSize: 20, fontWeight: 600, color: INK,
        }}>
          {state.title}
        </h3>
        <p style={{
          margin: "0 0 28px",
          fontSize: 13, color: "#6B5D52", lineHeight: 1.65,
        }}>
          {state.msg}
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <button
            onClick={onClose}
            style={{
              background: "transparent", border: `1px solid ${BORDER}`,
              borderRadius: 3, padding: "8px 20px",
              fontSize: 11, fontWeight: 600, cursor: "pointer",
              fontFamily: "inherit", color: INK, letterSpacing: "0.04em",
            }}
          >
            Cancel
          </button>
          <button
            onClick={() => { state.onConfirm(); onClose(); }}
            style={{
              background: RED, color: "#fff",
              border: "none", borderRadius: 3, padding: "8px 22px",
              fontSize: 11, fontWeight: 700, cursor: "pointer",
              fontFamily: "inherit", letterSpacing: "0.1em",
              textTransform: "uppercase",
            }}
          >
            Confirm
          </button>
        </div>
      </div>
    </>
  );
}
