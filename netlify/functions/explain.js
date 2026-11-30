// Netlify Function: пояснення розрахунку калькулятора ремонту через Gemini (OpenAI-сумісний API).
// Змінні середовища задаються в Netlify → Project configuration → Environment variables

const TIMEOUT_MS = 9000;

exports.handler = async (event) => {
  const reply = (text) => ({
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { Allow: "POST" },
      body: "Method Not Allowed",
    };
  }

  const { LLM_BASE_URL, LLM_KEY, LLM_MODEL } = process.env;
  if (!LLM_BASE_URL || !LLM_KEY || !LLM_MODEL) {
    console.error("[explain] Не задані змінні середовища:", {
      LLM_BASE_URL: Boolean(LLM_BASE_URL),
      LLM_KEY: Boolean(LLM_KEY),
      LLM_MODEL: Boolean(LLM_MODEL),
    });
    return reply(null);
  }

  try {
    const d = JSON.parse(event.body || "{}");
    const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
    const str = (x) => String(x || "").slice(0, 80);
    const prompt = `Ти асистент сервісного центру MobiKOR. Не вигадуй цін — використовуй ЛИШЕ ці числа.
Пристрій: ${str(d.device)}. Ремонт: ${str(d.part)}.
Деталь: ${num(d.partMin)}–${num(d.partMax)} ₴. Робота: ${num(d.hours)} год × ${num(d.rate)} ₴ = ${num(d.labor)} ₴.
Разом орієнтовно: ${num(d.min)}–${num(d.max)} ₴.
Поясни клієнту українською, коротко (до 4 речень): з чого складається ціна, чому діапазон широкий,
і порадь наступний крок (подивитись ціни на деталь або залишити заявку). Нагадай, що точну суму назве майстер після діагностики.`;

    const url = LLM_BASE_URL.replace(/\/+$/, "") + "/chat/completions";
    const r = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + LLM_KEY,
      },
      body: JSON.stringify({
        model: LLM_MODEL,
        max_tokens: 500,
        reasoning_effort: "none",
        messages: [{ role: "user", content: prompt }],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!r.ok) {
      const errText = await r.text().catch(() => "");
      console.error(
        "[explain] LLM повернув помилку",
        r.status,
        errText.slice(0, 500),
      );
      return reply(null);
    }

    const data = await r.json();
    const choice = data.choices?.[0];
    const text = choice?.message?.content?.trim();
    if (!text) {
      console.error(
        "[explain] Порожня відповідь LLM, finish_reason =",
        choice?.finish_reason,
        "usage =",
        JSON.stringify(data.usage),
      );
      return reply(null);
    }
    return reply(text);
  } catch (e) {
    console.error("[explain] Збій запиту:", e.name, e.message);
    return reply(null);
  }
};
