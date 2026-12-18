
import { toNodeHandler } from "better-auth/node";
import { auth } from "./config/auth.js";
import { db } from "./config/db.js";
import { errorHandler, notFoundHandler } from "./middlewares/error.middleware.js";
import meRouter from "./routes/me.js";
import uploadRouter from "./modules/upload/upload.routes.js";
import categoryRouter from "./modules/category/category.routes.js";
import { ensureCategoryIndexes } from "./modules/category/category.repository.js";
import sellerApplicationRouter from "./modules/seller-application/seller-application.routes.js";
import productRouter from "./modules/product/product.routes.js";
import { ensureProductIndexes } from "./modules/product/product.repository.js";
import commerceRouter from "./modules/commerce/commerce.routes.js";
import { ensureCommerceIndexes } from "./modules/commerce/commerce.repository.js";
import { handleWebhook } from "./modules/commerce/commerce.controller.js";
import reviewRouter from "./modules/review/review.routes.js";
import { ensureReviewIndexes } from "./modules/review/review.repository.js";
import buyerRouter from "./modules/buyer/buyer.routes.js";
import { ensureBuyerIndexes } from "./modules/buyer/buyer.repository.js";
import sellerRouter from "./modules/seller/seller.routes.js";
import { ensureSellerIndexes } from "./modules/seller/seller.repository.js";
import adminRouter from "./modules/admin/admin.routes.js";
import { ensureAdminIndexes } from "./modules/admin/admin.repository.js";
import aiRouter from "./modules/ai/ai.routes.js";
import profileRouter from "./routes/profile.js";
import "dotenv/config";
import express from "express";
import cors from "cors";

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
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

app.get("/", (req, res) => {
  res.json({ message: "PixelMart server running" });
});

app.use(notFoundHandler);
app.use(errorHandler);

const port = Number(process.env.PORT) || 5000;
await db.command({ ping: 1 });  
await ensureCategoryIndexes();
await ensureProductIndexes();
await ensureCommerceIndexes();
await ensureReviewIndexes();
await ensureBuyerIndexes();
await ensureSellerIndexes();
await ensureAdminIndexes();
console.log("MongoDB connected");
app.listen(port, () => console.log("Server on", port));
