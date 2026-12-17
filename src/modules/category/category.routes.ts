import { Router } from "express";
import { verifyAdmin } from "../../middlewares/auth.middleware.js";
import { createCategory, listActiveCategories, listAdminCategories, updateCategory, updateCategoryStatus } from "./category.controller.js";

const router = Router();

router.get("/categories", listActiveCategories);
router.get("/admin/categories", verifyAdmin, listAdminCategories);
router.post("/admin/categories", verifyAdmin, createCategory);
router.patch("/admin/categories/:id", verifyAdmin, updateCategory);
router.patch("/admin/categories/:id/status", verifyAdmin, updateCategoryStatus);

export default router;
