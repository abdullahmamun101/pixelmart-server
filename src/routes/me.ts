import { Router } from "express";
import { verifyToken } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/me", verifyToken, (req, res) => {
  res.status(200).json({
    user: req.authSession?.user,
    session: req.authSession?.session,
  });
});

export default router;

