import { APP_NAME } from "@/lib/config";
import { LogoMark } from "../Logo";
import Link from "next/link";
import { Icon } from "../Icon";
import { fill } from "@/lib/domain/format";

export type T = Record<string, string>;
const tx = (t: T, k: string, v?: Record<string, string | number>) => fill(t[k] ?? k, v);
const btn = "inline-flex h-11 items-center justify-center rounded-control px-5 text-base font-semibold";

/** Public site header: logo, section links, sign in / get started (or open app when signed in). */
export function SiteHeader({ t, appHref }: { t: T; appHref: string | null }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-(--size-topbar) max-w-(--size-content) items-center gap-8 px-8">
        <Link href="/" className="flex items-center gap-3 text-lg font-extrabold text-accent">
          <span className="grid h-9 w-9 place-items-center rounded-box bg-accent"><LogoMark size={22} onDark /></span>
          {APP_NAME}
        </Link>
        <nav aria-label={tx(t, "landing.nav")} className="flex gap-6 text-base font-semibold text-fg-2">
          <a href="#features" className="hover:text-accent">{tx(t, "landing.nav.features")}</a>
          <a href="#how" className="hover:text-accent">{tx(t, "landing.nav.how")}</a>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          {appHref
            ? <Link href={appHref} className={`${btn} bg-accent text-on-accent hover:bg-accent-hover`}>{tx(t, "landing.openApp")}</Link>
            : <>
                <Link href="/sign-in" className={`${btn} text-accent hover:bg-selected`}>{tx(t, "auth.signIn")}</Link>
                <Link href="/sign-up" className={`${btn} bg-accent text-on-accent hover:bg-accent-hover`}>{tx(t, "landing.getStarted")}</Link>
              </>}
        </div>
      </div>
    </header>
  );
}

/** Navy hero with the promise, two calls to action, and a product preview. */
export function Hero({ t, demo }: { t: T; demo: React.ReactNode }) {
  const rows: [string, string, number, string][] = [
    ["landing.preview.r1", "off", 38, "landing.preview.s1"], ["landing.preview.r2", "risk", 45, "landing.preview.s2"],
    ["landing.preview.r3", "on", 76, "landing.preview.s3"], ["landing.preview.r4", "on", 62, "landing.preview.s4"],
  ];
  return (
    <section className="bg-accent text-on-accent">
      <div className="mx-auto grid max-w-(--size-content) grid-cols-[1.05fr_1fr] items-center gap-14 px-8 py-20">
        <div>
          <p className="kicker !text-on-accent">{tx(t, "landing.kicker")}</p>
          <h1 className="m-0 mt-3 text-2xl font-bold">{tx(t, "landing.title")}</h1>
          <p className="m-0 mt-5 max-w-135 text-lg leading-relaxed text-on-accent-soft">{tx(t, "landing.lead")}</p>
          <div className="mt-8 flex items-center gap-3">
            <Link href="/sign-up" className={`${btn} bg-surface text-accent hover:bg-selected`}>{tx(t, "landing.getStarted")}</Link>
            {demo}
          </div>
          <p className="m-0 mt-4 text-sm text-on-accent">{tx(t, "landing.note")}</p>
        </div>
        <div aria-hidden className="rounded-panel bg-surface p-5 text-fg shadow-pop">
          <div className="flex items-center justify-between"><span className="kicker">{tx(t, "landing.preview.kicker")}</span><span className="rounded-control px-2 py-0.5 text-xs font-semibold" style={{ background: "var(--st-on-bg)", color: "var(--st-on-tx)" }}>{tx(t, "landing.preview.chip")}</span></div>
          <b className="mt-1 block text-lg">{tx(t, "landing.preview.title")}</b>
          <div className="mt-4 grid grid-cols-3 gap-3 rounded-box bg-accent p-4 text-on-accent">
            {(["a", "b", "c"] as const).map((k) => <div key={k}><div className="text-xl font-bold">{tx(t, `landing.preview.v${k}`)}</div><div className="text-xs text-on-accent-soft">{tx(t, `landing.preview.l${k}`)}</div></div>)}
          </div>
          <ul className="m-0 mt-3 list-none p-0">
            {rows.map(([k, tone, p, s]) => (
              <li key={k} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-b border-line-subtle py-3 text-sm last:border-0">
                <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full" style={{ background: `var(--st-${tone}-dot)` }} /><span className="truncate">{tx(t, k)}</span><span className="text-xs text-fg-muted">{tx(t, s)}</span></span>
                <span className="h-1.5 w-28 rounded-full bg-track"><span className="block h-1.5 rounded-full" style={{ width: `${p}%`, background: `var(--st-${tone}-dot)` }} /></span>
                <b className="w-12 text-right text-accent">{p} %</b>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

const FEATURES = [["compass", "f1"], ["network", "f2"], ["history", "f3"], ["square-check", "f4"], ["users", "f5"], ["layout-grid", "f6"]] as const;

export function FeatureGrid({ t }: { t: T }) {
  return (
    <section id="features" className="mx-auto max-w-(--size-content) px-8 py-20">
      <p className="kicker">{tx(t, "landing.features.kicker")}</p>
      <h2 className="m-0 mt-2 max-w-180 text-2xl font-bold leading-tight text-fg">{tx(t, "landing.features.title")}</h2>
      <div className="mt-10 grid grid-cols-3 gap-5">
        {FEATURES.map(([icon, k]) => (
          <article key={k} className="rounded-box border border-line bg-surface p-6 shadow-box">
            <span className="grid h-11 w-11 place-items-center rounded-box bg-selected text-accent"><Icon name={icon} size={22} /></span>
            <h3 className="m-0 mt-4 text-lg font-bold text-fg">{tx(t, `landing.${k}.title`)}</h3>
            <p className="m-0 mt-2 text-base leading-relaxed text-fg-2">{tx(t, `landing.${k}.body`)}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function Steps({ t }: { t: T }) {
  return (
    <section id="how" className="border-y border-line bg-surface">
      <div className="mx-auto max-w-(--size-content) px-8 py-20">
        <p className="kicker">{tx(t, "landing.how.kicker")}</p>
        <h2 className="m-0 mt-2 text-2xl font-bold text-fg">{tx(t, "landing.how.title")}</h2>
        <ol className="m-0 mt-10 grid list-none grid-cols-3 gap-8 p-0">
          {[1, 2, 3].map((n) => (
            <li key={n} className="flex flex-col gap-2">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-accent text-base font-bold text-on-accent">{n}</span>
              <h3 className="m-0 mt-2 text-lg font-bold text-fg">{tx(t, `landing.s${n}.title`)}</h3>
              <p className="m-0 text-base leading-relaxed text-fg-2">{tx(t, `landing.s${n}.body`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function CtaBand({ t, demo }: { t: T; demo: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-(--size-content) px-8 py-20">
      <div className="flex items-center justify-between gap-8 rounded-panel bg-accent px-10 py-12 text-on-accent">
        <div><h2 className="m-0 text-xl font-bold">{tx(t, "landing.cta.title")}</h2><p className="m-0 mt-2 text-base text-on-accent-soft">{tx(t, "landing.cta.body")}</p></div>
        <div className="flex shrink-0 gap-3"><Link href="/sign-up" className={`${btn} bg-surface text-accent hover:bg-selected`}>{tx(t, "landing.getStarted")}</Link>{demo}</div>
      </div>
    </section>
  );
}

export function SiteFooter({ t }: { t: T }) {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-(--size-content) items-center justify-between px-8 py-8 text-sm text-fg-muted">
        <span>{tx(t, "landing.footer", { year: new Date().getFullYear(), app: APP_NAME })}</span>
        <span>{tx(t, "landing.footer.eu")}</span>
      </div>
    </footer>
  );
}
