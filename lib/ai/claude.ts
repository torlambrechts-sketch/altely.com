import "server-only";
// Optional Claude drafts (F8, F10, F11). Used only when ANTHROPIC_API_KEY is set; every caller has a rule-based fallback,
// so a missing key, a refusal or an error just means the rules answer instead.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

const MODEL = "claude-opus-5-5";
let client: Anthropic | null = null;

export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY;

/** Ask Claude for JSON matching `schema`. Returns null when AI is off, the model declines, or the call fails. */
export async function aiJson<T extends z.ZodType>(schema: T, system: string, prompt: string): Promise<z.infer<T> | null> {
  if (!aiEnabled()) return null;
  client ??= new Anthropic({ timeout: 30_000, maxRetries: 1 });
  try {
    const r = await client.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      system,
      output_config: { effort: "low", format: zodOutputFormat(schema) },
      messages: [{ role: "user", content: prompt }],
    });
    if (r.stop_reason === "refusal") return null;
    const v = schema.safeParse(r.parsed_output);
    return v.success ? v.data : null;
  } catch (e) {
    console.error("AI draft failed", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    return null;
  }
}
