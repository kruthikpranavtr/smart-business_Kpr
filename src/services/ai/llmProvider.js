// Gemini access for questions that the business records cannot answer.
// Business numbers never come from here: they are always read from the records themselves.

const MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];

const getKey = () => import.meta.env?.VITE_GEMINI_API_KEY;

function rules(canSearch) {
  const now = new Date().toString();
  return canSearch
    ? `Now it is ${now}. Your training data is older than this. For anything that can change (leaders, news, prices, tax rates, laws, versions), use Google Search before answering, never memory. Prefer official and recent pages.`
    : `Now it is ${now}. Google Search is not available for this answer. If the question is about something that can change, say that you could not check it live and it may be out of date.`;
}

export const llmProvider = {
  isExternalAvailable: () => Boolean(getKey()),

  // Returns { text, live, links, searchHtml }. Throws a readable error when no model answers.
  answer: async (question, context = '') => {
    let status = 0;
    // Every model with Google Search first; without it only when search fails everywhere
    for (const live of [true, false]) {
      for (const model of MODELS) {
        try {
          // Note: a VITE_ key is visible to everyone who opens the site. Use it for local demos only.
          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': getKey() },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: `${context}\n\n${rules(live)}` }] },
              contents: [{ role: 'user', parts: [{ text: question }] }],
              ...(live ? { tools: [{ google_search: {} }] } : {})
            })
          });
          if (!res.ok) {
            status = res.status;
            if (status === 400 || status === 401 || status === 403) break;
            continue;
          }
          const candidate = (await res.json()).candidates?.[0];
          const text = (candidate?.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();
          if (!text) continue;
          const meta = candidate.groundingMetadata;
          const links = new Map();
          for (const { web } of meta?.groundingChunks || []) {
            if (/^https?:\/\//i.test(web?.uri || '') && links.size < 6) links.set(web.uri, web.title || new URL(web.uri).hostname);
          }
          return { text, live, links: [...links].map(([url, title]) => ({ url, title })), searchHtml: meta?.searchEntryPoint?.renderedContent || '' };
        } catch (e) {
          console.warn(`Gemini ${model} did not answer:`, e);
        }
      }
    }
    if (status === 429) throw new Error('The AI usage limit has been reached. Please try again in a minute.');
    if (status === 401 || status === 403) throw new Error('The Gemini API key was not accepted.');
    throw new Error('The AI service is not responding right now. Please try again.');
  }
};
