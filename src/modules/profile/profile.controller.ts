import { ObjectId } from "mongodb";
import type { Request, Response } from "express";
import { findProfile, updateProfile } from "./profile.repository.js";

function currentUserId(req: Request) {
  const id = req.authSession?.user.id;
  return typeof id === "string" && ObjectId.isValid(id) ? new ObjectId(id) : null;
}

function publicProfile(user: any) {
  return { id: user._id?.toString(), email: user.email, name: user.name, image: user.image || null, phone: user.phone || "", bio: user.bio || "", role: user.role, status: user.status };
}

export async function getProfile(req: Request, res: Response) {
  const id = currentUserId(req);
  if (!id) return res.status(400).json({ message: "Invalid user identity." });
  const user = await findProfile(id);
  if (!user) return res.status(404).json({ message: "Profile not found." });
  return res.json({ user: publicProfile(user) });
}

export async function patchProfile(req: Request, res: Response) {
  const id = currentUserId(req);
  if (!id) return res.status(400).json({ message: "Invalid user identity." });
  const body = req.body && typeof req.body === "object" ? req.body as Record<string, unknown> : {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const image = typeof body.image === "string" ? body.image.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const bio = typeof body.bio === "string" ? body.bio.trim() : "";
  if (!name || name.length > 100 || image.length > 500 || phone.length > 40 || bio.length > 1000 || (image && !/^https?:\/\//i.test(image))) {
    return res.status(400).json({ message: "Please provide valid profile details." });
  }
  const user = await updateProfile(id, { name, image: image || null, phone, bio });
  if (!user) return res.status(404).json({ message: "Profile not found." });
  return res.json({ user: publicProfile(user) });
}
