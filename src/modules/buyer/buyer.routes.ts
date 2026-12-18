import { Router } from "express";
import { verifyBuyer } from "../../middlewares/auth.middleware.js";
import { getBuyerOrder, getBuyerOverview, getBuyerProfile, listBuyerOrders, updateBuyerProfile } from "./buyer.controller.js";

const router = Router();
router.get("/buyer/overview", verifyBuyer, getBuyerOverview);
router.get("/buyer/profile", verifyBuyer, getBuyerProfile);
router.get("/buyer/orders", verifyBuyer, listBuyerOrders);
router.get("/buyer/orders/:id", verifyBuyer, getBuyerOrder);
router.patch("/buyer/profile", verifyBuyer, updateBuyerProfile);
export default router;
