import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { db } from "../../config/db.js";
import { sellerOrdersCollection, sellerProductsCollection } from "./seller.repository.js";

function sellerId(req: Request) { return typeof req.authSession?.user.id === "string" && ObjectId.isValid(req.authSession.user.id) ? new ObjectId(req.authSession.user.id) : null; }
function page(value: unknown) { const parsed = typeof value === "string" ? Number(value) : 1; return Number.isInteger(parsed) && parsed > 0 ? parsed : 1; }
function text(value: unknown) { return typeof value === "string" ? value.trim() : ""; }
function orderItemStages(id: ObjectId) { return [{ $match: { status: "paid", "items.sellerId": id } }, { $unwind: "$items" }, { $match: { "items.sellerId": id } }]; }
function monthKey(date: Date) { return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`; }
function monthRange() { const now = new Date(); const months: Array<{ key: string; month: string; sales: number; earnings: number }> = []; for (let index = 11; index >= 0; index -= 1) { const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - index, 1)); months.push({ key: monthKey(date), month: date.toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }), sales: 0, earnings: 0 }); } return months; }

export async function getSellerOverview(req: Request, res: Response) {
  const id = sellerId(req); if (!id) { res.status(400).json({ message: "Invalid seller identity." }); return; }
  const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0); start.setUTCMonth(start.getUTCMonth() - 11);
  const [productData, salesData] = await Promise.all([
    sellerProductsCollection.aggregate([{ $match: { sellerId: id } }, { $facet: { totals: [{ $group: { _id: null, total: { $sum: 1 }, averageRating: { $avg: "$averageRating" } } }], statuses: [{ $group: { _id: "$status", count: { $sum: 1 } } }] } }]).toArray(),
    sellerOrdersCollection.aggregate([...orderItemStages(id), { $facet: { totals: [{ $group: { _id: null, totalSales: { $sum: { $ifNull: ["$items.quantity", 1] } }, totalEarnings: { $sum: { $ifNull: ["$items.sellerEarning", 0] } } } }], monthly: [{ $match: { createdAt: { $gte: start } } }, { $group: { _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } }, sales: { $sum: { $ifNull: ["$items.quantity", 1] } }, earnings: { $sum: { $ifNull: ["$items.sellerEarning", 0] } } } }], bestSelling: [{ $group: { _id: "$items.productId", product: { $first: "$items.name" }, sales: { $sum: { $ifNull: ["$items.quantity", 1] } }, earnings: { $sum: { $ifNull: ["$items.sellerEarning", 0] } } } }, { $sort: { sales: -1, earnings: -1 } }, { $limit: 5 }] } }]).toArray(),
  ]);
  const productsFacet: any = productData[0] || {}, totals = productsFacet.totals?.[0] || {}, statuses = new Map((productsFacet.statuses || []).map((item: any) => [item._id, item.count])); const salesFacet: any = salesData[0] || {}, sales = salesFacet.totals?.[0] || {};
  const monthly = monthRange(); const monthlyMap = new Map<string, any>((salesFacet.monthly || []).map((item: any) => [`${item._id.year}-${String(item._id.month).padStart(2, "0")}`, item])); for (const month of monthly) { const found = monthlyMap.get(month.key); if (found) { month.sales = found.sales; month.earnings = found.earnings; } }
  res.json({ totalProducts: totals.total || 0, approvedProducts: statuses.get("approved") || 0, pendingProducts: statuses.get("pending") || 0, rejectedProducts: statuses.get("rejected") || 0, totalSales: sales.totalSales || 0, estimatedEarnings: sales.totalEarnings || 0, averageRating: totals.averageRating || 0, monthlySales: monthly, bestSellingProducts: (salesFacet.bestSelling || []).map((item: any) => ({ productId: item._id?.toString(), productName: item.product || "Product", sales: item.sales, earnings: item.earnings })) });
}

export async function listSellerSales(req: Request, res: Response) {
  const id = sellerId(req); if (!id) { res.status(400).json({ message: "Invalid seller identity." }); return; }
  const pageNumber = page(req.query.page), pageSize = Math.min(page(req.query.pageSize), 48);
  const result = await sellerOrdersCollection.aggregate([...orderItemStages(id), { $facet: { rows: [{ $sort: { createdAt: -1 } }, { $skip: (pageNumber - 1) * pageSize }, { $limit: pageSize }, { $project: { _id: 0, orderId: { $toString: "$_id" }, date: "$createdAt", productId: { $toString: "$items.productId" }, product: "$items.name", quantity: { $ifNull: ["$items.quantity", 1] }, grossSale: { $ifNull: ["$items.finalPrice", "$items.price"] }, commission: { $ifNull: ["$items.commission", 0] }, netEarning: { $ifNull: ["$items.sellerEarning", 0] } } }], total: [{ $count: "count" }] } }]).toArray();
  res.json({ sales: result[0]?.rows || [], total: result[0]?.total?.[0]?.count || 0, page: pageNumber, pageSize, totalPages: Math.ceil((result[0]?.total?.[0]?.count || 0) / pageSize) });
}

export async function getSellerEarnings(req: Request, res: Response) {
  const id = sellerId(req); if (!id) { res.status(400).json({ message: "Invalid seller identity." }); return; }
  const pageNumber = page(req.query.page), pageSize = Math.min(page(req.query.pageSize), 48);
  const result = await sellerOrdersCollection.aggregate([...orderItemStages(id), { $facet: { totals: [{ $group: { _id: null, gross: { $sum: { $ifNull: ["$items.finalPrice", "$items.price"] } }, commission: { $sum: { $ifNull: ["$items.commission", 0] } }, net: { $sum: { $ifNull: ["$items.sellerEarning", 0] } } } }], history: [{ $sort: { createdAt: -1 } }, { $skip: (pageNumber - 1) * pageSize }, { $limit: pageSize }, { $project: { _id: 0, orderId: { $toString: "$_id" }, date: "$createdAt", product: "$items.name", gross: { $ifNull: ["$items.finalPrice", "$items.price"] }, commission: { $ifNull: ["$items.commission", 0] }, net: { $ifNull: ["$items.sellerEarning", 0] } } }], total: [{ $count: "count" }] } }]).toArray();
  const totals = result[0]?.totals?.[0] || {}, total = result[0]?.total?.[0]?.count || 0; res.json({ totalGross: totals.gross || 0, platformCommission: totals.commission || 0, netEarnings: totals.net || 0, history: result[0]?.history || [], total, page: pageNumber, pageSize, totalPages: Math.ceil(total / pageSize) });
}

export async function getSellerProfile(req: Request, res: Response) {
  const id = sellerId(req); if (!id) { res.status(400).json({ message: "Invalid seller identity." }); return; }
  const user = await db.collection("users").findOne({ _id: id }, { projection: { email: 1, name: 1, image: 1, phone: 1, bio: 1, role: 1, status: 1, sellerApplication: 1 } }); if (!user) { res.status(404).json({ message: "Profile not found." }); return; }
  res.json({ user: { id: user._id.toString(), email: user.email, name: user.name, image: user.image || null, phone: user.phone || "", bio: user.bio || "", role: user.role, status: user.status, sellerApplication: user.sellerApplication || null } });
}

export async function updateSellerProfile(req: Request, res: Response) {
  const id = sellerId(req); if (!id) { res.status(400).json({ message: "Invalid seller identity." }); return; }
  const input = req.body && typeof req.body === "object" ? req.body as Record<string, unknown> : {}; const name = text(input.name), image = text(input.image), phone = text(input.phone), bio = text(input.bio), storeName = text(input.storeName), storeDescription = text(input.storeDescription);
  if (!name || name.length > 100 || image.length > 500 || (image && !/^https?:\/\//i.test(image)) || phone.length > 40 || bio.length > 1000 || !storeName || storeName.length > 100 || !storeDescription || storeDescription.length > 1000) { res.status(400).json({ message: "Please provide valid seller profile details." }); return; }
  const current = await db.collection("users").findOne({ _id: id }, { projection: { sellerApplication: 1 } }); if (!current) { res.status(404).json({ message: "Profile not found." }); return; }
  const updated = await db.collection("users").findOneAndUpdate({ _id: id }, { $set: { name, image: image || null, phone, bio, "sellerApplication.storeName": storeName, "sellerApplication.storeDescription": storeDescription, updatedAt: new Date() } }, { returnDocument: "after", projection: { email: 1, name: 1, image: 1, phone: 1, bio: 1, role: 1, status: 1, sellerApplication: 1 } });
  res.json({ user: updated });
}
