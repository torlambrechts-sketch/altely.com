"use server";
import { z } from "zod";
import { getCtx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { importRef } from "./okrImport";
import { getPeriods } from "./periods";
import { canManageOrg } from "@/lib/domain/permissions";
import { parseCsv } from "@/lib/domain/csvImport";
import { IMPORT_FIELDS, validateOkrImport, groupImport } from "@/lib/domain/okrImport";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const MappingInput = z.object(Object.fromEntries(IMPORT_FIELDS.map((f) => [f, z.number().int().min(-1).max(50)])) as Record<(typeof IMPORT_FIELDS)[number], z.ZodNumber>);

/** Import OKRs from a CSV (AC17): bad rows are skipped, the rest become Draft objectives with their key results in the planning period (next, else current). Admins only; Undo removes them all. */
export async function importOkrs(slug: string, csv: string, mapping: unknown): Promise<Result> {
  const ctx = await getCtx(slug);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  if (!canManageOrg(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const m = MappingInput.safeParse(mapping);
  if (!m.success || csv.length > 200_000) return { ok: false, message: t("okrImport.err.invalid") };
  const { ok } = validateOkrImport(parseCsv(csv), m.data, await importRef(ctx));
  const objs = groupImport(ok);
  if (!objs.length) return { ok: false, message: t("okrImport.err.nothing") };
  const ps = await getPeriods(ctx.org.id);
  const period = ps.find((p) => p.state === "next") ?? ps.find((p) => p.state === "current") ?? null;
  const ops: UndoOp[] = [];
  let krs = 0;
  for (const [i, o] of objs.entries()) {
    const r = await writeWithEvents.insert(ctx, "objectives", { unitId: o.unitId, title: o.title.slice(0, 120), ownerId: o.ownerId, periodId: period?.id ?? null, approval: "draft", sort: 900 + i }, { section: "okrs", unitId: o.unitId });
    ops.unshift(...r.undo);
    for (const [j, k] of o.krs.entries()) {
      const kr = await writeWithEvents.insert(ctx, "keyResults", { objectiveId: r.id, unitId: o.unitId, title: k.keyResult.slice(0, 120), ownerId: k.ownerId ?? o.ownerId, format: k.format, startValue: k.start, target: k.target, direction: k.target < k.start ? "decrease" : "increase", sort: j }, { section: "okrs", unitId: o.unitId });
      ops.unshift(...kr.undo); krs++;
    }
  }
  return { ok: true, message: t("okrImport.toast", { objs: t(objs.length === 1 ? "okrImport.obj1" : "okrImport.objN", { n: objs.length }), krs: t(krs === 1 ? "okrImport.kr1" : "okrImport.krN", { n: krs }), period: period?.label ?? "" }), undo: signUndo({ kind: "ops", ops }) };
}
