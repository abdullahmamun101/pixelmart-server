import { toNodeHandler } from "better-auth/node";
import express from "express";
import cors from "cors";
import { auth } from "./config/auth.js";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middlewares/error.middleware.js";
import meRouter from "./modules/me/me.routes.js";
import profileRouter from "./modules/profile/profile.routes.js";
import uploadRouter from "./modules/upload/upload.routes.js";
import categoryRouter from "./modules/category/category.routes.js";
import sellerApplicationRouter from "./modules/seller-application/seller-application.routes.js";
import productRouter from "./modules/product/product.routes.js";
import commerceRouter from "./modules/commerce/commerce.routes.js";
import { handleWebhook } from "./modules/commerce/commerce.controller.js";
import reviewRouter from "./modules/review/review.routes.js";
import buyerRouter from "./modules/buyer/buyer.routes.js";
import sellerRouter from "./modules/seller/seller.routes.js";
import adminRouter from "./modules/admin/admin.routes.js";
import aiRouter from "./modules/ai/ai.routes.js";
import { initializeDatabase } from "./config/startup.js";

const app = express();
let ready: Promise<void> | undefined;

function ensureReady() {
  ready ||= initializeDatabase();
  return ready;
}

app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(async (_req, _res, next) => {
  try { await ensureReady(); next(); } catch (error) { next(error); }
});
app.all("/api/auth/*splat", toNodeHandler(auth));
app.post("/api/payments/webhook", express.raw({ type: "application/json" }), handleWebhook);
app.use(express.json({ limit: "8mb" }));
app.use("/api", meRouter);
app.use("/api/upload", uploadRouter);
app.use("/api", categoryRouter);
app.use("/api", sellerApplicationRouter);
app.use("/api", productRouter);
app.use("/api", commerceRouter);
app.use("/api", reviewRouter);
app.use("/api", buyerRouter);
app.use("/api", sellerRouter);
app.use("/api", adminRouter);
app.use("/api", aiRouter);
app.use("/api", profileRouter);

app.get("/", (_req, res) => res.json({ message: "PixelMart server running" }));
app.use(notFoundHandler);
app.use(errorHandler);

export { app, ensureReady };
