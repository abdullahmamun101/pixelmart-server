import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { db } from "../../config/db.js";
import { enrich } from "./product.public.controller.js";
import { productsCollection, type Product } from "./product.repository.js";

async function publicReviews() {
  const reviews = await db.collection("reviews").find({}).sort({ createdAt: -1 }).limit(4).toArray();
  const productIds = reviews.map((review) => review.productId).filter((id): id is ObjectId => id instanceof ObjectId);
  const userIds = reviews.map((review) => review.userId).filter((id): id is ObjectId => id instanceof ObjectId);
  const [products, users] = await Promise.all([
    productIds.length ? productsCollection.find({ _id: { $in: productIds }, status: "approved" }, { projection: { name: 1 } }).toArray() : [],
    userIds.length ? db.collection("users").find({ _id: { $in: userIds } }, { projection: { name: 1 } }).toArray() : [],
  ]);
  const productMap = new Map(products.map((product) => [product._id.toString(), product.name]));
  const userMap = new Map(users.map((user) => [user._id.toString(), user.name]));
  return reviews.map((review) => ({ id: String(review._id), name: review.userId instanceof ObjectId ? userMap.get(review.userId.toString()) || "PixelMart customer" : String(review.name || "PixelMart customer"), rating: Number(review.rating) || 0, comment: String(review.comment || ""), product: review.productId instanceof ObjectId && productMap.has(review.productId.toString()) ? { id: review.productId.toString(), name: productMap.get(review.productId.toString()) } : null })).filter((review) => review.product);
}

export async function getHomeData(_req: Request, res: Response) {
  const approved: { status: "approved" } = { status: "approved" };
  const [featured, trending, recent, creators, reviews] = await Promise.all([
    productsCollection.find(approved).sort({ averageRating: -1, reviewCount: -1, totalSales: -1, createdAt: -1 }).limit(6).toArray(),
    productsCollection.find(approved).sort({ totalSales: -1, createdAt: -1 }).limit(6).toArray(),
    productsCollection.find(approved).sort({ createdAt: -1 }).limit(6).toArray(),
    db.collection("products").aggregate([{ $match: approved }, { $group: { _id: "$sellerId", publishedProductCount: { $sum: 1 } } }, { $sort: { publishedProductCount: -1 } }, { $limit: 6 }, { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "seller" } }, { $unwind: "$seller" }, { $project: { _id: 0, id: { $toString: "$seller._id" }, name: "$seller.name", image: "$seller.image", publishedProductCount: 1 } }]).toArray(),
    publicReviews(),
  ]);
  const [featuredProducts, trendingProducts, recentlyAdded] = await Promise.all([enrich(featured as Array<Product & { _id: ObjectId }>), enrich(trending as Array<Product & { _id: ObjectId }>), enrich(recent as Array<Product & { _id: ObjectId }>)]);
  res.json({ featuredProducts, trendingProducts, recentlyAdded, featuredCreators: creators, reviews });
}
