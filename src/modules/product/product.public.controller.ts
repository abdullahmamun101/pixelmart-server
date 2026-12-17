import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { db } from "../../config/db.js";
import { categoriesCollection } from "../category/category.repository.js";
import { productsCollection, type Product } from "./product.repository.js";

const allowedSorts = new Set(["price_asc", "price_desc", "recent", "best_selling"]);
const allowedFileTypes = new Set(["zip", "pdf"]);

function escapeRegex(value: string) { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function parseNumber(value: unknown) { return typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : null; }
function publicProduct(product: Product & { _id: ObjectId }, categoryName?: string, sellerName?: string) { const { sellerId, categoryId, fileKey: _fileKey, ...rest } = product; return { ...rest, id: String(product._id), sellerId: String(sellerId), categoryId: String(categoryId), ...(categoryName ? { categoryName } : {}), ...(sellerName ? { sellerName } : {}) }; }

export async function enrich(products: Array<Product & { _id: ObjectId }>) {
  const sellerIds = [...new Set(products.map((product) => product.sellerId.toString()))].map((id) => new ObjectId(id));
  const categoryIds = [...new Set(products.map((product) => product.categoryId.toString()))].map((id) => new ObjectId(id));
  const [sellers, categories] = await Promise.all([
    sellerIds.length ? db.collection("users").find({ _id: { $in: sellerIds } }, { projection: { name: 1 } }).toArray() : [],
    categoryIds.length ? categoriesCollection.find({ _id: { $in: categoryIds } }, { projection: { name: 1 } }).toArray() : [],
  ]);
  const sellerMap = new Map(sellers.map((seller) => [seller._id.toString(), String(seller.name || "")]))
  const categoryMap = new Map(categories.map((category) => [category._id.toString(), String(category.name || "")]))
  return products.map((product) => publicProduct(product, categoryMap.get(product.categoryId.toString()), sellerMap.get(product.sellerId.toString())));
}

export async function listPublicProducts(req: Request, res: Response) {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const category = typeof req.query.category === "string" ? req.query.category : "";
  const fileType = typeof req.query.fileType === "string" ? req.query.fileType : "";
  const sort = typeof req.query.sort === "string" && req.query.sort ? req.query.sort : "recent";
  const pageValue = parseNumber(req.query.page) ?? 1;
  const pageSizeValue = parseNumber(req.query.pageSize) ?? 12;
  const minPrice = parseNumber(req.query.minPrice);
  const maxPrice = parseNumber(req.query.maxPrice);
  const rating = parseNumber(req.query.rating);
  if (!Number.isInteger(pageValue) || pageValue < 1 || !Number.isInteger(pageSizeValue) || pageSizeValue < 1 || pageSizeValue > 48 || (minPrice !== null && minPrice < 0) || (maxPrice !== null && maxPrice < 0) || (minPrice !== null && maxPrice !== null && minPrice > maxPrice) || (rating !== null && (rating < 0 || rating > 5)) || (category && !ObjectId.isValid(category)) || (fileType && !allowedFileTypes.has(fileType)) || !allowedSorts.has(sort) || search.length > 100) {
    res.status(400).json({ message: "Invalid product search, filter, sort, or pagination parameters." });
    return;
  }
  const filter: Record<string, unknown> = { status: "approved" };
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    const matchingCreators = await db.collection("users").find({ name: pattern }, { projection: { _id: 1 } }).toArray();
    const searchClauses: Array<Record<string, unknown>> = [{ name: pattern }, { description: pattern }, { shortDescription: pattern }, { tags: pattern }, { fileType: pattern }];
    if (matchingCreators.length) searchClauses.push({ sellerId: { $in: matchingCreators.map((creator) => creator._id) } });
    filter.$or = searchClauses;
  }
  if (category) filter.categoryId = new ObjectId(category);
  if (fileType) filter.fileType = fileType;
  if (rating !== null) filter.averageRating = { $gte: rating };
  if (minPrice !== null || maxPrice !== null) {
    const priceExpressions = [];
    if (minPrice !== null) priceExpressions.push({ $gte: [{ $ifNull: ["$discountPrice", "$price"] }, minPrice] });
    if (maxPrice !== null) priceExpressions.push({ $lte: [{ $ifNull: ["$discountPrice", "$price"] }, maxPrice] });
    filter.$expr = { $and: priceExpressions };
  }
  const sortStage = sort === "price_asc" ? { effectivePrice: 1 } : sort === "price_desc" ? { effectivePrice: -1 } : sort === "best_selling" ? { totalSales: -1, createdAt: -1 } : { createdAt: -1 };
  const skip = (pageValue - 1) * pageSizeValue;
  const [total, products] = await Promise.all([
    productsCollection.countDocuments(filter),
    productsCollection.aggregate([{ $match: filter }, { $addFields: { effectivePrice: { $ifNull: ["$discountPrice", "$price"] } } }, { $sort: sortStage }, { $skip: skip }, { $limit: pageSizeValue }, { $project: { effectivePrice: 0 } }]).toArray(),
  ]);
  const totalPages = Math.ceil(total / pageSizeValue);
  res.json({ products: await enrich(products as Array<Product & { _id: ObjectId }>), total, page: pageValue, totalPages, pageSize: pageSizeValue });
}

export async function getPublicProduct(req: Request, res: Response) {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) { res.status(400).json({ message: "Invalid product id." }); return; }
  const product = await productsCollection.findOne({ _id: new ObjectId(id), status: "approved" });
  if (!product) { res.status(404).json({ message: "Product not found." }); return; }
  const [enriched] = await enrich([product as Product & { _id: ObjectId }]);
  const category = await categoriesCollection.findOne({ _id: product.categoryId }, { projection: { name: 1 } });
  const seller = await db.collection("users").findOne({ _id: product.sellerId }, { projection: { name: 1, image: 1 } });
  const reviews = await db.collection("reviews").find({ productId: product._id }).sort({ createdAt: -1 }).toArray();
  res.json({ product: { ...enriched, category: category ? { id: String(category._id), name: category.name } : null, seller: seller ? { id: String(seller._id), name: seller.name, image: seller.image || null } : null, reviews: reviews.map((review) => ({ ...review, _id: undefined, productId: undefined })) } });
}

export async function getPublicSeller(req: Request, res: Response) {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) { res.status(400).json({ message: "Invalid seller id." }); return; }
  const seller = await db.collection("users").findOne({ _id: new ObjectId(id), role: "seller" }, { projection: { name: 1, image: 1, sellerApplication: 1 } });
  if (!seller) { res.status(404).json({ message: "Seller not found." }); return; }
  const products = await productsCollection.find({ sellerId: seller._id, status: "approved" }).sort({ createdAt: -1 }).toArray();
  res.json({ seller: { id: String(seller._id), name: seller.name, image: seller.image || null, storeName: seller.sellerApplication?.storeName || seller.name, storeDescription: seller.sellerApplication?.storeDescription || "" }, products: await enrich(products as Array<Product & { _id: ObjectId }>) });
}
