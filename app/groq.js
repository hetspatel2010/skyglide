const { WhisperGateway } = require("./vercel");
const { validModel } = require("./providers");

const base = "https://api.groq.com/openai/v1";

const curatedGroqModels = [
  { id: "qwen/qwen3.8-27b" },
  { id: "meta-llama/llama-4-scout-17b-16e-instruct" },
  { id: "meta-llama/llama-4-maverick-17b-128e-instruct" },
  { id: "openai/gpt-oss-120b" },
  { id: "openai/gpt-oss-20b" },
  { id: "llama-3.3-70b-versatile" },
];

async function groqModels(key, request = fetch) {
  if (!key) return [];
  const res = await request(base + "/models", {
    headers: { Authorization: "Bearer " + key },
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  if (!res.ok) throw Error("Groq model list unavailable.");
  const { data } = await res.json();
  const seen = new Set();
  const models = [];
  for (const m of data || []) {
    if (!m?.id || !validModel("groq", m.id)) continue;
    if (/whisper|guard|tts|embed|orpheus|distil/i.test(m.id)) continue;
    seen.add(m.id);
    models.push({ id: m.id });
  }
  for (const p of curatedGroqModels) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      models.push(p);
    }
  }
  return models.sort((a, b) => a.id.localeCompare(b.id));
}

class Groq extends WhisperGateway {
  static stream = true;
  static label = "Groq";
  static endpoint = base + "/chat/completions";
}

module.exports = { Groq, groqModels, curatedGroqModels };
