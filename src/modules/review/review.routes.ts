import { Router } from "express";
import { verifyAdmin, verifyBuyer, verifySeller } from "../../middlewares/auth.middleware.js";
import { createReview, deleteOwnReview, getBuyerEligibility, listAdminReviews, listBuyerReviews, listPublicReviews, listReviewableProducts, listSellerReviews, removeReview, updateOwnReview } from "./review.controller.js";

const router = Router();
router.get("/products/:productId/reviews", listPublicReviews);
router.get("/buyer/reviews", verifyBuyer, listBuyerReviews);
router.get("/buyer/review-eligibility/:productId", verifyBuyer, getBuyerEligibility);
router.get("/buyer/reviewable-products", verifyBuyer, listReviewableProducts);
router.post("/products/:productId/reviews", verifyBuyer, createReview);
router.patch("/buyer/reviews/:id", verifyBuyer, updateOwnReview);
router.delete("/buyer/reviews/:id", verifyBuyer, deleteOwnReview);
router.get("/seller/reviews", verifySeller, listSellerReviews);
router.get("/admin/reviews", verifyAdmin, listAdminReviews);
router.patch("/admin/reviews/:id/remove", verifyAdmin, removeReview);
export default router;
