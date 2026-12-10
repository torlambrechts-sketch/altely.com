/** Product name: Altely (the code and repository keep the working name Betelos). */
export const APP_NAME = "Altely";

/** Public address of the product. APP_URL overrides it (for example on preview deployments). */
export const SITE_URL = (process.env.APP_URL || "https://altely.com").replace(/\/$/, "");
