import { db } from "./db.js";
import { ensureCategoryIndexes } from "../modules/category/category.repository.js";
import { ensureProductIndexes } from "../modules/product/product.repository.js";
import { ensureCommerceIndexes } from "../modules/commerce/commerce.repository.js";
import { ensureReviewIndexes } from "../modules/review/review.repository.js";
import { ensureBuyerIndexes } from "../modules/buyer/buyer.repository.js";
import { ensureSellerIndexes } from "../modules/seller/seller.repository.js";
import { ensureAdminIndexes } from "../modules/admin/admin.repository.js";

let initialized: Promise<void> | undefined;

export function initializeDatabase() {
  initialized ||= (async () => {
    await db.command({ ping: 1 });
    await ensureCategoryIndexes();
    await ensureProductIndexes();
    await ensureCommerceIndexes();
    await ensureReviewIndexes();
    await ensureBuyerIndexes();
    await ensureSellerIndexes();
    await ensureAdminIndexes();
  })();
  return initialized;
}
