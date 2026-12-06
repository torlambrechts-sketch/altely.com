"use client";
import { useMemo, useState } from "react";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { Select } from "../Field";
import { PersonAvatar } from "../PersonAvatar";
import { EmptyState } from "../EmptyState";
import { useT } from "../Strings";
import { compareSnapshots, type FoundationSnapshot } from "@/lib/domain/department";

export type HistoryItem = { id: string; at: number; actor: string; initials: string; color: string; actorId: string | null; kind: string; entityType: string; name: string | null; section: string | null; field: string | null; before: unknown; after: unknown; version: number | null };
export type VersionSnap = { value: string; label: string; snapshot: FoundationSnapshot };

/** History tab: Timeline (events by day, before → after) and Compare (two versions, section by section). */
export function HistoryView({ events, versions, names }: { events: HistoryItem[]; versions: VersionSnap[]; names: Record<string, string> }) {
  const t = useT();
  const [mode, setMode] = useState("timeline");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [a, setA] = useState(versions[1]?.value ?? versions[0]?.value ?? "");
  const [b, setB] = useState(versions[0]?.value ?? "");
  const [only, setOnly] = useState(true);
  const show = (v: unknown) => (v == null || v === "" ? "—" : typeof v === "boolean" ? t(v ? "common.yes" : "common.no") : names[String(v)] ?? String(v));

  const list = useMemo(() => events.filter((e) =>
    (!q || `${e.name ?? ""} ${e.field ?? ""} ${String(e.before ?? "")} ${String(e.after ?? "")} ${e.actor}`.toLowerCase().includes(q.toLowerCase())) &&
    (!f.section || e.section === f.section) && (!f.person || e.actorId === f.person) && (!f.type || e.kind === f.type)), [events, q, f]);
  const days = useMemo(() => {
    const g = new Map<string, HistoryItem[]>();
    for (const e of list) { const d = new Date(e.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); g.set(d, [...(g.get(d) ?? []), e]); }
    return [...g.entries()];
  }, [list]);
  const uniq = <T,>(xs: T[]) => [...new Set(xs)];

  const va = versions.find((v) => v.value === a), vb = versions.find((v) => v.value === b);
  const sections = va && vb ? compareSnapshots(va.snapshot, vb.snapshot, (id) => (id ? names[id] ?? "" : "")) : [];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <ViewSwitch label={t("fnd.tab.history")} options={[{ value: "timeline", label: t("hist.timeline") }, { value: "compare", label: t("hist.compare") }]} value={mode} onChange={setMode} />
      </div>
      {mode === "timeline" && <>
        <div className="rounded-btn border border-bd px-3">
          <FilterBar filterSetId="history" placeholder={t("hist.search")} q={q} onQ={setQ} values={f} onValues={setF} count={t("hist.count", { n: list.length })}
            filters={[
              { key: "section", label: t("hist.section"), options: uniq(events.map((e) => e.section).filter(Boolean) as string[]).map((s) => ({ value: s, label: t(`section.${s}`) })) },
              { key: "person", label: t("hist.person"), options: uniq(events.filter((e) => e.actorId).map((e) => `${e.actorId}|${e.actor}`)).map((x) => ({ value: x.split("|")[0]!, label: x.split("|")[1]! })) },
              { key: "type", label: t("hist.type"), options: uniq(events.map((e) => e.kind)).map((k) => ({ value: k, label: t(`event.${k}`) })) },
            ]} />
        </div>
        {!list.length && <EmptyState title={t("fnd.history.empty")} />}
        {days.map(([day, es]) => (
          <section key={day}>
            <h3 className="kicker mb-1 mt-3">{day}</h3>
            <ul className="m-0 list-none p-0">
              {es.map((e) => (
                <li key={e.id} data-event={e.kind} className="grid grid-cols-[52px_28px_1fr] items-start gap-3 border-b border-bd-2 py-2.5 text-[14.5px]">
                  <span className="pt-0.5 text-[13px] text-mut">{new Date(e.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
                  <PersonAvatar initials={e.initials} color={e.color} size={26} />
                  <span className="flex flex-col gap-1">
                    <span><b className="font-semibold">{e.actor}</b> · {t(`event.${e.kind}`)} {t(`entity.${e.entityType}`)}{e.name ? ` · ${e.name}` : ""}{e.kind === "started" || e.kind === "approved" || e.kind === "sent" ? ` · ${t("hist.version", { v: e.version ?? "" })}` : ""}
                      {e.section && <span className="ml-2 rounded bg-soft px-1.5 py-0.5 text-[12px] text-t2">{t(`section.${e.section}`)}</span>}
                    </span>
                    {(e.before != null || e.after != null) && e.kind === "edited" && (
                      <span className="flex flex-wrap items-center gap-2 text-[14px]">
                        {e.field && <span className="text-mut">{t(`field.${e.field}`)}:</span>}
                        <s className="text-[var(--st-off-tx)]">{show(e.before)}</s>→<span className="text-[var(--st-on-tx)]">{show(e.after)}</span>
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </>}
      {mode === "compare" && <>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-[13px] font-semibold text-mut">{t("hist.versionA")}<Select aria-label={t("hist.versionA")} className="w-[240px]" options={versions} value={a} onChange={setA} /></label>
          <label className="flex flex-col gap-1 text-[13px] font-semibold text-mut">{t("hist.versionB")}<Select aria-label={t("hist.versionB")} className="w-[240px]" options={versions} value={b} onChange={setB} /></label>
          <label className="flex h-9 items-center gap-2 text-[14.5px] text-t2"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} />{t("hist.onlyChanges")}</label>
        </div>
        {sections.filter((s) => !only || s.changed).map((s) => (
          <section key={s.section} data-section={s.section} className="rounded-btn border border-bd">
            <h3 className="m-0 border-b border-bd-2 px-3 py-2 text-[15px] font-bold">{t(`section.${s.section}`)}</h3>
            <table className="w-full border-collapse text-[14px]">
              <thead><tr className="text-left text-[13px] text-mut"><th className="w-[28%] px-3 py-2 font-semibold">{t("hist.field")}</th><th className="px-3 py-2 font-semibold">{va?.label}</th><th className="px-3 py-2 font-semibold">{vb?.label}</th></tr></thead>
              <tbody>
                {s.rows.filter((r) => !only || r.changed).map((r) => (
                  <tr key={r.field} className="border-t border-bd-2 align-top">
                    <td className="px-3 py-2 font-semibold">{t(`field.${r.field}`) === `field.${r.field}` ? r.field : t(`field.${r.field}`)}</td>
                    <td className={`px-3 py-2 ${r.changed ? "text-[var(--st-off-tx)]" : "text-t2"}`}>{r.a || "—"}</td>
                    <td className={`px-3 py-2 ${r.changed ? "text-[var(--st-on-tx)]" : "text-t2"}`}>{r.b || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
        {only && sections.some((s) => !s.changed) && <p className="m-0 text-[14px] text-mut">{t("hist.unchanged")}: {sections.filter((s) => !s.changed).map((s) => t(`section.${s.section}`)).join(", ")}</p>}
      </>}
    </div>
  );
}
