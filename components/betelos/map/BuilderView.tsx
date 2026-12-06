"use client";
import Link from "next/link";
import { ContentBox } from "../ContentBox";
import { useApp, useT } from "../Strings";
import type { BuilderCheck } from "@/lib/domain/map";

/** Strategy builder: checks on the strategy with suggestions and a link to fix each. */
export function BuilderView({ checks }: { checks: BuilderCheck[] }) {
  const t = useT();
  const { slug } = useApp();
  return (
    <ContentBox boxKey="builder" title={t("builder.box")} sub={t("builder.sub", { ok: checks.filter((c) => c.ok).length, n: checks.length })}>
      <ul className="m-0 flex list-none flex-col p-0 pt-2">
        {checks.map((c) => (
          <li key={c.key} data-check={c.key} className="grid grid-cols-[28px_1fr_auto] items-start gap-3 border-b border-bd-2 py-3 last:border-0">
            <span className="mt-0.5 grid h-6 w-6 place-items-center rounded-full text-[13px] font-bold text-white" style={{ background: c.ok ? "var(--st-on-dot)" : "var(--st-risk-dot)" }}>{c.ok ? "✓" : "!"}</span>
            <span className="flex flex-col gap-0.5">
              <b className="text-[15.5px] font-semibold text-ink">{t(`builder.${c.key}`)}</b>
              <span className="text-[14px] text-t2">{c.ok ? t("builder.ok") : t(`builder.${c.key}.tip`, { n: c.failing, total: c.total })}</span>
            </span>
            {!c.ok && <Link href={`/${slug}/${c.fix}`} className="mt-0.5 rounded-btn border border-navy px-3 py-1.5 text-[14px] font-semibold text-navy hover:bg-sel">{t("dept.fix")}</Link>}
          </li>
        ))}
      </ul>
    </ContentBox>
  );
}
