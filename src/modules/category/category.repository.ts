import { db } from "../../config/db.js";
import type { ObjectId } from "mongodb";

export type Category = {
  _id?: ObjectId;
  name: string;
  slug: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export const categoriesCollection = db.collection<Category>("categories");

export function ensureCategoryIndexes() {
  return categoriesCollection.createIndex({ slug: 1 }, { unique: true });
}
