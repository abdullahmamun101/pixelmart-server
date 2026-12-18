import { db } from "../../config/db.js";

export const sellerOrdersCollection = db.collection("orders");
export const sellerProductsCollection = db.collection("products");

export async function ensureSellerIndexes() {
  await Promise.all([
    sellerOrdersCollection.createIndex({ status: 1, "items.sellerId": 1, createdAt: -1 }),
    sellerOrdersCollection.createIndex({ "items.sellerId": 1, status: 1 }),
    sellerProductsCollection.createIndex({ sellerId: 1, status: 1, createdAt: -1 }),
  ]);
}
