import { db } from "../../config/db.js";

export type SellerApplication = {
  storeName: string;
  storeDescription: string;
  phone: string;
  portfolioUrl?: string;
  status: "pending" | "approved" | "rejected";
  submittedAt: Date;
  reviewedAt: Date | null;
};

export const usersCollection = db.collection("users");
