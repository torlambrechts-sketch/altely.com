"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "./Toast";
import { useApp } from "./Strings";
import { undo, type Result } from "@/lib/db/actions";
import { navSettled } from "./drawer/useItem";

type Run = (p: () => Promise<Result>) => Promise<Result>;
const C = createContext<Run>(async (p) => p());

/**
 * Serialises writes: each write waits for the previous write and its page refresh to finish.
 * Without this, a refresh started before a write could land after it and show stale data.
 */
export function WriteProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const waiters = useRef<(() => void)[]>([]);
  useEffect(() => {
    if (!pending) { const w = waiters.current; waiters.current = []; w.forEach((f) => f()); }
  }, [pending]);
  // A refresh whose transition never shows as pending would block every later write (an Undo click then does nothing),
  // so stop waiting after a few seconds.
  const refreshed = () => Promise.race([
    new Promise<void>((resolve) => { waiters.current.push(resolve); start(() => router.refresh()); }),
    new Promise<void>((resolve) => setTimeout(resolve, 3000)),
  ]);
  const run: Run = useCallback((p) => {
    const next = chain.current.then(async () => { await navSettled(); const r = await p(); await refreshed(); return r; });
    chain.current = next.catch(() => undefined);
    return next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);
  return <C.Provider value={run}>{children}</C.Provider>;
}

/** Every write: run the server action, refresh the page data once, then show a toast with Undo. */
export function useWrite() {
  const serial = useContext(C);
  const toast = useToast();
  const { slug } = useApp();
  const run = async (action: Promise<Result> | (() => Promise<Result>)): Promise<Result> => {
    const r = await serial(typeof action === "function" ? action : () => action);
    // Views that load data on the client (the item drawer) listen for this to reload.
    if (r.ok && typeof window !== "undefined") window.dispatchEvent(new Event("bt-write"));
    if (r.ok) toast({ text: r.message, undo: r.undo ? async () => { await serial(async () => { await undo(slug, r.undo!); return { ok: true, message: "" }; }); window.dispatchEvent(new Event("bt-write")); } : undefined });
    return r;
  };
  return { run };
}
