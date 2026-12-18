import { Router } from "express";
import { ObjectId } from "mongodb";
import { db } from "../config/db.js";
import { verifyToken } from "../middlewares/auth.middleware.js";

const router = Router();

function userId(req: Express.Request) { return typeof req.authSession?.user.id === "string" && ObjectId.isValid(req.authSession.user.id) ? new ObjectId(req.authSession.user.id) : null; }

function profileUser(user: any) { return { id: user._id?.toString(), email: user.email, name: user.name, image: user.image || null, phone: user.phone || "", bio: user.bio || "", role: user.role, status: user.status }; }

router.get("/profile", verifyToken, async (req, res) => {
  const id = userId(req); if (!id) { res.status(400).json({ message: "Invalid user identity." }); return; }
  const user = await db.collection("users").findOne({ _id: id }, { projection: { email: 1, name: 1, image: 1, phone: 1, bio: 1, role: 1, status: 1 } });
  if (!user) { res.status(404).json({ message: "Profile not found." }); return; }
  res.json({ user: profileUser(user) });
});

router.patch("/profile", verifyToken, async (req, res) => {
  const id = userId(req); if (!id) { res.status(400).json({ message: "Invalid user identity." }); return; }
  const body = req.body && typeof req.body === "object" ? req.body as Record<string, unknown> : {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const image = typeof body.image === "string" ? body.image.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const bio = typeof body.bio === "string" ? body.bio.trim() : "";
  if (!name || name.length > 100 || image.length > 500 || phone.length > 40 || bio.length > 1000 || (image && !/^https?:\/\//i.test(image))) { res.status(400).json({ message: "Please provide valid profile details." }); return; }
  const updated = await db.collection("users").findOneAndUpdate({ _id: id }, { $set: { name, image: image || null, phone, bio, updatedAt: new Date() } }, { returnDocument: "after", projection: { email: 1, name: 1, image: 1, phone: 1, bio: 1, role: 1, status: 1 } });
  if (!updated) { res.status(404).json({ message: "Profile not found." }); return; }
  res.json({ user: profileUser(updated) });
});

export default router;
