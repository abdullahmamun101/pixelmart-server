import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { enrich } from "../product/product.public.controller.js";
import { productsCollection, type Product } from "../product/product.repository.js";
import { aiConfig } from "./ai.config.js";

const requests = new Map<string, { count: number; resetAt: number }>();
const cache = new Map<string, { expiresAt: number; body: { recommendations: any[]; fallback: false } }>();

function queryText(value: unknown) { return typeof value === "string" ? value.trim() : ""; }
function escapeRegex(value: string) { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function clientIp(req: Request) { return String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim(); }
function allowedRequest(ip: string) { const now = Date.now(), current = requests.get(ip); if (!current || current.resetAt <= now) { requests.set(ip, { count: 1, resetAt: now + aiConfig.rateWindowMs }); return true; } if (current.count >= aiConfig.rateLimit) return false; current.count += 1; return true; }
function logAiFailure(statusCode: number | string, errorType: string, providerMessage: string) { const safeMessage = providerMessage.replace(/https?:\/\/[^\s]+/gi, "[url redacted]").replace(/AQ\.[A-Za-z0-9_-]+|AIza[\w-]+/g, "[key redacted]").slice(0, 300); console.error("[ai] provider failure", { statusCode, errorType, providerMessage: safeMessage }); }
function publicProduct(product: any) { const { _id: _privateId, fileKey: _privateFileKey, ...safeProduct } = product; return safeProduct; }
function extractProviderMessage(rawBody: string) { try { const body = JSON.parse(rawBody); return body?.error?.message || body?.message || "Provider returned an error."; } catch { return rawBody || "Provider returned an error."; } }

async function shortlist(query: string) {
  const pattern = new RegExp(escapeRegex(query), "i");
  const matched = await productsCollection.find({ status: "approved", $or: [{ name: pattern }, { description: pattern }, { shortDescription: pattern }, { tags: pattern }] }).sort({ totalSales: -1, createdAt: -1 }).limit(12).toArray();
  if (matched.length >= 6) return matched;
  const fallback = await productsCollection.find({ status: "approved", _id: { $nin: matched.map((product) => product._id) } }).sort({ totalSales: -1, createdAt: -1 }).limit(12 - matched.length).toArray();
  return [...matched, ...fallback].slice(0, 12);
}

async function fallbackResults(products: Array<Product & { _id: ObjectId }>) { return { recommendations: (await enrich(products)).slice(0, 6).map(publicProduct), fallback: true }; }

function parseDecisionAnswers(body: any, candidates: any[]) {
  if (!body || typeof body.answers !== "object" || Array.isArray(body.answers)) return null;
  const ranked = Object.entries(body.answers).flatMap(([key, answer]: [string, any]) => {
    const index = Number(key.slice(1));
    return /^p\d+$/.test(key) && Number.isInteger(index) && index >= 0 && index < candidates.length && answer?.type === "noul" && typeof answer.noul === "number" && Number.isFinite(answer.noul) ? [{ index, probability: answer.noul }] : [];
  }).sort((left, right) => right.probability - left.probability).slice(0, 6);
  if (!ranked.length) return null;
  return ranked.map(({ index }) => publicProduct(candidates[index]));
}

export async function recommendProducts(req: Request, res: Response) {
  const query = queryText(req.body?.query);
  if (query.length < 3 || query.length > 300) { res.status(400).json({ message: "Tell us what you are looking for in 3 to 300 characters." }); return; }
  if (!allowedRequest(clientIp(req))) { res.status(429).json({ message: "Too many recommendation requests. Please try again shortly." }); return; }

  const cacheKey = query.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) { res.json(cached.body); return; }
  cache.delete(cacheKey);

  const shortlistProducts = await shortlist(query) as Array<Product & { _id: ObjectId }>;
  if (!shortlistProducts.length) { res.json({ recommendations: [], fallback: false }); return; }
  const fallback = async (status: number, errorType: string, providerMessage: string) => { logAiFailure(status, errorType, providerMessage); return res.status(status === 429 ? 502 : status).json({ message: "AI recommendations are temporarily unavailable.", ...(await fallbackResults(shortlistProducts)) }); };
  if (!process.env.AI_API_KEY) return fallback(503, "missing_key", "AI API key is not configured.");

  const candidates = (await enrich(shortlistProducts)).map(publicProduct);
  const candidateData = candidates.map((product, index) => ({ id: product.id, name: product.name, category: product.categoryName || "", shortDescription: product.shortDescription, tags: product.tags, price: product.discountPrice ?? product.price, fileType: product.fileType, shortlistIndex: index }));
  const questions = Object.fromEntries(candidateData.map((_, index) => [`p${index}`, { type: "noul", instructions: `Is shortlisted product p${index} a strong match for the user's request?`, criteria: { true_description: "The product meaningfully matches the request based on its supplied metadata.", false_description: "The product does not meaningfully match the request." } }]));
  const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), aiConfig.timeoutMs);
  try {
    const response = await fetch(aiConfig.endpoint, { method: "POST", signal: controller.signal, headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.AI_API_KEY }, body: JSON.stringify({ model: aiConfig.model, input: JSON.stringify({ query, shortlist: candidateData }), questions }) });
    if (response.status === 429) return fallback(502, "provider_rate_limit", extractProviderMessage(await response.text()));
    if (!response.ok) return fallback(502, "provider_http_error", extractProviderMessage(await response.text()));
    const recommendations = parseDecisionAnswers(await response.json(), candidates);
    if (!recommendations) return fallback(502, "unparsable_output", "Provider response did not contain valid decision answers.");
    const body = { recommendations, fallback: false as const }; cache.set(cacheKey, { expiresAt: Date.now() + aiConfig.cacheTtlMs, body }); res.json(body);
  } catch (error) { const timedOut = error instanceof Error && error.name === "AbortError"; return fallback(502, timedOut ? "timeout" : "network_error", error instanceof Error ? error.message : "Provider request failed."); }
  finally { clearTimeout(timeout); }
}
