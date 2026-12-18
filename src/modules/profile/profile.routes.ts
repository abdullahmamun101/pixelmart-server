import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.middleware.js";
import { getProfile, patchProfile } from "./profile.controller.js";

const router = Router();
router.get("/profile", verifyToken, getProfile);
router.patch("/profile", verifyToken, patchProfile);

export default router;
