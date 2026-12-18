import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { db } from "../../config/db.js";
import { ordersCollection } from "../commerce/commerce.repository.js";
import { productsCollection } from "../product/product.repository.js";
import { reviewsCollection, type Review } from "./review.repository.js";

function objectId(value: unknown) { return typeof value === "string" && ObjectId.isValid(value) ? new ObjectId(value) : null; }
function userId(req: Request) { return objectId(req.authSession?.user.id); }
function text(value: unknown) { return typeof value === "string" ? value.trim() : ""; }
function page(value: unknown, fallback: number) { const parsed = typeof value === "string" ? Number(value) : fallback; return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback; }
function reviewId(req: Request) { return objectId(req.params.id); }
function productParam(req: Request) { return objectId(req.params.productId); }
function serialize(review: Review & { _id: ObjectId }, names?: { buyer?: string; product?: string }) {
  return { id: review._id.toString(), productId: review.productId.toString(), buyerId: review.buyerId.toString(), sellerId: review.sellerId.toString(), orderId: review.orderId.toString(), rating: review.rating, comment: review.comment, status: review.status, moderationReason: review.moderationReason, createdAt: review.createdAt, updatedAt: review.updatedAt, buyerName: names?.buyer || undefined, productName: names?.product || undefined };
}

async function recalculateProduct(productId: ObjectId) {
  const [summary] = await reviewsCollection.aggregate<{ _id: ObjectId; averageRating: number; reviewCount: number }>([
    { $match: { productId, status: "active" } },
    { $group: { _id: "$productId", averageRating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
  ]).toArray();
  await productsCollection.updateOne({ _id: productId }, { $set: { averageRating: summary?.averageRating || 0, reviewCount: summary?.reviewCount || 0, updatedAt: new Date() } });
}

async function reviewInput(body: unknown) {
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const rating = Number(input.rating), comment = text(input.comment);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !comment || comment.length > 2000) return null;
  return { rating, comment };
}

async function withNames(reviews: Array<Review & { _id: ObjectId }>) {
  const buyerIds = [...new Set(reviews.map((review) => review.buyerId.toString()))].map((id) => new ObjectId(id));
  const productIds = [...new Set(reviews.map((review) => review.productId.toString()))].map((id) => new ObjectId(id));
  const [buyers, products] = await Promise.all([
    buyerIds.length ? db.collection("users").find({ _id: { $in: buyerIds } }, { projection: { name: 1 } }).toArray() : [],
    productIds.length ? productsCollection.find({ _id: { $in: productIds } }, { projection: { name: 1 } }).toArray() : [],
  ]);
  const buyerMap = new Map(buyers.map((buyer) => [buyer._id.toString(), String(buyer.name || "PixelMart buyer")]));
  const productMap = new Map(products.map((product) => [product._id.toString(), product.name]));
  return reviews.map((review) => serialize(review, { buyer: buyerMap.get(review.buyerId.toString()), product: productMap.get(review.productId.toString()) }));
}

export async function listPublicReviews(req: Request, res: Response) {
  const productId = productParam(req), pageNumber = page(req.query.page, 1), pageSize = Math.min(page(req.query.pageSize, 10), 48);
  if (!productId) { res.status(400).json({ message: "Invalid product id." }); return; }
  const product = await productsCollection.findOne({ _id: productId, status: "approved" }, { projection: { _id: 1 } });
  if (!product) { res.status(404).json({ message: "Product not found." }); return; }
  const filter = { productId, status: "active" as const };
  const [total, reviews] = await Promise.all([reviewsCollection.countDocuments(filter), reviewsCollection.find(filter).sort({ createdAt: -1 }).skip((pageNumber - 1) * pageSize).limit(pageSize).toArray()]);
  const publicReviews = await withNames(reviews as Array<Review & { _id: ObjectId }>);
  res.json({ reviews: publicReviews.map(({ id, rating, comment, buyerName, createdAt }) => ({ id, rating, comment, buyerName, createdAt })), total, page: pageNumber, pageSize, totalPages: Math.ceil(total / pageSize) });
}

export async function listBuyerReviews(req: Request, res: Response) {
  const buyerId = userId(req); if (!buyerId) { res.status(400).json({ message: "Invalid buyer identity." }); return; }
  const reviews = await reviewsCollection.find({ buyerId }).sort({ updatedAt: -1 }).toArray();
  res.json({ reviews: await withNames(reviews as Array<Review & { _id: ObjectId }>) });
}

export async function getBuyerEligibility(req: Request, res: Response) {
  const buyerId = userId(req), productId = productParam(req);
  if (!buyerId || !productId) { res.status(400).json({ message: "Invalid product id." }); return; }
  const product = await productsCollection.findOne({ _id: productId, status: "approved" }, { projection: { sellerId: 1 } });
  if (!product) { res.status(404).json({ message: "Product not found." }); return; }
  const review = await reviewsCollection.findOne({ productId, buyerId });
  const order = product.sellerId.equals(buyerId) ? null : await ordersCollection.findOne({ buyerId, status: "paid", "items.productId": productId }, { projection: { _id: 1 } });
  res.json({ eligible: Boolean(order) && !product.sellerId.equals(buyerId), review: review ? serialize(review as Review & { _id: ObjectId }) : null });
}

export async function listReviewableProducts(req: Request, res: Response) {
  const buyerId = userId(req); if (!buyerId) { res.status(400).json({ message: "Invalid buyer identity." }); return; }
  const orders = await ordersCollection.find({ buyerId, status: "paid" }, { projection: { items: 1 } }).toArray();
  const productIds = [...new Set(orders.flatMap((order) => order.items.map((item: any) => item.productId.toString())))].filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
  const existing = productIds.length ? await reviewsCollection.find({ buyerId, productId: { $in: productIds } }, { projection: { productId: 1 } }).toArray() : [];
  const reviewed = new Set(existing.map((review) => review.productId.toString()));
  const products = productIds.length ? await productsCollection.find({ _id: { $in: productIds }, status: "approved", sellerId: { $ne: buyerId } }, { projection: { name: 1 } }).toArray() : [];
  res.json({ products: products.filter((product) => !reviewed.has(product._id.toString())).map((product) => ({ id: product._id.toString(), name: product.name })) });
}

export async function createReview(req: Request, res: Response) {
  const buyerId = userId(req), productId = productParam(req), input = await reviewInput(req.body);
  if (!buyerId || !productId || !input) { res.status(400).json({ message: "A valid product, rating from 1 to 5, and comment are required." }); return; }
  const product = await productsCollection.findOne({ _id: productId, status: "approved" });
  if (!product) { res.status(404).json({ message: "Product not found." }); return; }
  if (product.sellerId.equals(buyerId)) { res.status(403).json({ message: "You cannot review your own product." }); return; }
  const order = await ordersCollection.findOne({ buyerId, status: "paid", "items.productId": productId }, { projection: { _id: 1 } });
  if (!order) { res.status(403).json({ message: "A paid order is required to review this product." }); return; }
  const now = new Date();
  const review: Review = { productId, buyerId, sellerId: product.sellerId, orderId: order._id, ...input, status: "active", moderationReason: null, createdAt: now, updatedAt: now };
  try {
    const result = await reviewsCollection.insertOne(review);
    await recalculateProduct(productId);
    res.status(201).json({ review: serialize({ ...review, _id: result.insertedId }) });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) { res.status(409).json({ message: "You have already reviewed this product." }); return; }
    throw error;
  }
}

export async function updateOwnReview(req: Request, res: Response) {
  const buyerId = userId(req), id = reviewId(req), input = await reviewInput(req.body);
  if (!buyerId || !id || !input) { res.status(400).json({ message: "A valid rating from 1 to 5 and comment are required." }); return; }
  const current = await reviewsCollection.findOne({ _id: id, buyerId });
  if (!current) { res.status(404).json({ message: "Review not found." }); return; }
  const updated = await reviewsCollection.findOneAndUpdate({ _id: id, buyerId }, { $set: { ...input, updatedAt: new Date() } }, { returnDocument: "after" });
  await recalculateProduct(current.productId);
  res.json({ review: serialize(updated as Review & { _id: ObjectId }) });
}

export async function deleteOwnReview(req: Request, res: Response) {
  const buyerId = userId(req), id = reviewId(req); if (!buyerId || !id) { res.status(400).json({ message: "Invalid review id." }); return; }
  const current = await reviewsCollection.findOne({ _id: id, buyerId });
  if (!current) { res.status(404).json({ message: "Review not found." }); return; }
  await reviewsCollection.deleteOne({ _id: id, buyerId });
  await recalculateProduct(current.productId);
  res.json({ deleted: true });
}

export async function listSellerReviews(req: Request, res: Response) {
  const sellerId = userId(req); if (!sellerId) { res.status(400).json({ message: "Invalid seller identity." }); return; }
  const filter: Record<string, unknown> = { sellerId, status: "active" };
  if (typeof req.query.productId === "string" && ObjectId.isValid(req.query.productId)) filter.productId = new ObjectId(req.query.productId);
  if (typeof req.query.rating === "string" && /^[1-5]$/.test(req.query.rating)) filter.rating = Number(req.query.rating);
  const reviews = await reviewsCollection.find(filter).sort({ createdAt: -1 }).toArray();
  res.json({ reviews: await withNames(reviews as Array<Review & { _id: ObjectId }>) });
}

export async function listAdminReviews(req: Request, res: Response) {
  const filter: Record<string, unknown> = {};
  if (typeof req.query.rating === "string" && /^[1-5]$/.test(req.query.rating)) filter.rating = Number(req.query.rating);
  const reviews = await reviewsCollection.find(filter).sort({ createdAt: -1 }).toArray();
  res.json({ reviews: await withNames(reviews as Array<Review & { _id: ObjectId }>) });
}

export async function removeReview(req: Request, res: Response) {
  const id = reviewId(req), reason = text(req.body?.moderationReason); if (!id) { res.status(400).json({ message: "Invalid review id." }); return; }
  if (!reason) { res.status(400).json({ message: "A moderation reason is required." }); return; }
  const current = await reviewsCollection.findOne({ _id: id }); if (!current) { res.status(404).json({ message: "Review not found." }); return; }
  const updated = await reviewsCollection.findOneAndUpdate({ _id: id }, { $set: { status: "removed", moderationReason: reason, updatedAt: new Date() } }, { returnDocument: "after" });
  await recalculateProduct(current.productId);
  res.json({ review: serialize(updated as Review & { _id: ObjectId }) });
}
