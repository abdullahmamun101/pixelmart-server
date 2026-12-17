import { db } from "../../config/db.js";

export const usersCollection: any = db.collection("users");
export const ordersCollection = db.collection("orders");
export const paymentsCollection = db.collection("payments");

export async function ensureCommerceIndexes() {
  await Promise.all([
    ordersCollection.createIndex({ buyerId: 1, createdAt: -1 }),
    ordersCollection.createIndex({ stripeSessionId: 1 }, { unique: true, sparse: true }),
    ordersCollection.createIndex({ status: 1, createdAt: -1 }),
    paymentsCollection.createIndex({ orderId: 1 }, { unique: true }),
    paymentsCollection.createIndex({ stripePaymentIntentId: 1 }, { sparse: true }),
  ]);
}
