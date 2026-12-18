import { Router } from "express";
import { verifySeller } from "../../middlewares/auth.middleware.js";
import { getSellerEarnings, getSellerOverview, getSellerProfile, listSellerSales, updateSellerProfile } from "./seller.controller.js";

const router = Router();
router.get("/seller/overview", verifySeller, getSellerOverview);
router.get("/seller/sales", verifySeller, listSellerSales);
router.get("/seller/earnings", verifySeller, getSellerEarnings);
router.get("/seller/profile", verifySeller, getSellerProfile);
router.patch("/seller/profile", verifySeller, updateSellerProfile);
export default router;
