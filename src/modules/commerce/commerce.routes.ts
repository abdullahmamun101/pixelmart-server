import { Router } from "express";
import { verifyBuyer } from "../../middlewares/auth.middleware.js";
import { addCartItem, cancelPayment, createCheckout, downloadProduct, getCart, getOrder, removeCartItem, verifyPayment } from "./commerce.controller.js";

const router = Router();
router.get("/cart", verifyBuyer, getCart);
router.post("/cart", verifyBuyer, addCartItem);
router.delete("/cart/:productId", verifyBuyer, removeCartItem);
router.post("/checkout", verifyBuyer, createCheckout);
router.post("/payments/verify", verifyBuyer, verifyPayment);
router.post("/payments/cancel", verifyBuyer, cancelPayment);
router.get("/orders/:orderId", verifyBuyer, getOrder);
router.get("/orders/:orderId/download/:productId", verifyBuyer, downloadProduct);
export default router;
