"use server";
import { z } from "zod";
import { getCtx } from "./context";
import { timelineFor } from "./history";
import { canSee } from "./visibility";
import type { TimelineRow } from "@/components/betelos/home/types";

const Input = z.object({ on: z.enum(["objective", "kr"]), id: z.string().min(1).max(64) });

/** The History tab of a drawer: loaded when the tab opens. */
export async function loadTimeline(slug: string, on: string, id: string): Promise<TimelineRow[]> {
  const ctx = await getCtx(slug);
  const i = Input.parse({ on, id });
  if (!(await canSee(ctx, i.on, i.id))) return [];
  return timelineFor(ctx, i.on, i.id);
}
