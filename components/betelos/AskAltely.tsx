"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Modal } from "./Modal";
import { Icon } from "./Icon";
import { StatusMark } from "./home/Okr";
import { useApp, useT } from "./Strings";
import { flatten, type NavItem } from "./nav";
import { askAltely } from "@/lib/db/ask";
import { askIntent, type AskItem } from "@/lib/domain/ask";

/**
 * Ask Altely in the top bar (spec: "search and questions"): search objectives, key results, people and pages, or ask
 * "what is off track?", "my key results at risk", "no check-in yet". Opens with the button or Ctrl/⌘ + K.
 */
export function AskAltely({ nav }: { nav: NavItem[] }) {
  const t = useT();
  const { slug } = useApp();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [res, setRes] = useState<{ answer: string | null; items: AskItem[] }>({ answer: null, items: [] });
  const [pending, start] = useTransition();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(true); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!q.trim()) { setRes({ answer: null, items: [] }); return; }
    const id = setTimeout(() => start(async () => setRes(await askAltely(slug, q))), 200);
    return () => clearTimeout(id);
  }, [q, slug]);
  const pages = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? flatten(nav).filter((i) => (i.kind === "page" || i.kind === "tab") && i.route && i.label.toLowerCase().includes(s)).slice(0, 5) : [];
  }, [q, nav]);
  const close = () => { setOpen(false); setQ(""); };
  // F8: any text that is not a question can become a drafted objective.
  const goal = q.trim();
  const canDraft = goal.length >= 3 && !res.answer && !askIntent(goal).priorities;
  const kindLabel = (k: AskItem["kind"]) => t(`ask.kind.${k}`);

  return (
    <>
      <button onClick={() => setOpen(true)} className="flex h-10 items-center gap-2 rounded-control border border-accent px-4 text-sm font-semibold text-accent hover:bg-selected" data-ask-altely>
        <Icon name="sparkles" size={17} />{t("ask.button")}
      </button>
      <Modal open={open} onOpenChange={(o) => (o ? setOpen(true) : close())} title={t("ask.title")}>
        <label className="flex items-center gap-2 rounded-control border border-line-input px-3 focus-within:border-accent">
          <Icon name="search" size={17} />
          <span className="sr-only">{t("ask.title")}</span>
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("ask.placeholder")} className="h-10 w-full bg-transparent text-base text-fg outline-none placeholder:text-fg-muted" data-ask-input />
        </label>
        {!q.trim() && <p className="m-0 text-sm text-fg-muted">{t("ask.hint")}</p>}
        {res.answer && <p className="m-0 font-semibold text-fg" data-ask-answer>{res.answer}</p>}
        {canDraft && <Link prefetch={false} href={`/${slug}/execution?draft=${encodeURIComponent(goal)}`} onClick={close} className="flex items-center gap-3 rounded-control px-3 py-2 text-accent hover:bg-soft focus:bg-soft" data-ask-draft>
          <Icon name="sparkles" size={17} /><span className="truncate">{t("ask.draft", { goal })}</span></Link>}
        {q.trim() && !pending && !res.items.length && !pages.length && !canDraft && <p className="m-0 text-sm text-fg-muted">{t("ask.none")}</p>}
        {(res.items.length > 0 || pages.length > 0) && (
          <ul className="m-0 flex list-none flex-col gap-1 p-0" data-ask-results>
            {res.items.map((x) => (
              <li key={`${x.kind}:${x.id}`}>
                <Link prefetch={false} href={`/${slug}/${x.href}`} onClick={close} className="flex items-center gap-3 rounded-control px-3 py-2 hover:bg-soft focus:bg-soft" data-ask-item={x.label}>
                  {x.kind === "kr" ? <StatusMark status={(x.status ?? null) as never} /> : x.kind === "priority" ? <Icon name="sparkles" size={13} /> : <span className="w-3" aria-hidden />}
                  <span className="flex min-w-0 flex-col"><span className="truncate text-fg">{x.label}</span>{x.sub && <span className="truncate text-xs text-fg-muted">{x.sub}</span>}</span>
                  <span className="ml-auto text-xs uppercase tracking-caps text-fg-muted">{kindLabel(x.kind)}</span>
                </Link>
              </li>
            ))}
            {pages.map((p) => (
              <li key={p.id}>
                <Link prefetch={false} href={`/${slug}/${p.route}`} onClick={close} className="flex items-center gap-3 rounded-control px-3 py-2 hover:bg-soft focus:bg-soft" data-ask-item={p.label}>
                  <span className="w-3" aria-hidden /><span className="text-fg">{p.label}</span>
                  <span className="ml-auto text-xs uppercase tracking-caps text-fg-muted">{kindLabel("page")}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </>
  );
}
