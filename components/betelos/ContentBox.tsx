"use client";
import { useState, useTransition } from "react";
import { useApp, useT } from "./Strings";
import { setPref } from "@/lib/db/actions";
import { Icon } from "./Icon";
import { cn } from "./cn";

/** Collapsible content box. Collapsed state is remembered per person (user_prefs `box:<key>`). */
export function ContentBox({ boxKey, title, sub, actions, bar, children, navy = false }: { boxKey: string; title: string; sub?: string; actions?: React.ReactNode; bar?: React.ReactNode; children: React.ReactNode; navy?: boolean }) {
  const { prefs, slug } = useApp();
  const t = useT();
  const [min, setMin] = useState(prefs[`box:${boxKey}`] === "min");
  const [, start] = useTransition();
  const toggle = () => {
    const next = !min;
    setMin(next);
    start(() => setPref(slug, `box:${boxKey}`, next ? "min" : "open"));
  };
  return (
    <section data-box={boxKey} className={cn("mb-5 rounded-box border shadow-box", navy ? "border-navy bg-navy text-white" : "border-bd bg-white")}>
      <header className={cn("flex items-center gap-3 py-3 pl-[18px] pr-3.5", !min && !navy && "border-b border-bd-2")}>
        <div className="flex min-w-[160px] flex-1 items-baseline gap-2.5">
          <h2 className={cn("m-0 text-[18px] font-bold", navy ? "text-white" : "text-ink")}>{title}</h2>
          {sub && <span className={cn("text-[13px]", navy ? "text-on-navy-2" : "text-mut")}>{sub}</span>}
        </div>
        {!min && actions && <div className="flex items-center gap-2.5">{actions}</div>}
        <button
          onClick={toggle}
          aria-expanded={!min}
          aria-label={min ? t("common.expand") : t("common.collapse")}
          className={cn("grid h-9 w-9 place-items-center rounded border", navy ? "border-white/35 text-white hover:bg-white/10" : "border-ibd bg-white text-navy hover:bg-soft")}
        >
          <Icon name={min ? "chevron-down" : "chevron-up"} size={18} />
        </button>
      </header>
      {!min && bar && <div className={cn("border-b border-bd-2 bg-[var(--bg)]/40 px-3.5 py-1")}>{bar}</div>}
      {!min && <div className="px-3.5 pb-3.5 pt-1.5">{children}</div>}
    </section>
  );
}
