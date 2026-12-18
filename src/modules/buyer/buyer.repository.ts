import { db } from "../../config/db.js";

export const buyerOrdersCollection = db.collection("orders");
export const buyerReviewsCollection = db.collection("reviews");

export async function ensureBuyerIndexes() {
  await Promise.all([
    buyerOrdersCollection.createIndex({ buyerId: 1, status: 1, createdAt: -1 }),
    buyerOrdersCollection.createIndex({ buyerId: 1, _id: -1 }),
    buyerReviewsCollection.createIndex({ buyerId: 1, createdAt: -1 }),
  ]);
}
