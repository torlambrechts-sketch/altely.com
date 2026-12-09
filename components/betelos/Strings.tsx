"use client";
import { createContext, useContext, useMemo } from "react";
import { fill } from "@/lib/domain/format";

type Ctx = { t: Record<string, string>; slug: string; prefs: Record<string, unknown>; units?: { id: string; name: string }[] };
const C = createContext<Ctx>({ t: {}, slug: "", prefs: {}, units: [] });

/** Gives client components the org's UI text, slug, the person's saved preferences and the org's units (all from the database). */
export function AppProvider({ t, slug, prefs, units = [], children }: Ctx & { children: React.ReactNode }) {
  const v = useMemo(() => ({ t, slug, prefs, units }), [t, slug, prefs, units]);
  return <C.Provider value={v}>{children}</C.Provider>;
}

export function useApp() {
  return useContext(C);
}

/** Text for a key, with {placeholders} filled. Missing keys show the key so they are easy to spot. */
export function useT() {
  const { t } = useContext(C);
  return (key: string, vars?: Record<string, string | number>) => fill(t[key] ?? key, vars);
}
