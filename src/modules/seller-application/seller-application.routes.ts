import { Router } from "express";
import { verifyAdmin, verifyBuyer, verifyToken } from "../../middlewares/auth.middleware.js";
import { approveApplication, getApplication, getOwnApplication, listApplications, rejectApplication, submitApplication } from "./seller-application.controller.js";

const router = Router();
router.get("/seller-application", verifyToken, getOwnApplication);
router.post("/seller-application", verifyBuyer, submitApplication);
router.get("/admin/seller-applications", verifyAdmin, listApplications);
router.get("/admin/seller-applications/:id", verifyAdmin, getApplication);
router.patch("/admin/seller-applications/:id/approve", verifyAdmin, approveApplication);
router.patch("/admin/seller-applications/:id/reject", verifyAdmin, rejectApplication);

export default router;
