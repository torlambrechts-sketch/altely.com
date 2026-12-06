import Link from "next/link";
import { listOrgs } from "@/lib/db/queries";
import { getStrings } from "@/lib/db/context";

export const dynamic = "force-dynamic";

/** Organisation chooser (all orgs from the database). */
export default async function Root() {
  const [orgs, t] = await Promise.all([listOrgs(), getStrings("")]);
  return (
    <main className="mx-auto max-w-[520px] px-6 py-24">
      <h1 className="mb-6 text-[28px] font-bold text-ink">{t["app.chooseOrg"]}</h1>
      <ul className="flex list-none flex-col gap-2 p-0">
        {orgs.map((o) => (
          <li key={o.slug}>
            <Link href={`/${o.slug}/home`} className="flex items-center justify-between rounded-box border border-bd bg-white px-5 py-4 text-[17px] font-semibold text-navy shadow-box hover:bg-sel">
              {o.name}
              {o.isDemo && <span className="text-[13px] font-normal text-mut">{t["app.demo"]}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
