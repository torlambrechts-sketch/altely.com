import "server-only";

/** Which integrations have credentials configured for this deployment (no secrets returned). */
export function integrationStatus() {
  return { microsoft365: { configured: !!(process.env.AZURE_CLIENT_ID && process.env.AZURE_CLIENT_SECRET) } };
}
