export const aiConfig = {
  model: process.env.AI_MODEL || "gemini-decision-2",
  endpoint: process.env.AI_ENDPOINT || "https://generativelanguage.googleapis.com/v1beta/decisions",
  timeoutMs: Math.max(1000, Number(process.env.AI_TIMEOUT_MS) || 8000),
  rateLimit: Math.max(1, Number(process.env.AI_RATE_LIMIT) || 10),
  rateWindowMs: Math.max(1000, Number(process.env.AI_RATE_WINDOW_MS) || 60_000),
  cacheTtlMs: Math.max(1000, Number(process.env.AI_CACHE_TTL_MS) || 30_000),
};
