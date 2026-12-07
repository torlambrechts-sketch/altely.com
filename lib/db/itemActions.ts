"use server";
import { getCtx } from "./context";
import { itemDetail } from "./itemDetail";

/** Load one item for the drawer (read-only; scoped to the org by getCtx and lib/db). */
export async function loadItem(slug: string, key: string) {
  const ctx = await getCtx(slug);
  return itemDetail(ctx, key);
}
