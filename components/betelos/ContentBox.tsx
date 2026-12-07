"use client";
import { useState, useTransition } from "react";
import { useApp, useT } from "./Strings";
import { setPref } from "@/lib/db/actions";
import { Icon } from "./Icon";
import { cn } from "./cn";

/** Collapsible content box (white). The navy box is the page overview: PageHeader `overview`. Collapsed state is remembered per person (user_prefs `box:<key>`). */
export function ContentBox({ boxKey, title, sub, actions, bar, children }: { boxKey: string; title: string; sub?: string; actions?: React.ReactNode; bar?: React.ReactNode; children: React.ReactNode }) {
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
    <section data-box={boxKey} className={"mb-5 rounded-box border border-bd bg-white shadow-box"}>
      <header className={cn("flex items-center gap-3 py-3 pl-[18px] pr-3.5", !min && "border-b border-bd-2")}>
        <div className="flex min-w-[160px] flex-1 items-baseline gap-2.5">
          <h2 className={"m-0 text-[18px] font-bold text-ink"}>{title}</h2>
          {sub && <span className={"text-[13px] text-mut"}>{sub}</span>}
        </div>
        {!min && actions && <div className="flex items-center gap-2.5">{actions}</div>}
        <button
          onClick={toggle}
          aria-expanded={!min}
          aria-label={min ? t("common.expand") : t("common.collapse")}
          className={"grid h-9 w-9 place-items-center rounded border border-ibd bg-white text-navy hover:bg-soft"}
        >
          <Icon name={min ? "chevron-down" : "chevron-up"} size={18} />
        </button>
      </header>
      {!min && bar && <div className={cn("border-b border-bd-2 bg-[var(--bg)]/40 px-3.5 py-1")}>{bar}</div>}
      {!min && <div className="px-3.5 pb-3.5 pt-1.5">{children}</div>}
    </section>
  );
}
