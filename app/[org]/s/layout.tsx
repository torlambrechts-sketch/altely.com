import { SimpleShell } from "@/components/betelos/simple/SimpleShell";
import { simpleShellData } from "@/lib/db/views";
import type { NavItem } from "@/components/betelos/nav";

/** The new, simpler Betelos (docs/simple.md): its own labelled navy rail and top bar; none of the main app's menus. */
export default async function SimpleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ org: string }> }) {
  const { org } = await params;
  const d = await simpleShellData(org);
  return <SimpleShell slug={org} orgName={d.ctx.org.name} nav={d.nav as unknown as NavItem[]} me={d.me} people={d.people} isDemo={d.ctx.org.isDemo}>{children}</SimpleShell>;
}
