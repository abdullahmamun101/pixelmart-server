import { db } from "../../config/db.js";

export const adminUsersCollection = db.collection("users");
export const adminProductsCollection = db.collection("products");
export const adminOrdersCollection = db.collection("orders");
export const adminPaymentsCollection = db.collection("payments");

export async function ensureAdminIndexes() {
  await Promise.all([
    adminUsersCollection.createIndex({ role: 1, status: 1, createdAt: -1 }),
    adminUsersCollection.createIndex({ email: 1 }),
    adminUsersCollection.createIndex({ name: 1 }),
    adminProductsCollection.createIndex({ categoryId: 1, status: 1 }),
    adminOrdersCollection.createIndex({ status: 1, createdAt: -1 }),
    adminOrdersCollection.createIndex({ buyerId: 1, createdAt: -1 }),
    adminOrdersCollection.createIndex({ "items.name": 1 }),
    adminPaymentsCollection.createIndex({ stripePaymentIntentId: 1, createdAt: -1 }),
    adminPaymentsCollection.createIndex({ validation: 1, createdAt: -1 }),
  ]);
}
