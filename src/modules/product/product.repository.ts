import { db } from "../../config/db.js";

export type ProductStatus = "pending" | "approved" | "rejected" | "archived";
export type Product = {
  sellerId: import("mongodb").ObjectId;
  name: string;
  categoryId: import("mongodb").ObjectId;
  shortDescription: string;
  description: string;
  thumbnail: string;
  previewImages: string[];
  fileKey: string;
  price: number;
  discountPrice?: number;
  tags: string[];
  fileType: "zip" | "pdf";
  fileSize: number;
  status: ProductStatus;
  rejectionReason: string | null;
  totalSales: number;
  averageRating: number;
  reviewCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export const productsCollection = db.collection<Product>("products");
export { db };

export async function ensureProductIndexes() {
  await Promise.all([
    productsCollection.createIndex({ sellerId: 1, createdAt: -1 }),
    productsCollection.createIndex({ status: 1, createdAt: -1 }),
    productsCollection.createIndex({ categoryId: 1, status: 1 }),
    productsCollection.createIndex({ name: 1 }),
    productsCollection.createIndex({ tags: 1 }),
    productsCollection.createIndex({ totalSales: -1, createdAt: -1 }),
    productsCollection.createIndex({ averageRating: -1 }),
  ]);
}
