"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { Timeline } from "../Timeline";
import { DataTable } from "../DataTable";
import { IconButton } from "../IconButton";
import { PersonAvatar } from "../PersonAvatar";
import { StatusPill } from "../StatusPill";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { shiftWorkspace } from "@/lib/db/portfolioActions";
import { WORKSPACE_STAGES } from "@/lib/domain/enums";
import type { PortfolioVM } from "@/lib/db/portfolio";

const mon = (m: string) => new Date(`${m}-01`).toLocaleDateString("en-GB", { month: "short", year: "2-digit" });

/** Portfolio: Roadmap (priority order, capacity fit, move by a month) and Capacity (people × months). */
export function PortfolioView({ vm, includeProposed }: { vm: PortfolioVM; includeProposed: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  const query = useSearchParams();
  const [view, setView] = useState("road");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({ proposed: includeProposed ? "" : "out" });
  const onValues = (v: FilterValues) => {
    setF(v);
    const p = new URLSearchParams(query.toString());
    if (v.proposed === "out") p.set("proposed", "out"); else p.delete("proposed");
    router.replace(`?${p.toString()}`);
  };
  const items = vm.items.filter((w) => (!f.stage || w.stage === f.stage) && (!q || w.name.toLowerCase().includes(q.toLowerCase())));
  const fitText = (w: PortfolioVM["items"][number]) =>
    w.state === "skip" ? t(`pf.stage.${w.stage}`)
      : w.state === "over" ? t("pf.over", { list: w.issues.filter((i) => !i.role).map((i) => `${i.who} ${mon(i.month)}`).join(", ") })
      : w.state === "hire" ? t("pf.hire", { list: w.issues.map((i) => i.who).join(", ") })
      : t("pf.fits");
  const tone = (v: number, cap: number, role: boolean) => (!v ? "" : role || v > cap ? "off" : v > cap * 0.85 ? "risk" : "on");
  return (
    <ContentBox boxKey="portfolio" title={t("pf.box")} sub={t("plan.items", { n: items.length })}
      actions={<ViewSwitch label={t("pf.box")} options={[{ value: "road", label: t("pf.view.road") }, { value: "cap", label: t("pf.view.cap") }]} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="portfolio" placeholder={t("pf.search")} q={q} onQ={setQ} values={f} onValues={onValues} count={t("plan.items", { n: items.length })}
        filters={[{ key: "stage", label: t("pf.stage"), options: WORKSPACE_STAGES.map((s) => ({ value: s, label: t(`pf.stage.${s}`) })) }, { key: "proposed", label: t("pf.proposed"), options: [{ value: "out", label: t("pf.leaveOut") }] }]} />}>
      {view === "road" && (
        <Timeline label={t("pf.view.road")} rows={items.map((w) => ({
          id: w.id, depth: w.parentId ? 1 : 0, start: w.start, due: w.end, status: w.tone, note: fitText(w),
          label: (
            <span className="flex min-w-0 flex-1 items-center gap-2" data-portfolio={w.name} data-fit={w.state}>
              <span className="w-5 text-right text-[12.5px] text-mut">{w.rank}</span>
              <Link href={`/${slug}/work/workspaces/${w.id}`} className="min-w-0 flex-1 truncate font-semibold text-ink hover:text-navy">{w.name}</Link>
              <span className="text-[12px] text-mut">{t(`pf.stage.${w.stage}`)}</span>
              <IconButton icon="chevron-left" label={`${t("pf.earlier")} ${w.name}`} onClick={() => run(() => shiftWorkspace(slug, w.id, -1))} />
              <IconButton icon="chevron-right" label={`${t("pf.later")} ${w.name}`} onClick={() => run(() => shiftWorkspace(slug, w.id, 1))} />
            </span>
          ),
        }))} />
      )}
      {view === "cap" && (
        <DataTable label={t("pf.view.cap")} rows={vm.load} rowKey={(r) => r.id} columns={[
          { key: "p", header: t("pf.person"), cell: (r) => (
            <span className="flex items-center gap-2" data-person={r.name}>
              {r.role ? <StatusPill status="at_risk" label={t("pf.role")} /> : vm.people[r.id] && <PersonAvatar initials={vm.people[r.id]!.initials} color={vm.people[r.id]!.color} size={24} />}
              <span className="flex flex-col"><b className="font-semibold">{r.name}</b><span className="text-[12.5px] text-mut">{r.role ? t("pf.unfilled") : t("pf.capacity", { n: r.cap })}</span></span>
            </span>
          ) },
          ...vm.months.map((m) => ({ key: m, header: mon(m), align: "center" as const, cell: (r: PortfolioVM["load"][number]) => {
            const v = r.months[m] ?? 0;
            const k = tone(v, r.cap, r.role);
            return v ? <span data-load={`${r.name} ${m}`} data-over={k === "off"} className="inline-block min-w-10 rounded px-1.5 py-0.5 font-semibold" style={{ background: `var(--st-${k}-bg)`, color: `var(--st-${k}-tx)` }}>{v}</span> : null;
          } })),
        ]} />
      )}
    </ContentBox>
  );
}
