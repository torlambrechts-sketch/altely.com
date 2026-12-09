"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP_NAME } from "@/lib/config";
import { Icon } from "../Icon";
import { useT } from "../Strings";
import { PersonMenu, type MenuPerson } from "../PersonMenu";
import { cn } from "../cn";
import { type NavItem } from "../nav";

/**
 * Shell of the new, simpler app (mockups WS, Betelos theme): a navy rail with labelled icons, then a top bar with the path,
 * search and the person menu. Its modules are the nav_items whose keys start with "s."; nothing from the main app's menus.
 */
export function SimpleShell({ slug, orgName, nav, me, people, isDemo, children }: { slug: string; orgName: string; nav: NavItem[]; me: MenuPerson; people: MenuPerson[]; isDemo: boolean; children: React.ReactNode }) {
  const t = useT();
  const path = usePathname().replace(`/${slug}/`, "");
  // The module and page whose route is the longest prefix of the path (a team space under s/teams/… stays in Teams).
  const under = (route: string | null) => !!route && (path === route.split("?")[0] || path.startsWith(`${route.split("?")[0]}/`));
  const pagesOf = (m: NavItem) => m.children.filter((c) => c.kind === "page");
  const len = (r: string | null) => (r ?? "").length;
  const score = (m: NavItem) => Math.max(0, ...[m, ...pagesOf(m)].map((x) => (under(x.route) ? len(x.route) : 0)));
  const mod = nav.filter((m) => score(m) > 0).sort((a, b) => score(b) - score(a))[0];
  const pages = mod ? pagesOf(mod) : [];
  const page = [...pages].filter((p) => under(p.route)).sort((a, b) => len(b.route) - len(a.route))[0];
  return (
    <div className="flex min-h-screen">
      <nav aria-label={orgName} className="sticky top-0 flex h-screen w-[84px] shrink-0 flex-col items-center gap-1 bg-navy py-4">
        <Link prefetch={false} href={`/${slug}/s/home`} aria-label={APP_NAME} className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-white text-[17px] font-extrabold text-navy">{APP_NAME.slice(0, 1)}</Link>
        {nav.map((m) => {
          const on = mod?.id === m.id;
          return (
            <Link prefetch={false} key={m.id} href={`/${slug}/${m.route ?? ""}`} aria-current={on ? "page" : undefined}
              className={cn("flex w-[70px] flex-col items-center gap-1 rounded-xl py-2 text-[12px] font-semibold text-white hover:bg-navy-2", on && "bg-white text-navy hover:bg-white")}>
              <Icon name={m.icon} size={21} />{m.label}
            </Link>
          );
        })}
      </nav>
      <div className="min-w-0 flex-1">
        <header className="flex h-[72px] items-center gap-4 border-b border-bd bg-white px-8">
          <div className="flex-1 text-[15px] text-t2">{APP_NAME}{mod && <> / <b className="font-semibold text-ink">{mod.label}</b></>}{page && pages.length > 1 && <> / <b className="font-semibold text-ink">{page.label}</b></>}</div>
          <input aria-label={t("common.search")} placeholder={t("app.search")} className="h-10 w-[220px] rounded-btn border border-ibd px-3 text-[15px] outline-none focus:border-navy" />
          <span className="flex h-10 items-center gap-2 rounded-btn border border-navy px-3 text-[15px] font-semibold text-navy"><Icon name="building" size={17} />{orgName}</span>
          <PersonMenu me={me} people={people} isDemo={isDemo} />
        </header>
        <div className="px-8 pb-16">
          {pages.length > 1 && (
            <div role="tablist" aria-label={mod?.label} className="flex gap-9 border-b border-bd pt-6">
              {pages.map((p) => (
                <Link prefetch={false} key={p.id} role="tab" aria-selected={p.id === page?.id} href={`/${slug}/${p.route ?? ""}`}
                  className={cn("-mb-px border-b-[3px] border-transparent pb-3 text-[14.5px] font-bold uppercase tracking-[.03em] text-ink hover:text-navy", p.id === page?.id && "border-navy text-navy")}>{p.label}</Link>
              ))}
            </div>
          )}
          <main className="pt-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
