import { db } from "../../config/db.js";

export type ReviewStatus = "active" | "removed";
export type Review = {
  productId: import("mongodb").ObjectId;
  buyerId: import("mongodb").ObjectId;
  sellerId: import("mongodb").ObjectId;
  orderId: import("mongodb").ObjectId;
  rating: number;
  comment: string;
  status: ReviewStatus;
  moderationReason: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export const reviewsCollection = db.collection<Review>("reviews");

export async function ensureReviewIndexes() {
  await Promise.all([
    reviewsCollection.createIndex({ productId: 1, buyerId: 1 }, { unique: true }),
    reviewsCollection.createIndex({ productId: 1, status: 1, createdAt: -1 }),
    reviewsCollection.createIndex({ sellerId: 1, rating: 1, createdAt: -1 }),
    reviewsCollection.createIndex({ buyerId: 1, createdAt: -1 }),
  ]);
}
