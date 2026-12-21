const { WhisperGateway } = require("./vercel");
const { events } = require("./chat-stream");
const { tool } = require("./commands");
const { validModel } = require("./providers");

// OpenAI's current models only call tools through the Responses API. The rest
// of a request is the same as for the other services, so translate both ways.
function input(messages) {
  return messages.flatMap((message) => {
    const { role, content } = message;
    if (role === "system") return [];
    if (role === "tool")
      return {
        type: "function_call_output",
        call_id: message.tool_call_id,
        output: content,
      };
    // Replay every item, including encrypted reasoning, in its original order.
    if (message.output) return message.output;
    if (role === "assistant") return { role, content };
    return {
      role,
      content:
        typeof content === "string"
          ? content
          : content.map((part) =>
              part.type === "image_url"
                ? { type: "input_image", image_url: part.image_url.url }
                : { type: "input_text", text: part.text },
            ),
    };
  });
}

async function readResponse(response, signal, onText) {
  let text = "";
  for await (const event of events(response.body, signal)) {
    if (event?.type === "response.output_text.delta") {
      if (typeof event.delta !== "string") break;
      text += event.delta;
      onText?.(text);
    }
    if (
      ["response.failed", "response.incomplete", "error"].includes(event?.type)
    )
      throw Error("The model stream failed.");
    if (event?.type !== "response.completed") continue;
    const output = event.response?.output;
    if (event.response?.status !== "completed" || !Array.isArray(output)) break;
    const calls = output.filter((item) => item?.type === "function_call");
    if (calls.some((call) => call.status && call.status !== "completed")) break;
    const parts = output
      .filter((item) => item?.type === "message")
      .flatMap((item) => (Array.isArray(item.content) ? item.content : []));
    const content = parts
      .filter((part) => part?.type === "output_text")
      .map((part) => part.text)
      .join("");
    const refusal = parts.find((part) => part?.type === "refusal")?.refusal;
    return {
      role: "assistant",
      content: content || refusal || null,
      output,
      ...(calls.length
        ? {
            tool_calls: calls.map((call) => ({
              id: call.call_id,
              type: "function",
              function: { name: call.name, arguments: call.arguments },
            })),
          }
        : {}),
    };
  }
  // The stream ended early. Never act on part of a reply.
  throw Error("The model sent an invalid response.");
}

class OpenAI extends WhisperGateway {
  static label = "OpenAI";
  static endpoint = "https://api.openai.com/v1/responses";
  payload(messages, dialogue) {
    const { name, description, parameters } = tool;
    return {
      model: this.model,
      stream: true,
      // Ask OpenAI not to keep the screenshots and replies.
      store: false,
      reasoning: { effort: "low" },
      parallel_tool_calls: false,
      instructions: messages.find(({ role }) => role === "system")?.content,
      input: input(messages),
      tools: dialogue
        ? undefined
        : [{ type: "function", name, description, parameters, strict: false }],
    };
  }
  read(response, signal, onText) {
    return readResponse(response, signal, onText);
  }
}

// Google's quick models, without sending them your voice.
class Google extends WhisperGateway {
  static stream = true;
  static label = "Google";
  static endpoint =
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
  options() {
    return { reasoning_effort: "low" };
  }
}
const curatedOpenAI = [
  "gpt-6.1-terra",
  "gpt-6.2-sol",
  "gpt-6.3-astra",
  "gpt-realtime-2.1",
  "gpt-realtime-2.1-mini",
];
async function openaiModels(key, request = fetch) {
  if (!key) return [];
  const res = await request("https://api.openai.com/v1/models", {
    headers: { Authorization: "Bearer " + key },
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  if (!res.ok) throw Error("OpenAI model list unavailable.");
  const { data } = await res.json();
  const seen = new Set();
  const models = [];
  for (const m of data || []) {
    const id = m?.id;
    if (!id || !validModel("openai", id)) continue;
    if (
      !/^(?:gpt-|o[1-9]|chatgpt)/i.test(id) ||
      /embed|whisper|tts|dall-e|moderation|transcribe|search|audio-preview|instruct/i.test(
        id,
      )
    )
      continue;
    seen.add(id);
    models.push({ id });
  }
  for (const id of curatedOpenAI) {
    if (!seen.has(id)) {
      seen.add(id);
      models.push({ id });
    }
  }
  return models.sort((a, b) => a.id.localeCompare(b.id));
}

const curatedGoogle = [
  { id: "gemini-4-live", live: true },
  { id: "gemini-4-hydrogen", live: false },
  { id: "gemini-4-neon", live: false },
  { id: "gemini-4-carbon", live: false },
  { id: "gemini-3.8-live", live: true },
  { id: "gemini-3.8-flash", live: false },
];
async function googleModels(key, request = fetch) {
  if (!key) return [];
  const res = await request(
    "https://generativelanguage.googleapis.com/v1beta/models",
    {
      headers: { "x-goog-api-key": key },
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    },
  );
  if (!res.ok) throw Error("Google model list unavailable.");
  const { models: list } = await res.json();
  const seen = new Set();
  const out = [];
  for (const m of list || []) {
    const id = String(m?.name || "").replace(/^models\//, "");
    if (!id || !validModel("google", id)) continue;
    if (/embed|aqa|imagen|veo|tts|bison|gecko|1\.0|1\.5/i.test(id)) continue;
    const methods = Array.isArray(m?.supportedGenerationMethods)
      ? m.supportedGenerationMethods
      : [];
    const live = methods.includes("bidiGenerateContent");
    if (!live && !methods.includes("generateContent") && methods.length)
      continue;
    seen.add(id);
    out.push({ id, live });
  }
  for (const p of curatedGoogle) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      out.push(p);
    }
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

module.exports = {
  OpenAI,
  Google,
  input,
  readResponse,
  openaiModels,
  googleModels,
};
