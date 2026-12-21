const test = require("node:test");
const assert = require("node:assert/strict");

const { recognize, browsable, services } = require("../app/ai");
const { anthropicModels, Anthropic } = require("../app/anthropic");
const { groqModels } = require("../app/groq");
const { openaiModels, googleModels } = require("../app/openai");
const { setOption } = require("../app/options");
const { validate, local } = require("../app/commands");
const { spokenAnswer } = require("../app/controls/answer");
const { Pointer } = require("../app/pointer");
const { windowsApps } = require("../app/windows-apps");
const { WinNativeBridge } = require("../app/win-native-bridge");

test("API recognition covers Google, OpenAI, Anthropic, Groq, OpenRouter and mixups", () => {
  assert.equal(recognize("AIzaSyDummyGoogleKey123456").service, "Google");
  assert.equal(recognize("sk-proj-DummyOpenAIKey123456").service, "OpenAI");
  assert.equal(
    recognize("sk-ant-api03-DummyAnthropicKey123").service,
    "Anthropic",
  );
  assert.equal(recognize("gsk_DummyGroqKey123456").service, "Groq");
  assert.equal(
    recognize("sk-or-v1-DummyRouterKey123456").service,
    "OpenRouter",
  );
  assert.notEqual(recognize("AIzaKeyForGoogle").service, "OpenAI");
  assert.notEqual(recognize("sk-ant-KeyForClaude").service, "Google");
  assert.notEqual(recognize("gsk_KeyForGroq").service, "OpenAI");
  for (const id of [
    "google",
    "gemini",
    "openai",
    "api",
    "anthropic",
    "groq",
    "openrouter",
    "vercel",
    "deepseek",
    "trustedrouter",
  ])
    assert.ok(
      browsable.includes(id),
      `Expected ${id} in browsable connections`,
    );
  const allPresetIds = services.flatMap((s) => s.models.map((m) => m.id));
  assert.ok(!allPresetIds.includes("gemini-2.5-flash"));
});

test("Cloud model fetchers hit their real endpoints (never localhost) with auth headers", async () => {
  const seenUrls = [];
  const fakeFetch = (payload) => async (url, init) => {
    seenUrls.push({ url, headers: init?.headers || {} });
    return new Response(JSON.stringify(payload), { status: 200 });
  };

  const g = await googleModels(
    "AIzaFake",
    fakeFetch({
      models: [
        {
          name: "models/gemini-4-hydrogen",
          supportedGenerationMethods: ["generateContent"],
        },
        {
          name: "models/gemini-embedding-001",
          supportedGenerationMethods: ["embedContent"],
        },
      ],
    }),
  );
  assert.equal(
    seenUrls.at(-1).url,
    "https://generativelanguage.googleapis.com/v1beta/models",
  );
  assert.equal(seenUrls.at(-1).headers["x-goog-api-key"], "AIzaFake");
  assert.ok(g.some((m) => m.id === "gemini-4-hydrogen"));
  assert.ok(!g.some((m) => m.id.includes("embedding")));

  const o = await openaiModels(
    "sk-proj-fake",
    fakeFetch({
      data: [{ id: "gpt-6.1-terra" }, { id: "text-embedding-3-large" }],
    }),
  );
  assert.equal(seenUrls.at(-1).url, "https://api.openai.com/v1/models");
  assert.equal(seenUrls.at(-1).headers.Authorization, "Bearer sk-proj-fake");
  assert.ok(o.some((m) => m.id === "gpt-6.1-terra"));
  assert.ok(!o.some((m) => m.id.includes("embedding")));

  const a = await anthropicModels(
    "sk-ant-fake",
    fakeFetch({ data: [{ id: "claude-sonnet-5-5" }] }),
  );
  assert.equal(seenUrls.at(-1).url, "https://api.anthropic.com/v1/models");
  assert.equal(seenUrls.at(-1).headers["x-api-key"], "sk-ant-fake");
  assert.ok(seenUrls.at(-1).headers["anthropic-version"]);
  assert.ok(a.some((m) => m.id === "claude-sonnet-5-5"));

  const q = await groqModels(
    "gsk_fake",
    fakeFetch({
      data: [{ id: "qwen/qwen3.8-27b" }, { id: "whisper-large-v3-turbo" }],
    }),
  );
  assert.equal(seenUrls.at(-1).url, "https://api.groq.com/openai/v1/models");
  assert.equal(seenUrls.at(-1).headers.Authorization, "Bearer gsk_fake");
  assert.ok(q.some((m) => m.id === "qwen/qwen3.8-27b"));
  assert.ok(!q.some((m) => m.id.includes("whisper")));

  assert.ok(seenUrls.every((entry) => !entry.url.includes("127.0.0.1")));
});

test("Anthropic Computer Use turn streams tool_use, executes desktop step, and finishes", async () => {
  const frames = [
    "data:image/png;base64,ZmFrZQ==",
    "data:image/png;base64,ZmFrZTI=",
  ];
  const ran = [];
  const statuses = [];
  const encoder = new TextEncoder();
  const sse = (...events) =>
    new Response(
      new ReadableStream({
        start(ctrl) {
          for (const ev of events)
            ctrl.enqueue(
              encoder.encode(
                `event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`,
              ),
            );
          ctrl.close();
        },
      }),
      { status: 200 },
    );

  let turn = 0;
  let finalReply = "";
  const client = new Anthropic(
    "sk-ant-test",
    {
      model: "claude-sonnet-5-5",
      frame: async () => frames.shift(),
      act: async (steps) => {
        ran.push(steps);
        return "Done";
      },
      arm: () => {},
      disarm: () => {},
      status: (s) => statuses.push(s),
      done: (reply) => {
        finalReply = reply;
      },
      error: (err) => {
        throw Error(err);
      },
    },
    async (_url, init) => {
      const body = JSON.parse(init.body);
      assert.equal(body.tools[0].name, "desktop");
      if (turn++ === 0) {
        return sse(
          {
            type: "content_block_start",
            index: 0,
            content_block: {
              type: "tool_use",
              id: "tool_1",
              name: "desktop",
            },
          },
          {
            type: "content_block_delta",
            index: 0,
            delta: {
              type: "input_json_delta",
              partial_json: JSON.stringify({
                steps: [{ action: "open", text: "chrome", effect: "none" }],
              }),
            },
          },
          { type: "content_block_stop", index: 0 },
          { type: "message_stop" },
        );
      }
      return sse(
        {
          type: "content_block_start",
          index: 0,
          content_block: { type: "text", text: "" },
        },
        {
          type: "content_block_delta",
          index: 0,
          delta: { type: "text_delta", text: "Opened Chrome." },
        },
        { type: "content_block_stop", index: 0 },
        { type: "message_stop" },
      );
    },
  );
  await client.ask("open chrome");
  assert.equal(finalReply, "Opened Chrome.");
  assert.deepEqual(ran, [[{ action: "open", text: "chrome", effect: "none" }]]);
});

test("Options store speedMode and aiCursor cleanly", () => {
  let cfg = setOption({}, "speedMode", "fast");
  assert.equal(cfg.speedMode, "fast");
  assert.equal(cfg.slow, false);
  cfg = setOption(cfg, "speedMode", "deliberate");
  assert.equal(cfg.speedMode, "deliberate");
  assert.equal(cfg.slow, true);
  cfg = setOption(cfg, "aiCursor", true);
  assert.equal(cfg.aiCursor, true);
  cfg = setOption(cfg, "aiCursor", false);
  assert.equal(cfg.aiCursor, false);
  assert.throws(() => setOption(cfg, "speedMode", "ludicrous"));
  assert.throws(() => setOption(cfg, "aiCursor", "yes"));
});

test("Command validation normalizes Chrome, open_url, focus_window, and coaching tools", () => {
  assert.deepEqual(local("open Chrome"), { action: "open", text: "chrome" });
  assert.ok(windowsApps.includes("chrome"));
  const [launched] = validate([
    { action: "launch_app", text: "Google Chrome", effect: "none" },
  ]);
  assert.deepEqual(launched, {
    action: "open",
    text: "chrome",
    effect: "none",
  });

  const [urlStep] = validate([
    { action: "open_url", text: "example.com/docs", effect: "none" },
  ]);
  assert.equal(urlStep.text, "https://example.com/docs");
  assert.throws(() =>
    validate([
      { action: "open_url", text: "javascript:alert(1)", effect: "none" },
    ]),
  );

  const [focusStep] = validate([
    { action: "focus_window", text: "Chrome", effect: "none" },
  ]);
  assert.equal(focusStep.text, "Chrome");

  const coached = validate([
    { action: "draw_circle", x: 100, y: 200, w: 80, h: 40, effect: "none" },
    { action: "draw_arrow", x: 50, y: 50, w: 120, h: 0, effect: "none" },
    { action: "show_toast", text: "Click Settings here", effect: "none" },
    { action: "clear_overlay", effect: "none" },
  ]);
  assert.deepEqual(
    coached.map((s) => s.action),
    ["circle", "arrow", "toast", "clear_overlay"],
  );
  assert.throws(() =>
    validate([
      { action: "circle", x: 950, y: 100, w: 100, h: 20, effect: "none" },
    ]),
  );
  assert.throws(() =>
    validate([{ action: "arrow", x: 10, y: 10, w: 0, h: 0, effect: "none" }]),
  );
});

test("spokenAnswer keeps Allow strict by default and accepts hands-free card phrases when enabled", () => {
  const baseWords = { yes: "Allow", no: "Don’t send" };
  assert.equal(spokenAnswer("yes", baseWords), null);
  assert.equal(spokenAnswer("allow", baseWords), true);
  assert.equal(spokenAnswer("cancel", baseWords), false);

  const cardWords = {
    ...baseWords,
    extraYes: ["yes", "send it", "go ahead", "confirm", "do it"],
    extraNo: ["wait"],
  };
  assert.equal(spokenAnswer("Yes", cardWords), true);
  assert.equal(spokenAnswer("send it!", cardWords), true);
  assert.equal(spokenAnswer("go ahead", cardWords), true);
  assert.equal(spokenAnswer("Wait", cardWords), false);
});

test("Pointer fast mode completes click cleanly and restores user cursor", async () => {
  let pos = { x: 400, y: 300 };
  const moves = [];
  const clicks = [];
  const p = new Pointer({
    driver: {
      pressing: () => false,
      move: async (at) => {
        pos = { ...at };
        moves.push(pos);
      },
    },
    cursor: () => pos,
    delay: async () => {},
    beforeDelay: 4,
    afterDelay: 6,
  });
  await p.borrow(
    { x: 900, y: 600 },
    async () => {},
    async (at) => {
      clicks.push(at);
    },
  );
  assert.deepEqual(clicks, [{ x: 900, y: 600 }]);
  assert.deepEqual(pos, { x: 400, y: 300 });
});

if (process.platform === "win32") {
  test("Windows native C# worker captures DXGI screen, diffs frames, focuses, and toggles takeover hooks", async () => {
    const bridge = new WinNativeBridge();
    if (!bridge.available()) return;
    try {
      const pong = await bridge.request("ping", {}, null, 4000);
      assert.equal(pong?.ok, true);

      const focus = await bridge.focus(process.pid);
      assert.ok(focus === null || typeof focus.window === "string");

      const first = await bridge.capture({
        width: 1280,
        height: 720,
        quality: 74,
        force: true,
      });
      assert.ok(first?.ok, "First DXGI/GDI capture should succeed");
      assert.ok(first.dataUrl?.startsWith("data:image/jpeg;base64,"));

      const diff = await bridge.capture({
        width: 1280,
        height: 720,
        quality: 74,
        force: false,
      });
      assert.ok(diff?.ok);
      assert.equal(typeof diff.changed, "boolean");

      bridge.armTakeover(true);
      bridge.armTakeover(false);
    } finally {
      bridge.dispose();
    }
  });
}
