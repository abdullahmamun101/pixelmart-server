import { Router } from "express";
import { recommendProducts } from "./ai.controller.js";
const router = Router();
router.post("/ai/recommend", recommendProducts);
export default router;
