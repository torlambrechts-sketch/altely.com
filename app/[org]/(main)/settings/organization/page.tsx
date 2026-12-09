import { PageHeader, PageTabs, UnitsList, PeopleList, AddUnitButton, InvitePersonButton, ImportPeopleButton } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { orgLists, pageInfo } from "@/lib/db/views";
import { getBadges } from "@/lib/db/queries";
import { canManageOrg } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";

const TABS = ["structure", "departments", "teams", "users"] as const;

export default async function Organization({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const tab = TABS.includes(sp.tab as (typeof TABS)[number]) ? sp.tab! : "structure";
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const d = await orgLists(ctx);
  const info = await pageInfo(ctx, "settings/organization", { tab });
  const edit = canManageOrg(ctx.actor);
  const addUnit = edit ? <AddUnitButton units={d.unitOptions} people={d.personOptions} /> : null;
  const invite = edit ? <span className="flex gap-2"><ImportPeopleButton /><InvitePersonButton units={d.unitOptions} roles={d.roleOptions} /></span> : null;
  const badges = await getBadges(ctx);
  const tabs = (info.page?.children ?? []).filter((c) => c.kind === "tab").map((c) => ({ id: c.id, label: c.label, route: c.route, count: c.badge ? badges[c.badge] : undefined }));
  const tabLabel = info.item?.kind === "tab" ? info.item.label : "";

  const units = tab === "departments" ? d.units.filter((u) => u.type === "department").map((u) => ({ ...u, depth: 0 }))
    : tab === "teams" ? d.units.filter((u) => u.type === "team" || u.type === "company").map((u) => ({ ...u, depth: 0 }))
    : d.units;

  return (
    <div data-tab={tab}>
      <PageHeader
        kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`}
        title={ctx.org.name}
        help={info.page?.help}
        helpLabel={t("app.help")}
        actions={tab === "users" ? invite : addUnit}
      />
      <PageTabs items={tabs} activeId={info.item?.kind === "tab" ? info.item.id : (tabs[0]?.id ?? null)} />
      {tab !== "users" && (
        <UnitsList boxKey={`org-${tab}-units`} title={tab === "structure" ? t("org.units") : tabLabel} units={units} parents={d.parents} editable={edit}
          types={tab === "teams" ? ["team", "company"] : tab === "departments" ? ["department"] : undefined} />
      )}
      {(tab === "users" || tab === "structure") && (
        <PeopleList boxKey={`org-${tab}-people`} title={tab === "users" ? tabLabel : t("org.people")} people={d.people} units={d.unitOptions} roles={d.roleOptions} editable={edit} now={Date.now()} />
      )}
    </div>
  );
}
