"use client";
import { createContext, useCallback, useContext, useState } from "react";
import { useT } from "./Strings";

type Toast = { id: number; text: string; undo?: () => Promise<void> | void };
const C = createContext<(t: Omit<Toast, "id">) => void>(() => {});

/** Every write calls toast({ text, undo }). */
export function useToast() {
  return useContext(C);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const t = useT();
  const push = useCallback((x: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setList((l) => [...l, { ...x, id }]);
    setTimeout(() => setList((l) => l.filter((y) => y.id !== id)), 8000);
  }, []);
  return (
    <C.Provider value={push}>
      {children}
      <div className="fixed bottom-6 left-1/2 z-80 flex -translate-x-1/2 flex-col gap-2" role="status" aria-live="polite" data-toasts>
        {list.map((x) => (
          <div key={x.id} className="flex min-w-80 items-center gap-4 rounded-box bg-fg px-4 py-3 text-sm text-on-accent shadow-pop">
            <span className="flex-1">{x.text}</span>
            {x.undo && (
              <button
                className="font-bold text-on-accent hover:underline"
                onClick={async () => {
                  setList((l) => l.filter((y) => y.id !== x.id));
                  try { await x.undo?.(); } catch (e) { console.error("undo failed", e); }
                }}
              >
                {t("common.undo")}
              </button>
            )}
            <button aria-label={t("common.close")} className="opacity-70 hover:opacity-100" onClick={() => setList((l) => l.filter((y) => y.id !== x.id))}>
              ×
            </button>
          </div>
        ))}
      </div>
    </C.Provider>
  );
}
