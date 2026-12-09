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
    <section data-box={boxKey} className={"rounded-box border border-line bg-surface shadow-box"}>
      <header className={cn("flex items-center gap-3 py-3 pl-4.5 pr-4", !min && "border-b border-line-subtle")}>
        <div className="flex min-w-40 flex-1 items-baseline gap-3">
          <h2 className={"m-0 text-lg font-bold text-fg"}>{title}</h2>
          {sub && <span className={"text-sm text-fg-muted"}>{sub}</span>}
        </div>
        {!min && actions && <div className="flex items-center gap-3">{actions}</div>}
        <button
          onClick={toggle}
          aria-expanded={!min}
          aria-label={min ? t("common.expand") : t("common.collapse")}
          className={"grid h-9 w-9 place-items-center rounded-control border border-line-input bg-surface text-accent hover:bg-soft"}
        >
          <Icon name={min ? "chevron-down" : "chevron-up"} size={18} />
        </button>
      </header>
      {!min && bar && <div className={cn("border-b border-line-subtle bg-page/40 px-4 py-1")}>{bar}</div>}
      {!min && <div className="px-4 pb-4 pt-2">{children}</div>}
    </section>
  );
}
