import { readFileSync } from "node:fs";
import path from "node:path";

// Support assistant for tvterrarium.com.
// Answers only from content/support-kb.md, using Claude Haiku.

const MODEL = process.env.SUPPORT_MODEL ?? "claude-haiku-5-5";
const MAX_MESSAGES = 12; // conversation turns sent to the model
const MAX_CHARS = 1000; // per customer message
const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL ?? "support@tvterrarium.com";

type ChatMessage = { role: "user" | "assistant"; content: string };

function loadKnowledgeBase(): string {
  const raw = readFileSync(path.join(process.cwd(), "content", "support-kb.md"), "utf8");
  // Placeholders must never reach customers as facts.
  return raw.replace(
    /\*\*\[CONFIRM[^\]]*\]\*\*|\[CONFIRM[^\]]*\]/g,
    "(NOT YET DECIDED: tell the customer the owner will confirm this)",
  );
}

let cachedSystem: string | null = null;
function systemPrompt(): string {
  if (cachedSystem) return cachedSystem;
  cachedSystem = `You are the friendly support assistant for TV Terrarium (tvterrarium.com), a 3D-printed retro-TV planter kit. Tagline: "Tune in and watch the grass grow."

Follow the rules in section 7 of the knowledge base strictly. Answer ONLY from the knowledge base below. If something is marked NOT YET DECIDED or isn't covered, say you don't have that information yet and offer to pass the question to the owner.

When a handoff is needed, ask for the customer's name, email, order number (if they have one) and a short description, then tell them to email ${SUPPORT_EMAIL} (with a photo if relevant), and include a one-line summary they can paste.

Keep answers short (usually 2-5 sentences or a short list), plain text, no markdown headings.

<knowledge_base>
${loadKnowledgeBase()}
</knowledge_base>`;
  return cachedSystem;
}

function cleanMessages(input: unknown): ChatMessage[] | null {
  if (!Array.isArray(input)) return null;
  const msgs = input
    .filter(
      (m): m is ChatMessage =>
        !!m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0,
    )
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }))
    .slice(-MAX_MESSAGES);
  // The API needs the conversation to start with a user turn.
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return null;
  return msgs;
}

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "Support chat is not configured yet." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const messages = cleanMessages((body as { messages?: unknown })?.messages);
  if (!messages) {
    return Response.json({ error: "Invalid conversation." }, { status: 400 });
  }

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 500,
        // Cache the (large, unchanging) system prompt to cut input costs.
        system: [{ type: "text", text: systemPrompt(), cache_control: { type: "ephemeral" } }],
        messages,
      }),
    });

    if (!res.ok) {
      console.error("Anthropic API error", res.status, await res.text());
      return Response.json(
        { error: `Sorry, the assistant is off the air right now. Please email ${SUPPORT_EMAIL}.` },
        { status: 502 },
      );
    }

    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const reply = (data.content ?? [])
      .filter((b) => b.type === "text")
      .map((b) => b.text ?? "")
      .join("")
      .trim();

    return Response.json({ reply: reply || `Sorry, I didn't catch that. You can also email ${SUPPORT_EMAIL}.` });
  } catch (err) {
    console.error("Support chat failed", err);
    return Response.json(
      { error: `Sorry, the assistant is off the air right now. Please email ${SUPPORT_EMAIL}.` },
      { status: 502 },
    );
  }
}
