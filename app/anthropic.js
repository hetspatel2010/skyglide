const { WhisperGateway } = require("./vercel");
const { conversation } = require("./conversation");
const { events } = require("./chat-stream");
const { instructions } = require("./realtime");
const { tool, validate } = require("./commands");
const { validModel, hasCapability } = require("./providers");

const base = "https://api.anthropic.com/v1";
const versionHeader = "2023-06-01";

const curatedPresets = [
  { id: "claude-sonnet-5-5" },
  { id: "claude-opus-5-5" },
  { id: "claude-haiku-5-5" },
  { id: "claude-fable-5-2" },
];

async function anthropicModels(key, request = fetch) {
  if (!key) return [];
  const res = await request(base + "/models", {
    headers: {
      "x-api-key": key,
      "anthropic-version": versionHeader,
    },
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  if (!res.ok) throw Error("Anthropic model list unavailable.");
  const { data } = await res.json();
  const seen = new Set();
  const models = [];
  for (const m of data || []) {
    if (!m?.id || !validModel("anthropic", m.id)) continue;
    if (/embed|moderation|whisper|tts/i.test(m.id)) continue;
    seen.add(m.id);
    models.push({ id: m.id });
  }
  for (const p of curatedPresets) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      models.push(p);
    }
  }
  return models.sort((a, b) => a.id.localeCompare(b.id));
}

function imagePart(url) {
  const match = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(
    url || "",
  );
  if (!match) return null;
  return {
    type: "image",
    source: { type: "base64", media_type: match[1], data: match[2] },
  };
}

function toAnthropicMessages(messages) {
  const out = [];
  for (const msg of messages) {
    if (msg.role === "system") continue;
    if (typeof msg.content === "string") {
      out.push({
        role: msg.role === "assistant" ? "assistant" : "user",
        content: msg.content,
      });
      continue;
    }
    if (Array.isArray(msg.content)) {
      const blocks = msg.content
        .map((part) => {
          if (part?.type === "text") return { type: "text", text: part.text };
          if (part?.type === "image_url") return imagePart(part.image_url?.url);
          if (part?.type === "tool_use" || part?.type === "tool_result")
            return part;
          return null;
        })
        .filter(Boolean);
      out.push({ role: msg.role, content: blocks });
    }
  }
  return out;
}

async function readAnthropicStream(body, signal, onText) {
  let text = "";
  const blocks = [];
  const toolJson = new Map();
  let completed = false;

  for await (const event of events(body, signal)) {
    if (event?.type === "error")
      throw Error(event.error?.message || "Anthropic stream failed.");
    if (event?.type === "content_block_start") {
      const idx = event.index ?? blocks.length;
      const block = event.content_block;
      if (block?.type === "text")
        blocks[idx] = { type: "text", text: block.text || "" };
      else if (block?.type === "tool_use") {
        blocks[idx] = {
          type: "tool_use",
          id: block.id,
          name: block.name,
          input:
            block.input && typeof block.input === "object" ? block.input : null,
        };
        toolJson.set(idx, "");
      }
    } else if (event?.type === "content_block_delta") {
      const idx = event.index ?? 0;
      const delta = event.delta;
      if (delta?.type === "text_delta" && typeof delta.text === "string") {
        text += delta.text;
        if (blocks[idx]?.type === "text") blocks[idx].text += delta.text;
        onText?.(text);
      } else if (
        delta?.type === "input_json_delta" &&
        typeof delta.partial_json === "string"
      ) {
        toolJson.set(idx, (toolJson.get(idx) || "") + delta.partial_json);
      }
    } else if (event?.type === "message_stop") {
      completed = true;
    }
  }
  if (!completed) throw Error("Anthropic response ended unexpectedly.");

  const calls = [];
  const assistantBlocks = [];
  for (const [idx, b] of blocks.entries()) {
    if (!b) continue;
    if (b.type === "text") {
      if (b.text) assistantBlocks.push(b);
    } else if (b.type === "tool_use") {
      const rawJson = toolJson.get(idx);
      let input = b.input;
      if (rawJson) {
        try {
          input = JSON.parse(rawJson);
        } catch {
          throw Error("Invalid tool arguments from Anthropic.");
        }
      }
      const finalized = {
        type: "tool_use",
        id: b.id,
        name: b.name,
        input: input || {},
      };
      assistantBlocks.push(finalized);
      calls.push(finalized);
    }
  }
  return { content: text, blocks: assistantBlocks, calls };
}

class Anthropic extends WhisperGateway {
  static stream = true;
  static label = "Anthropic";
  static endpoint = base + "/messages";

  async ask(text, audio, pending) {
    if (this.closed) return;
    this.turn?.abort();
    const { label } = this.constructor;
    const turn = pending?.controller ?? new AbortController();
    this.turn = turn;

    try {
      if (audio && this.speech.recognize) {
        this.arm();
        this.status("Transcribing locally…");
        text = await this.speech.transcript(audio, turn.signal, pending);
        if (turn.signal.aborted) return;
        if (!text) return require("./speech").noTranscript(this);
        this.partial?.(text);
        const workflow = this.workflow?.(text);
        if (workflow) {
          const result = await workflow;
          if (!turn.signal.aborted) this.done(result);
          return;
        }
        const step = this.shortcuts.match(text, this.language);
        const numbered = this.numbers?.(text);
        if (numbered) {
          const result = await numbered;
          if (!turn.signal.aborted) this.done(result);
          return;
        }
        if (step) {
          const result = await this.act(validate([step]), true);
          if (turn.signal.aborted) return;
          this.shortcuts.completed(step);
          this.done(result || "Done · " + text);
          return;
        }
        if (this.point && (await this.point(text))) {
          if (!turn.signal.aborted) this.done("Marked");
          return;
        }
        if (turn.signal.aborted) return;
      }

      const dialogue =
        !audio && conversation(text, this.history, this.preferences);
      const historyMsgs = dialogue ? dialogue.slice(1) : this.history.slice(-6);
      const messages = toAnthropicMessages(historyMsgs);
      const seen = new Set();

      for (let i = 0; i < 20; i++) {
        this.arm();
        if (!dialogue) {
          this.status("Looking…");
          const url = await this.frame();
          if (turn.signal.aborted) return;
          const hint = this.observe && (await this.observe(url));
          if (turn.signal.aborted) return;
          const img = imagePart(url);
          if (i === 0) {
            const parts = [{ type: "text", text }];
            if (hint) parts.push({ type: "text", text: hint });
            if (img) parts.push(img);
            messages.push({ role: "user", content: parts });
          } else {
            const lastUser = messages.at(-1);
            if (hint) lastUser.content.push({ type: "text", text: hint });
            if (img) lastUser.content.push(img);
          }
        }

        this.status("Thinking…");
        const requestSignal = AbortSignal.any([
          turn.signal,
          AbortSignal.timeout(90000),
        ]);
        const body = {
          model: this.model,
          max_tokens: 2048,
          stream: true,
          system:
            instructions + (this.preferences ? "\n" + this.preferences : ""),
          messages,
          ...(dialogue
            ? {}
            : {
                tools: [
                  {
                    name: tool.name,
                    description: tool.description,
                    input_schema: tool.parameters,
                  },
                ],
              }),
        };
        const res = await this.request(this.constructor.endpoint, {
          method: "POST",
          redirect: "error",
          signal: requestSignal,
          headers: {
            "x-api-key": this.key,
            "anthropic-version": versionHeader,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }).catch((e) => {
          throw Error(this.failure(e));
        });
        if (!res.ok)
          throw Error(
            {
              401: "Check your Anthropic API key.",
              402: "Anthropic needs more credits.",
              403: "Anthropic denied access to this model.",
              429: "Anthropic rate limit reached. Try again shortly.",
            }[res.status] ||
              "Anthropic returned " +
                res.status +
                ". Check model availability.",
          );

        const parsed = await readAnthropicStream(
          res.body,
          requestSignal,
          (p) => {
            if (!turn.signal.aborted) this.status(p);
          },
        );
        if (turn.signal.aborted) return;

        if (!parsed.calls.length) {
          if (!parsed.content?.trim())
            throw Error("No answer from this model.");
          this.history = [
            ...this.history,
            { role: "user", content: text || "Previous spoken request" },
            { role: "assistant", content: parsed.content },
          ].slice(-8);
          this.done(parsed.content);
          return;
        }
        if (
          dialogue ||
          parsed.calls.length !== 1 ||
          parsed.calls[0].name !== tool.name
        )
          throw Error("Unsupported tool request.");
        const call = parsed.calls[0];
        if (typeof call.id !== "string" || !call.id || seen.has(call.id))
          throw Error("Paused · Duplicate tool request.");
        seen.add(call.id);

        const result = await this.act(validate(call.input?.steps));
        if (turn.signal.aborted) return;

        messages.push({ role: "assistant", content: parsed.blocks });
        messages.push({
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: call.id,
              content: result || "Executed. Updated screen follows.",
            },
          ],
        });
      }
      throw Error("Paused after 20 steps.");
    } catch (e) {
      if (turn.signal.aborted) return;
      this.fail(e.message);
    }
  }
}

module.exports = { Anthropic, anthropicModels, curatedPresets, hasCapability };
