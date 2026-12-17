import { Router } from "express";
import { verifyAdmin, verifySeller } from "../../middlewares/auth.middleware.js";
import { signProductFileUpload } from "./product.upload.js";
import { approveProduct, archiveAdminProduct, createProduct, deleteAdminProduct, deleteOwnProduct, getAdminProduct, getOwnProduct, listAdminProducts, listOwnProducts, rejectProduct, updateProduct } from "./product.controller.js";

const router = Router();
router.post("/upload/product-file/sign", verifySeller, signProductFileUpload);
router.post("/seller/products", verifySeller, createProduct);
router.get("/seller/products", verifySeller, listOwnProducts);
router.get("/seller/products/:id", verifySeller, getOwnProduct);
router.patch("/seller/products/:id", verifySeller, updateProduct);
router.delete("/seller/products/:id", verifySeller, deleteOwnProduct);
router.get("/admin/products", verifyAdmin, listAdminProducts);
router.get("/admin/products/:id", verifyAdmin, getAdminProduct);
router.patch("/admin/products/:id/approve", verifyAdmin, approveProduct);
router.patch("/admin/products/:id/reject", verifyAdmin, rejectProduct);
router.patch("/admin/products/:id/archive", verifyAdmin, archiveAdminProduct);
router.delete("/admin/products/:id", verifyAdmin, deleteAdminProduct);
export default router;
