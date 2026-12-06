import { APP_NAME } from "@/lib/config";
import Link from "next/link";
import { Icon } from "../Icon";
import { fill } from "@/lib/domain/format";

export type T = Record<string, string>;
const tx = (t: T, k: string, v?: Record<string, string | number>) => fill(t[k] ?? k, v);
const btn = "inline-flex h-11 items-center justify-center rounded-btn px-5 text-[15px] font-semibold";

/** Public site header: logo, section links, sign in / get started (or open app when signed in). */
export function SiteHeader({ t, appHref }: { t: T; appHref: string | null }) {
  return (
    <header className="sticky top-0 z-40 border-b border-bd bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1200px] items-center gap-8 px-8">
        <Link href="/" className="flex items-center gap-2.5 text-[20px] font-extrabold text-navy">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy text-white">{APP_NAME.slice(0, 1)}</span>
          {APP_NAME}
        </Link>
        <nav aria-label={tx(t, "landing.nav")} className="flex gap-6 text-[15px] font-semibold text-t2">
          <a href="#features" className="hover:text-navy">{tx(t, "landing.nav.features")}</a>
          <a href="#how" className="hover:text-navy">{tx(t, "landing.nav.how")}</a>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          {appHref
            ? <Link href={appHref} className={`${btn} bg-navy text-white hover:bg-navy-2`}>{tx(t, "landing.openApp")}</Link>
            : <>
                <Link href="/sign-in" className={`${btn} text-navy hover:bg-sel`}>{tx(t, "auth.signIn")}</Link>
                <Link href="/sign-up" className={`${btn} bg-navy text-white hover:bg-navy-2`}>{tx(t, "landing.getStarted")}</Link>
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
    <section className="bg-navy text-white">
      <div className="mx-auto grid max-w-[1200px] grid-cols-[1.05fr_1fr] items-center gap-14 px-8 py-20">
        <div>
          <p className="kicker !text-on-navy">{tx(t, "landing.kicker")}</p>
          <h1 className="m-0 mt-3 text-[52px] font-bold leading-[1.08]">{tx(t, "landing.title")}</h1>
          <p className="m-0 mt-5 max-w-[540px] text-[19px] leading-relaxed text-on-navy-2">{tx(t, "landing.lead")}</p>
          <div className="mt-8 flex items-center gap-3">
            <Link href="/sign-up" className={`${btn} bg-white text-navy hover:bg-sel`}>{tx(t, "landing.getStarted")}</Link>
            {demo}
          </div>
          <p className="m-0 mt-4 text-[14px] text-on-navy">{tx(t, "landing.note")}</p>
        </div>
        <div aria-hidden className="rounded-[18px] bg-white p-5 text-ink shadow-pop">
          <div className="flex items-center justify-between"><span className="kicker">{tx(t, "landing.preview.kicker")}</span><span className="rounded-md px-2 py-0.5 text-[12px] font-semibold" style={{ background: "var(--sc-approved-bg)", color: "var(--sc-approved-tx)" }}>{tx(t, "landing.preview.chip")}</span></div>
          <b className="mt-1 block text-[20px]">{tx(t, "landing.preview.title")}</b>
          <div className="mt-4 grid grid-cols-3 gap-3 rounded-box bg-navy p-4 text-white">
            {(["a", "b", "c"] as const).map((k) => <div key={k}><div className="text-[24px] font-bold">{tx(t, `landing.preview.v${k}`)}</div><div className="text-[12.5px] text-on-navy-2">{tx(t, `landing.preview.l${k}`)}</div></div>)}
          </div>
          <ul className="m-0 mt-3 list-none p-0">
            {rows.map(([k, tone, p, s]) => (
              <li key={k} className="grid grid-cols-[1fr_110px_44px] items-center gap-3 border-b border-bd-2 py-2.5 text-[14px] last:border-0">
                <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full" style={{ background: `var(--st-${tone}-dot)` }} /><span className="truncate">{tx(t, k)}</span><span className="text-[12px] text-mut">{tx(t, s)}</span></span>
                <span className="h-1.5 rounded-full bg-[var(--track)]"><span className="block h-1.5 rounded-full" style={{ width: `${p}%`, background: `var(--st-${tone}-dot)` }} /></span>
                <b className="text-right text-navy">{p} %</b>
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
    <section id="features" className="mx-auto max-w-[1200px] px-8 py-20">
      <p className="kicker">{tx(t, "landing.features.kicker")}</p>
      <h2 className="m-0 mt-2 max-w-[720px] text-[34px] font-bold leading-tight text-ink">{tx(t, "landing.features.title")}</h2>
      <div className="mt-10 grid grid-cols-3 gap-5">
        {FEATURES.map(([icon, k]) => (
          <article key={k} className="rounded-box border border-bd bg-white p-6 shadow-box">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-sel text-navy"><Icon name={icon} size={22} /></span>
            <h3 className="m-0 mt-4 text-[18px] font-bold text-ink">{tx(t, `landing.${k}.title`)}</h3>
            <p className="m-0 mt-2 text-[15px] leading-relaxed text-t2">{tx(t, `landing.${k}.body`)}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function Steps({ t }: { t: T }) {
  return (
    <section id="how" className="border-y border-bd bg-white">
      <div className="mx-auto max-w-[1200px] px-8 py-20">
        <p className="kicker">{tx(t, "landing.how.kicker")}</p>
        <h2 className="m-0 mt-2 text-[34px] font-bold text-ink">{tx(t, "landing.how.title")}</h2>
        <ol className="m-0 mt-10 grid list-none grid-cols-3 gap-8 p-0">
          {[1, 2, 3].map((n) => (
            <li key={n} className="flex flex-col gap-2">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-navy text-[17px] font-bold text-white">{n}</span>
              <h3 className="m-0 mt-2 text-[18px] font-bold text-ink">{tx(t, `landing.s${n}.title`)}</h3>
              <p className="m-0 text-[15px] leading-relaxed text-t2">{tx(t, `landing.s${n}.body`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function CtaBand({ t, demo }: { t: T; demo: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-[1200px] px-8 py-20">
      <div className="flex items-center justify-between gap-8 rounded-[18px] bg-navy px-10 py-12 text-white">
        <div><h2 className="m-0 text-[30px] font-bold">{tx(t, "landing.cta.title")}</h2><p className="m-0 mt-2 text-[17px] text-on-navy-2">{tx(t, "landing.cta.body")}</p></div>
        <div className="flex shrink-0 gap-3"><Link href="/sign-up" className={`${btn} bg-white text-navy hover:bg-sel`}>{tx(t, "landing.getStarted")}</Link>{demo}</div>
      </div>
    </section>
  );
}

export function SiteFooter({ t }: { t: T }) {
  return (
    <footer className="border-t border-bd">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between px-8 py-8 text-[14px] text-mut">
        <span>{tx(t, "landing.footer", { year: new Date().getFullYear(), app: APP_NAME })}</span>
        <span>{tx(t, "landing.footer.eu")}</span>
      </div>
    </footer>
  );
}
