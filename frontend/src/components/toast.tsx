"use client";

import { create } from "zustand";
import { useEffect, useState } from "react";
import { shortHash } from "@/lib/utils";

interface Toast {
  id: string;
  message: string;
  txHash?: string;
  type: "success" | "error" | "info";
  exiting?: boolean;
}

interface ToastStore {
  toasts: Toast[];
  addToast: (
    message: string,
    txHash?: string,
    type?: Toast["type"]
  ) => void;
  removeToast: (id: string) => void;
}

export const useToast = create<ToastStore>((set) => ({
  toasts: [],
  addToast: (message, txHash, type = "success") => {
    const id = Math.random().toString(36).slice(2, 10);
    set((s) => ({
      toasts: [...s.toasts.slice(-4), { id, message, txHash, type }],
    }));
    setTimeout(() => {
      set((s) => ({
        toasts: s.toasts.map((t) =>
          t.id === id ? { ...t, exiting: true } : t
        ),
      }));
      setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, 300);
    }, 4000);
  },
  removeToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

const COLORS = {
  success: "border-[#FF6B00]/30 bg-[#FF6B00]/10 text-[#1A1A1A]",
  error: "border-red-500/30 bg-red-50 text-red-700",
  info: "border-[#1A1A1A]/20 bg-[#1A1A1A]/5 text-[#1A1A1A]",
};

export function ToastContainer() {
  const toasts = useToast((s) => s.toasts);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return (
    <div className="fixed right-4 top-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto rounded-none border-2 px-4 py-3 text-sm shadow-lg ${COLORS[t.type]} ${t.exiting ? "toast-exit" : "toast-enter"}`}
        >
          <p className="font-medium">{t.message}</p>
          {t.txHash && (
            <p className="mt-1 font-mono text-xs opacity-50">
              TX: {shortHash(t.txHash)}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
