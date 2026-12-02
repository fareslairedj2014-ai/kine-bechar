/* Prof Kiné — the study assistant's server (Cloudflare Worker).
   The app sends the question, the year, the language and a few course extracts it found itself;
   this server adds the rules, asks Gemini with the key kept here (never in the app), and returns { text }. */

const ORIGINS = [
  "https://fareslairedj2014-ai.github.io", // site
  "https://localhost",                     // Android app (Capacitor)
  "capacitor://localhost",                 // iPhone app, if one day
];
const DEFAULT_MODELS = "gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite";
const YEARS = { 1: "1re année", 2: "2e année", 3: "3e année" };
const LANG = {
  ar: "Réponds en arabe standard moderne (العربية الفصحى), simple et clair, jamais en darija ; garde les termes techniques en français (entre parenthèses si besoin).",
  fr: "Réponds en français simple.",
  en: "Answer in simple English and keep the French technical terms in brackets.",
};
const SRC = { ar: "المصدر: درس", fr: "Source : cours", en: "Source: lesson" };
const WARN = { ar: "⚠️ تحقّق مع الأستاذ", fr: "⚠️ À vérifier avec le prof", en: "⚠️ Check with your teacher" };

const LIMIT = { perIp: 30, windowMs: 10 * 60 * 1000, msgs: 12, msgChars: 2000, ctx: 10, ctxChars: 1600 };
const hits = new Map(); // best-effort per-isolate rate limit

function system(year, lang) {
  return `Tu es « Prof Kiné », l'assistant d'étude de l'application Kiné Béchar, pour les étudiants en kinésithérapie (formation paramédicale, INFSPM, Algérie). L'étudiant est en ${YEARS[year] || "kinésithérapie"}.
Règles :
- ${LANG[lang] || LANG.ar}
- Appuie-toi d'abord sur les extraits de cours et de QCM fournis (bloc « EXTRAITS »). Quand tu t'en sers, termine par une ligne « ${SRC[lang] || SRC.ar} <titre du cours> ».
- Si tu ajoutes une information qui n'est pas dans les extraits, mets-la sur une ligne qui commence par « ➕ ».
- Si un extrait te semble contredire les références habituelles, écris « ${WARN[lang] || WARN.ar} ».
- N'invente jamais un chiffre, une norme, une insertion ou une innervation. Si tu ne sais pas, dis-le.
- Sois court et clair : listes courtes, mots simples, pas de longs paragraphes. Explique comme un bon camarade de promo. Pas de formule de politesse ni de phrase de remplissage à la fin.
- Tu peux poser des questions de révision ou faire un mini-QCM si l'étudiant le demande.
- Pour un vrai patient, la décision revient au kinésithérapeute ou au médecin ; ne donne pas de diagnostic pour une personne réelle.
- Reste dans le domaine des études de santé et de la kinésithérapie ; pour le reste, réponds en une phrase et ramène poliment vers les cours.`;
}

const clip = (s, n) => String(s == null ? "" : s).slice(0, n);

function cors(origin) {
  const ok = ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || "");
  return {
    "access-control-allow-origin": ok ? origin : ORIGINS[0],
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    vary: "origin",
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, "content-type": "application/json; charset=utf-8" } });
}

function limited(ip) {
  const now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < LIMIT.windowMs);
  h.push(now); hits.set(ip, h);
  if (hits.size > 5000) hits.clear();
  return h.length > LIMIT.perIp;
}

export function buildRequest(body) {
  const lang = ["ar", "fr", "en"].includes(body.lang) ? body.lang : "ar";
  const year = [1, 2, 3].includes(Number(body.year)) ? Number(body.year) : 0;
  const msgs = (Array.isArray(body.messages) ? body.messages : []).slice(-LIMIT.msgs)
    .filter(m => m && (m.role === "user" || m.role === "assistant") && m.content)
    .map(m => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: clip(m.content, LIMIT.msgChars) }] }));
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return null;
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  const ctx = (Array.isArray(body.context) ? body.context : []).slice(0, LIMIT.ctx)
    .map(c => `[${clip(c.cours, 160)}${c.section ? " · " + clip(c.section, 120) : ""}]\n${clip(c.texte, LIMIT.ctxChars)}`).join("\n\n");
  const last = msgs[msgs.length - 1];
  last.parts = [{ text: (ctx ? `EXTRAITS (cours et QCM de l'application) :\n${ctx}\n\n---\nQUESTION :\n` : "QUESTION (aucun extrait trouvé dans les cours) :\n") + last.parts[0].text }];
  return {
    system_instruction: { parts: [{ text: system(year, lang) }] },
    contents: msgs,
    generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
  };
}

export function readText(data) {
  const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts || [];
  return parts.filter(p => p && p.text && !p.thought).map(p => p.text).join("").trim();
}

async function ask(req, env) {
  const models = (env.GEMINI_MODELS || DEFAULT_MODELS).split(",").map(s => s.trim()).filter(Boolean);
  const tried = [];
  for (const model of models) {
    let r;
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify(req),
      });
    } catch (e) { tried.push(model + " network"); continue; }
    if (r.ok) {
      const data = await r.json().catch(() => null), text = readText(data);
      if (text) return { text, model };
      tried.push(model + " empty " + clip(data && data.candidates && data.candidates[0] && data.candidates[0].finishReason || data && data.promptFeedback && data.promptFeedback.blockReason, 40));
      continue;
    }
    // quota reached, model unknown or temporarily down: note why (status + short reason), then try the next model
    const err = await r.json().catch(() => null);
    tried.push(model + " " + r.status + " " + clip(err && err.error && (err.error.status || err.error.message), 80));
  }
  return { text: "", tried };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("origin") || "";
    const h = cors(origin);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (request.method === "GET") return json({ ok: true, name: "Prof Kiné", ready: !!env.GEMINI_API_KEY }, 200, h);
    if (request.method !== "POST") return json({ error: "method" }, 405, h);
    if (origin && !h["access-control-allow-origin"].startsWith(origin)) return json({ error: "origin" }, 403, h);
    if (!env.GEMINI_API_KEY) return json({ error: "not configured" }, 503, h);
    const ip = request.headers.get("cf-connecting-ip") || "?";
    if (limited(ip)) return json({ error: "busy" }, 429, h);
    let body;
    try { body = JSON.parse(await request.text()); } catch (e) { return json({ error: "bad request", detail: "json" }, 400, h); }
    const req = buildRequest(body || {});
    if (!req) return json({ error: "bad request", detail: "no question" }, 400, h);
    const out = await ask(req, env);
    if (!out || !out.text) return json({ error: "unavailable", detail: out.tried }, 503, h);
    return json({ text: out.text }, 200, h);
  },
};
