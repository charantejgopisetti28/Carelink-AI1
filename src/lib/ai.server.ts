import { GatewayError, streamChatCompletion } from "@lovable.dev/ai-gateway";
import type { z } from "zod";
import { AI_MODEL } from "./care.server";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

type Stream = Awaited<ReturnType<typeof streamChatCompletion>>;

async function readText(stream: Stream): Promise<string> {
  let text = "";
  for await (const event of stream) {
    if ("choices" in event) {
      const delta = event.choices[0]?.delta?.content;
      if (typeof delta === "string") text += delta;
    }
  }
  return text;
}

function parseJson<T>(text: string, schema: z.ZodType<T>): T {
  const cleaned = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  return schema.parse(JSON.parse(cleaned));
}

/** One structured answer from the model, checked against the schema. Throws when the call or the check fails. */
export async function aiJson<T>(input: {
  system: string;
  user: string;
  name: string;
  jsonSchema: Record<string, unknown>;
  schema: z.ZodType<T>;
  /** A JPEG as base64, for questions about a photograph. */
  imageBase64?: string;
}): Promise<T> {
  const stream = await streamChatCompletion({
    model: AI_MODEL,
    messages: [
      { role: "system", content: input.system },
      input.imageBase64
        ? {
            role: "user",
            content: [
              { type: "text", text: input.user },
              { type: "image_url", image_url: { url: `data:image/jpeg;base64,${input.imageBase64}` } },
            ],
          }
        : { role: "user", content: input.user },
    ],
    response_format: { type: "json_schema", json_schema: { name: input.name, strict: true, schema: input.jsonSchema } },
  });
  return parseJson(await readText(stream), input.schema);
}

/** A plain-text chat reply. */
export async function aiChat(system: string, turns: ChatTurn[]): Promise<string> {
  const stream = await streamChatCompletion({
    model: AI_MODEL,
    messages: [{ role: "system", content: system }, ...turns.map((t) => ({ role: t.role, content: t.content }))],
  });
  return (await readText(stream)).trim();
}

/** What to tell the user when an AI call failed. Logs the detail on the server only. */
export function aiFailure(what: string, err: unknown): string {
  if (err instanceof GatewayError) {
    console.error(`${what} failed`, err.code, err.httpStatus, err.message);
    if (err.httpStatus === 402) return "The AI is unavailable because the workspace is out of AI credits.";
    if (err.httpStatus === 429) return "The AI service is busy. Please try again in a minute.";
  } else {
    console.error(`${what} failed`, err);
  }
  return "The AI could not answer just now. Please try again.";
}
