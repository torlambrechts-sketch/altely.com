"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP_NAME } from "@/lib/config";
import { Icon } from "../Icon";
import { useT } from "../Strings";
import { PersonMenu, type MenuPerson } from "../PersonMenu";
import { cn } from "../cn";
import { locate, type NavItem } from "../nav";

/**
 * Shell of the new, simpler app (mockups WS, Betelos theme): a navy rail with labelled icons, then a top bar with the path,
 * search and the person menu. Its modules are the nav_items whose keys start with "s."; nothing from the main app's menus.
 */
export function SimpleShell({ slug, orgName, nav, me, people, isDemo, children }: { slug: string; orgName: string; nav: NavItem[]; me: MenuPerson; people: MenuPerson[]; isDemo: boolean; children: React.ReactNode }) {
  const t = useT();
  const path = usePathname().replace(`/${slug}/`, "");
  const here = locate(nav, path, new URLSearchParams());
  return (
    <div className="flex min-h-screen">
      <nav aria-label={orgName} className="sticky top-0 flex h-screen w-[84px] shrink-0 flex-col items-center gap-1 bg-navy py-4">
        <Link prefetch={false} href={`/${slug}/s/home`} aria-label={APP_NAME} className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-white text-[17px] font-extrabold text-navy">{APP_NAME.slice(0, 1)}</Link>
        {nav.map((m) => {
          const on = here?.module.id === m.id;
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
          <div className="flex-1 text-[15px] text-t2">{APP_NAME}{here && <> / <b className="font-semibold text-ink">{here.module.label}</b></>}</div>
          <input aria-label={t("common.search")} placeholder={t("app.search")} className="h-10 w-[220px] rounded-btn border border-ibd px-3 text-[15px] outline-none focus:border-navy" />
          <span className="flex h-10 items-center gap-2 rounded-btn border border-navy px-3 text-[15px] font-semibold text-navy"><Icon name="building" size={17} />{orgName}</span>
          <PersonMenu me={me} people={people} isDemo={isDemo} />
        </header>
        <main className="px-8 pb-16 pt-8">{children}</main>
      </div>
    </div>
  );
}
