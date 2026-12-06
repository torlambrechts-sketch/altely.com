"use client";
import { useToast } from "./Toast";
import { useApp } from "./Strings";
import { undo, type Result } from "@/lib/db/actions";

/** Every write: run the server action (it revalidates the page), then show a toast with Undo. */
export function useWrite() {
  const toast = useToast();
  const { slug } = useApp();
  const run = async (p: Promise<Result>): Promise<Result> => {
    const r = await p;
    if (r.ok) {
      toast({ text: r.message, undo: r.ok && r.undo ? async () => { await undo(slug, r.undo!); } : undefined });
    }
    return r;
  };
  return { run };
}
