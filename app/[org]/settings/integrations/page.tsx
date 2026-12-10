import { headers } from "next/headers";
import { ListPage, Integrations, Connections } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { integrationList } from "@/lib/db/integrations";
import { connectionList } from "@/lib/db/connectors";
import { canManageOrg } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";

/** Settings › Integrations (F15): webhooks to Slack, Teams or any URL, and API keys. */
export default async function IntegrationsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "settings/integrations", {});
  const admin = canManageOrg(ctx.actor);
  const d = admin ? await integrationList(ctx) : { hooks: [], keys: [] };
  const conns = admin ? await connectionList(ctx) : [];
  const h = await headers();
  const origin = process.env.APP_URL ?? `https://${h.get("host") ?? ""}`;
  return (
    <ListPage kicker={`${info.module?.label ?? ""} · ${info.page?.label ?? ""}`} title={info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}>
      {admin ? <><Integrations hooks={d.hooks} keys={d.keys} canEdit origin={origin} /><Connections rows={conns} /></> : <p className="m-0 text-sm text-fg-2">{t("integrations.adminOnly")}</p>}
    </ListPage>
  );
}
