import type { Locator, Page } from "@playwright/test";

/** The open side window. */
export const drawer = (page: Page, name?: string | RegExp) => (name ? page.getByRole("complementary", { name }) : page.locator("aside[data-drawer]"));

/** Switch the side window to a tab (overview, checkins, work, history, discussion, krs, initiatives). */
export async function drawerTab(d: Locator, id: string) {
  await d.locator(`[data-drawer-tabs] [data-tab=${id}]`).click();
}

/** Show the rare actions behind ⋯ in the side window's footer (idempotent). */
export async function drawerMore(d: Locator) {
  const t = d.locator("[data-drawer-more-toggle]");
  if ((await t.getAttribute("aria-expanded")) !== "true") await t.click();
  return d.locator("[data-drawer-more]");
}
