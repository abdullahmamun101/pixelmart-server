import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { db } from "../../config/db.js";
import { buyerOrdersCollection, buyerReviewsCollection } from "./buyer.repository.js";

function userId(req: Request) { return typeof req.authSession?.user.id === "string" && ObjectId.isValid(req.authSession.user.id) ? new ObjectId(req.authSession.user.id) : null; }
function orderId(req: Request) { return typeof req.params.id === "string" && ObjectId.isValid(req.params.id) ? new ObjectId(req.params.id) : null; }
function page(value: unknown) { const parsed = typeof value === "string" ? Number(value) : 1; return Number.isInteger(parsed) && parsed > 0 ? parsed : 1; }
function serializeOrder(order: any) { return { id: String(order._id), date: order.createdAt, createdAt: order.createdAt, paidAt: order.paidAt || null, products: (order.items || []).map((item: any) => ({ productId: String(item.productId), name: String(item.name || "Product"), quantity: Number(item.quantity || 1), fileType: item.fileType || undefined })), subtotal: order.subtotal || 0, discount: order.discount || 0, total: order.total || 0, paymentStatus: order.stripePaymentStatus || (order.status === "paid" ? "paid" : order.status), orderStatus: order.status }; }

export async function getBuyerProfile(req: Request, res: Response) {
  const buyerId = userId(req); if (!buyerId) { res.status(400).json({ message: "Invalid buyer identity." }); return; }
  const user = await db.collection("users").findOne({ _id: buyerId }, { projection: { email: 1, name: 1, image: 1, phone: 1, bio: 1, role: 1, status: 1 } });
  if (!user) { res.status(404).json({ message: "Profile not found." }); return; }
  res.json({ user });
}

export async function getBuyerOverview(req: Request, res: Response) {
  const buyerId = userId(req); if (!buyerId) { res.status(400).json({ message: "Invalid buyer identity." }); return; }
  const [summary, recentOrders, account, reviews] = await Promise.all([
    buyerOrdersCollection.aggregate([{ $match: { buyerId, status: "paid" } }, { $facet: { totals: [{ $group: { _id: null, totalPurchases: { $sum: 1 }, totalAmountSpent: { $sum: "$total" } } }], products: [{ $unwind: "$items" }, { $group: { _id: "$items.productId" } }, { $count: "count" }] } }]).toArray(),
    buyerOrdersCollection.find({ buyerId, status: "paid" }).sort({ createdAt: -1 }).limit(5).toArray(),
    db.collection("users").findOne({ _id: buyerId }, { projection: { recentDownloads: { $slice: -5 } } }),
    buyerReviewsCollection.countDocuments({ buyerId }),
  ]);
  const totals = summary[0]?.totals?.[0] || {}; const downloadableProducts = summary[0]?.products?.[0]?.count || 0;
  const recentDownloads = (account?.recentDownloads || []).slice().reverse().slice(0, 5);
  const downloadProductIds = recentDownloads.map((item: any) => item.productId).filter((id: unknown): id is ObjectId => id instanceof ObjectId);
  const downloadProducts = downloadProductIds.length ? await db.collection("products").find({ _id: { $in: downloadProductIds } }, { projection: { name: 1, fileType: 1 } }).toArray() : [];
  const downloadMap = new Map(downloadProducts.map((product) => [product._id.toString(), product]));
  res.json({ totalPurchases: totals.totalPurchases || 0, totalAmountSpent: totals.totalAmountSpent || 0, downloadableProducts, totalReviews: reviews, recentPurchases: recentOrders.map(serializeOrder), recentlyAccessedDownloads: recentDownloads.map((item: any) => ({ productId: item.productId?.toString(), downloadedAt: item.downloadedAt, productName: downloadMap.get(item.productId?.toString())?.name || "Product", fileType: downloadMap.get(item.productId?.toString())?.fileType || "bin", orderId: item.orderId?.toString?.() || item.orderId })) });
}

export async function listBuyerOrders(req: Request, res: Response) {
  const buyerId = userId(req); if (!buyerId) { res.status(400).json({ message: "Invalid buyer identity." }); return; }
  const pageNumber = page(req.query.page), pageSize = Math.min(page(req.query.pageSize), 48), filter = { buyerId };
  const [total, orders] = await Promise.all([buyerOrdersCollection.countDocuments(filter), buyerOrdersCollection.find(filter).sort({ createdAt: -1 }).skip((pageNumber - 1) * pageSize).limit(pageSize).toArray()]);
  res.json({ orders: orders.map(serializeOrder), total, page: pageNumber, pageSize, totalPages: Math.ceil(total / pageSize) });
}

export async function getBuyerOrder(req: Request, res: Response) {
  const buyerId = userId(req), id = orderId(req); if (!buyerId || !id) { res.status(400).json({ message: "Invalid order id." }); return; }
  const order = await buyerOrdersCollection.findOne({ _id: id, buyerId }); if (!order) { res.status(404).json({ message: "Order not found." }); return; }
  res.json({ order: { ...serializeOrder(order), transaction: { paymentStatus: order.stripePaymentStatus || (order.status === "paid" ? "paid" : order.status), paidAt: order.paidAt || null, stripeSessionId: order.stripeSessionId ? String(order.stripeSessionId) : null, paymentIntentId: order.stripePaymentIntentId ? String(order.stripePaymentIntentId) : null, currency: order.currency || "usd" } } });
}

export async function updateBuyerProfile(req: Request, res: Response) {
  const buyerId = userId(req); if (!buyerId) { res.status(400).json({ message: "Invalid buyer identity." }); return; }
  const body = req.body && typeof req.body === "object" ? req.body as Record<string, unknown> : {};
  const name = typeof body.name === "string" ? body.name.trim() : "", image = typeof body.image === "string" ? body.image.trim() : "", phone = typeof body.phone === "string" ? body.phone.trim() : "", bio = typeof body.bio === "string" ? body.bio.trim() : "";
  if (!name || name.length > 100 || image.length > 500 || phone.length > 40 || bio.length > 1000 || (image && !/^https?:\/\//i.test(image))) { res.status(400).json({ message: "Please provide valid profile details." }); return; }
  const updated = await db.collection("users").findOneAndUpdate({ _id: buyerId }, { $set: { name, image: image || null, phone, bio, updatedAt: new Date() } }, { returnDocument: "after", projection: { email: 1, name: 1, image: 1, phone: 1, bio: 1, role: 1, status: 1 } });
  res.json({ user: updated });
}
