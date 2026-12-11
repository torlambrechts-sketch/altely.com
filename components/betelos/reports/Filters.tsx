"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useT } from "../Strings";
import { FilterBar } from "../FilterBar";
import { FILTER_STATUSES } from "@/lib/domain/okrFilters";
import { OBJECTIVE_KINDS } from "@/lib/domain/enums";
import { REPORT_FILTER_KEYS } from "@/lib/domain/reports";

type Option = { value: string; label: string };

/** The report filter line (F11): search, owner, priority, status and type. Kept in the link (?q=, ?f.*), so a saved or shared report keeps them. */
export function ReportFilters({ owners, priorities, count }: { owners: Option[]; priorities: Option[]; count?: number }) {
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const values = Object.fromEntries(REPORT_FILTER_KEYS.map((k) => [k, sp.get(`f.${k}`) ?? ""]));
  const go = (next: { q?: string; values?: Record<string, string> }) => {
    const u = new URLSearchParams(sp);
    const nq = next.q ?? q; if (nq) u.set("q", nq); else u.delete("q");
    for (const k of REPORT_FILTER_KEYS) { const v = (next.values ?? values)[k]; if (v) u.set(`f.${k}`, v); else u.delete(`f.${k}`); }
    router.replace(`${path}?${u}`, { scroll: false });
  };
  // Search waits for a pause in typing before the report reloads.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const id = setTimeout(() => go({ q }), 300);
    return () => clearTimeout(id);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div data-page-toolbar data-report-filters>
      <FilterBar filterSetId="reports" placeholder={t("reports.filterSearch")} q={q} onQ={setQ}
        inline={[
          { key: "owner", label: t("outline.owner"), all: t("reports.all"), options: owners },
          { key: "priority", label: t("reports.priority"), all: t("reports.all"), options: priorities },
          { key: "status", label: t("outline.status"), all: t("reports.all"), options: FILTER_STATUSES.map((s) => ({ value: s, label: t(`okr.status.${s}`) })) },
          { key: "type", label: t("reports.type"), all: t("reports.all"), options: OBJECTIVE_KINDS.map((k) => ({ value: k, label: t(`history.value.kind.${k}`) })) },
        ]}
        values={values} onValues={(v) => go({ values: v })}
        count={count === undefined ? undefined : t("reports.krsShown", { n: count })} />
    </div>
  );
}
