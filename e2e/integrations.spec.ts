import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}

test("integrations: connect Slack, send a test, remove with Undo; create an API key, use it, revoke it (F15)", async ({ page }) => {
  await page.goto("/northwind/settings/integrations");
  await be(page, /Tor L\./);
  await page.goto("/northwind/settings/integrations");
  const f = page.locator("[data-hook-form]");
  await f.getByLabel("Incoming-webhook URL").fill("https://example.com/hook");
  await f.getByRole("button", { name: "Connect" }).click();
  await expect(f.getByRole("alert")).toHaveText("A Slack URL starts with https://hooks.slack.com/.");
  await f.getByLabel("Incoming-webhook URL").fill("https://hooks.slack.com/services/T000/B000/abcdefghijkl");
  await f.getByLabel("What to send").selectOption("worse");
  await f.getByRole("button", { name: "Connect" }).click();
  await expect(page.getByText("Slack connected")).toBeVisible();
  const hook = page.locator("[data-hook='slack']");
  await expect(hook).toContainText("Only when a status gets worse");
  await noSeriousA11y(page);
  await hook.getByRole("button", { name: "Send test: Slack" }).click();
  await expect(page.getByText("Test sent (answer: 204)")).toBeVisible();
  await expect(hook.locator("[data-last-status]")).toContainText("Last sent: 204");

  await page.getByLabel("Name of the new key").fill("BI job");
  await page.getByRole("button", { name: "Create key" }).click();
  const key = await page.locator("[data-new-key]").inputValue();
  expect(key).toMatch(/^alt_/);
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).first().click();
  const auth = { Authorization: `Bearer ${key}` };
  const krs = await page.request.get("/api/v1/key-results", { headers: auth });
  expect(krs.status()).toBe(200);
  const list = (await krs.json()).keyResults as { id: string; title: string }[];
  expect(list.some((k) => k.title === "New logos in DACH")).toBe(true);
  expect((await (await page.request.get("/api/v1/objectives", { headers: auth })).json()).objectives.length).toBeGreaterThan(0);
  const mine = list.find((k) => k.title === "New logos in DACH")!;
  const bad = await page.request.post(`/api/v1/key-results/${mine.id}/check-ins`, { headers: auth, data: { value: 8 } });
  expect(bad.status()).toBe(422);
  const other = list.find((k) => k.title === "Partner pipeline")!;
  expect((await page.request.post(`/api/v1/key-results/${other.id}/check-ins`, { headers: auth, data: { value: 1, confidence: 5 } })).status()).toBe(422);
  expect((await page.request.get("/api/v1/key-results")).status()).toBe(401);
  // Write API: create an objective and a key result as the key's person (same rules as the app).
  const objs = (await (await page.request.get("/api/v1/objectives", { headers: auth })).json()).objectives as { unitId: string; unit: string }[];
  const unitId = objs.find((o) => o.unit === "Security Operations")!.unitId;
  const made = await page.request.post("/api/v1/objectives", { headers: auth, data: { unitId, title: "API-made objective" } });
  expect(made.status()).toBe(201);
  const objId = (await made.json()).id as string;
  expect((await page.request.post(`/api/v1/objectives/${objId}/key-results`, { headers: auth, data: { title: "API-made key result", target: 10 } })).status()).toBe(201);
  expect((await page.request.post(`/api/v1/objectives/${objId}/key-results`, { headers: auth, data: { title: "", target: 10 } })).status()).toBe(422);
  expect((await (await page.request.get("/api/v1/key-results", { headers: auth })).json()).keyResults.some((k: { title: string }) => k.title === "API-made key result")).toBe(true);

  await page.reload();
  await page.locator("[data-key='BI job']").getByRole("button", { name: "Revoke: BI job" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Revoke" }).click();
  await expect(page.getByText("API key revoked")).toBeVisible();
  expect((await page.request.get("/api/v1/key-results", { headers: auth })).status()).toBe(401);
  await page.locator("[data-hook='slack']").getByRole("button", { name: "Remove: Slack" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(page.locator("[data-hook='slack']")).toHaveCount(0);
  await page.locator("[data-toasts] > *", { hasText: "Webhook removed" }).getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("[data-hook='slack']")).toHaveCount(1);
  await page.locator("[data-hook='slack']").getByRole("button", { name: "Remove: Slack" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(page.locator("[data-hook='slack']")).toHaveCount(0);
});

test("Slack /checkin: unsigned requests are refused; a connected workspace answers the command (F15)", async ({ page }) => {
  const { createHmac } = await import("node:crypto");
  const send = (body: string, sign = true) => {
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = `v0=${createHmac("sha256", "e2e-slack").update(`v0:${ts}:${body}`).digest("hex")}`;
    return page.request.post("/api/slack/command", { headers: { "content-type": "application/x-www-form-urlencoded", "x-slack-request-timestamp": ts, "x-slack-signature": sign ? sig : "v0=bad" }, data: body });
  };
  expect((await send("team_id=T0E2ETEAM&user_id=U1&text=", false)).status()).toBe(401);
  expect((await (await send("team_id=T0E2ETEAM&user_id=U1&text=")).json()).text).toContain("not connected");

  await page.goto("/northwind/settings/integrations");
  const f = page.locator("[data-connection-form]");
  await f.getByLabel("Tool").selectOption("slack");
  await f.getByLabel("Slack team ID").fill("T0E2ETEAM");
  await f.getByLabel("API token").fill("xoxb-e2e-token-123");
  await f.getByRole("button", { name: "Connect" }).click();
  await expect(page.getByText("Slack connected", { exact: false }).first()).toBeVisible();
  // Without Slack's users.info (no network in tests) the person cannot be matched; the command still answers.
  expect((await (await send("team_id=T0E2ETEAM&user_id=U1&text=list")).json()).text).toContain("does not match");
  await page.locator("[data-toasts] > *", { hasText: "Slack" }).last().getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("[data-connection='slack']")).toContainText("Not connected");
});
