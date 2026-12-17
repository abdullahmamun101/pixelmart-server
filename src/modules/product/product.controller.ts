import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { categoriesCollection } from "../category/category.repository.js";
import { db, productsCollection, type Product, type ProductStatus } from "./product.repository.js";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const allowedFileTypes = new Set(["zip", "pdf"]);

function objectId(value: unknown) { return typeof value === "string" && ObjectId.isValid(value) ? new ObjectId(value) : null; }
function userId(req: Request) { return objectId(req.authSession?.user.id); }
function text(value: unknown) { return typeof value === "string" ? value.trim() : ""; }
function productId(req: Request) { return objectId(req.params.id); }
function isStatus(value: unknown): value is ProductStatus { return value === "pending" || value === "approved" || value === "rejected" || value === "archived"; }

function parseProductInput(body: unknown) {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const name = text(input.name), categoryId = objectId(input.categoryId), shortDescription = text(input.shortDescription), description = text(input.description), thumbnail = text(input.thumbnail), fileKey = text(input.fileKey);
  const previewImages = Array.isArray(input.previewImages) ? input.previewImages.filter((value): value is string => typeof value === "string" && value.trim().length > 0).map((value) => value.trim()).slice(0, 6) : [];
  const tags = Array.isArray(input.tags) ? input.tags.filter((value): value is string => typeof value === "string").map((value) => value.trim().toLowerCase()).filter(Boolean).slice(0, 20) : [];
  const price = Number(input.price), discountPrice = input.discountPrice === "" || input.discountPrice === null || typeof input.discountPrice === "undefined" ? undefined : Number(input.discountPrice);
  const fileType = text(input.fileType).toLowerCase(), fileSize = Number(input.fileSize);
  if (!name || name.length > 150 || !categoryId || !shortDescription || shortDescription.length > 300 || !description || description.length > 5000 || !thumbnail || !fileKey || !allowedFileTypes.has(fileType) || !Number.isInteger(fileSize) || fileSize <= 0 || fileSize > MAX_FILE_SIZE || !Number.isFinite(price) || price <= 0 || (discountPrice !== undefined && (!Number.isFinite(discountPrice) || discountPrice < 0 || discountPrice >= price))) return { error: "Please provide valid product details, pricing, category, and a ZIP/PDF file no larger than 10 MB." };
  return { value: { name, categoryId, shortDescription, description, thumbnail, previewImages, fileKey, price, ...(discountPrice === undefined ? {} : { discountPrice }), tags, fileType: fileType as "zip" | "pdf", fileSize } };
}

async function activeCategory(categoryId: ObjectId) { return categoriesCollection.findOne({ _id: categoryId, isActive: true }, { projection: { name: 1 } }); }
function serialize(product: Product & { _id: ObjectId }, categoryName?: string, sellerName?: string) { const { sellerId, categoryId, fileKey: _fileKey, ...rest } = product; return { ...rest, id: String(product._id), sellerId: String(sellerId), categoryId: String(categoryId), ...(categoryName ? { categoryName } : {}), ...(sellerName ? { sellerName } : {}) }; }

export async function createProduct(req: Request, res: Response) {
  const seller = userId(req); const parsed = parseProductInput(req.body);
  if (!seller || "error" in parsed) { res.status(400).json({ message: !seller ? "Invalid seller identity." : parsed.error }); return; }
  if (!(await activeCategory(parsed.value.categoryId)) || !parsed.value.fileKey.startsWith(`pixelmart/products/${seller.toHexString()}/`)) { res.status(400).json({ message: "Category must be active and the product file must be uploaded through the signed product upload." }); return; }
  const now = new Date(); const product: Product = { sellerId: seller, ...parsed.value, status: "pending", rejectionReason: null, totalSales: 0, averageRating: 0, reviewCount: 0, createdAt: now, updatedAt: now };
  const result = await productsCollection.insertOne(product); res.status(201).json({ product: serialize({ ...product, _id: result.insertedId }) });
}

export async function listOwnProducts(req: Request, res: Response) { const seller = userId(req); if (!seller) { res.status(400).json({ message: "Invalid seller identity." }); return; } const products = await productsCollection.find({ sellerId: seller }).sort({ createdAt: -1 }).toArray(); res.json({ products: products.map((product) => serialize(product as Product & { _id: ObjectId })) }); }

export async function getOwnProduct(req: Request, res: Response) { const seller = userId(req), id = productId(req); if (!seller || !id) { res.status(400).json({ message: "Invalid product id." }); return; } const product = await productsCollection.findOne({ _id: id, sellerId: seller }); if (!product) { res.status(404).json({ message: "Product not found." }); return; } res.json({ product: serialize(product as Product & { _id: ObjectId }) }); }

export async function updateProduct(req: Request, res: Response) {
  const seller = userId(req), id = productId(req); if (!seller || !id) { res.status(400).json({ message: "Invalid product id." }); return; }
  const current = await productsCollection.findOne({ _id: id, sellerId: seller }); if (!current) { res.status(404).json({ message: "Product not found." }); return; }
  const parsed = parseProductInput(req.body); if ("error" in parsed) { res.status(400).json({ message: parsed.error }); return; } if (!(await activeCategory(parsed.value.categoryId)) || !parsed.value.fileKey.startsWith(`pixelmart/products/${seller.toHexString()}/`)) { res.status(400).json({ message: "Category must be active and the product file must be uploaded through the signed product upload." }); return; }
  const changedSensitive = current.name !== parsed.value.name || current.description !== parsed.value.description || current.price !== parsed.value.price || current.fileKey !== parsed.value.fileKey;
  const update: Partial<Product> = { ...parsed.value, updatedAt: new Date() }; if (changedSensitive) { update.status = "pending"; update.rejectionReason = null; }
  const updated = await productsCollection.findOneAndUpdate({ _id: id, sellerId: seller }, { $set: update }, { returnDocument: "after" }); res.json({ product: serialize(updated as Product & { _id: ObjectId }) });
}

export async function deleteOwnProduct(req: Request, res: Response) { const seller = userId(req), id = productId(req); if (!seller || !id) { res.status(400).json({ message: "Invalid product id." }); return; } const current = await productsCollection.findOne({ _id: id, sellerId: seller }); if (!current) { res.status(404).json({ message: "Product not found." }); return; } if (current.totalSales > 0) { await productsCollection.updateOne({ _id: id, sellerId: seller }, { $set: { status: "archived", updatedAt: new Date() } }); res.json({ archived: true }); return; } await productsCollection.deleteOne({ _id: id, sellerId: seller }); res.json({ deleted: true }); }

export async function listAdminProducts(_req: Request, res: Response) { const products = await productsCollection.find().sort({ createdAt: -1 }).toArray(); const sellerIds = [...new Set(products.map((product) => product.sellerId.toString()))].map((id) => new ObjectId(id)); const categoryIds = [...new Set(products.map((product) => product.categoryId.toString()))].map((id) => new ObjectId(id)); const [sellers, categories] = await Promise.all([products.length ? db.collection("users").find({ _id: { $in: sellerIds } }, { projection: { name: 1 } }).toArray() : [], categoriesCollection.find({ _id: { $in: categoryIds } }, { projection: { name: 1 } }).toArray()]); const sellerMap = new Map(sellers.map((seller) => [seller._id.toString(), String(seller.name || "")])); const categoryMap = new Map(categories.map((category) => [category._id.toString(), String(category.name || "")])); res.json({ products: products.map((product) => serialize(product as Product & { _id: ObjectId }, categoryMap.get(product.categoryId.toString()), sellerMap.get(product.sellerId.toString()))) }); }

export async function getAdminProduct(req: Request, res: Response) { const id = productId(req); if (!id) { res.status(400).json({ message: "Invalid product id." }); return; } const product = await productsCollection.findOne({ _id: id }); if (!product) { res.status(404).json({ message: "Product not found." }); return; } res.json({ product: serialize(product as Product & { _id: ObjectId }) }); }

async function review(req: Request, res: Response, status: "approved" | "rejected") { const id = productId(req); const reason = text(req.body?.rejectionReason); if (!id) { res.status(400).json({ message: "Invalid product id." }); return; } if (status === "rejected" && !reason) { res.status(400).json({ message: "Rejection reason is required." }); return; } const result = await productsCollection.updateOne({ _id: id, status: "pending" }, { $set: { status, rejectionReason: status === "rejected" ? reason : null, updatedAt: new Date() } }); if (!result.matchedCount) { const exists = await productsCollection.findOne({ _id: id }); res.status(exists ? 409 : 404).json({ message: exists ? "Only pending products can be reviewed." : "Product not found." }); return; } const updated = await productsCollection.findOne({ _id: id }); res.json({ product: serialize(updated as Product & { _id: ObjectId }) }); }
export function approveProduct(req: Request, res: Response) { return review(req, res, "approved"); }
export function rejectProduct(req: Request, res: Response) { return review(req, res, "rejected"); }
export async function archiveAdminProduct(req: Request, res: Response) { const id = productId(req); if (!id) { res.status(400).json({ message: "Invalid product id." }); return; } const result = await productsCollection.updateOne({ _id: id }, { $set: { status: "archived", updatedAt: new Date() } }); if (!result.matchedCount) { res.status(404).json({ message: "Product not found." }); return; } res.json({ archived: true }); }
export async function deleteAdminProduct(req: Request, res: Response) { const id = productId(req); if (!id) { res.status(400).json({ message: "Invalid product id." }); return; } const product = await productsCollection.findOne({ _id: id }); if (!product) { res.status(404).json({ message: "Product not found." }); return; } if (product.totalSales > 0) { res.status(409).json({ message: "Products with sales cannot be deleted." }); return; } await productsCollection.deleteOne({ _id: id }); res.json({ deleted: true }); }
