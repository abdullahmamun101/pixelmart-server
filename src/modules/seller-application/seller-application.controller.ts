import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { usersCollection, type SellerApplication } from "./seller-application.repository.js";

const MAX_STORE_NAME = 100;
const MAX_DESCRIPTION = 1000;

function getUserId(request: Request) {
  const id = request.authSession?.user.id;
  return typeof id === "string" && ObjectId.isValid(id) ? new ObjectId(id) : null;
}

function normalizeText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function validateApplication(body: unknown) {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const storeName = normalizeText(input.storeName);
  const storeDescription = normalizeText(input.storeDescription);
  const phone = normalizeText(input.phone);
  const portfolioUrl = normalizeText(input.portfolioUrl);

  if (!storeName || storeName.length > MAX_STORE_NAME || !storeDescription || storeDescription.length > MAX_DESCRIPTION || !phone || phone.length > 30) {
    return { error: "Store name, description, and phone are required and must be within the allowed lengths." };
  }

  if (portfolioUrl) {
    try {
      const url = new URL(portfolioUrl);
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
    } catch {
      return { error: "Portfolio URL must be a valid http:// or https:// URL." };
    }
  }

  return { value: { storeName, storeDescription, phone, ...(portfolioUrl ? { portfolioUrl } : {}) } };
}

function serializeUser(user: Record<string, unknown>) {
  return { id: String(user._id), name: user.name, email: user.email, sellerApplication: user.sellerApplication };
}

export async function getOwnApplication(req: Request, res: Response) {
  const userId = getUserId(req);
  if (!userId) {
    res.status(400).json({ message: "Invalid user identity." });
    return;
  }

  const user = await usersCollection.findOne({ _id: userId }, { projection: { name: 1, email: 1, sellerApplication: 1 } });
  if (!user) {
    res.status(404).json({ message: "User not found." });
    return;
  }
  res.json({ application: user.sellerApplication || null });
}

export async function submitApplication(req: Request, res: Response) {
  const userId = getUserId(req);
  const validated = validateApplication(req.body);
  if (!userId || "error" in validated) {
    res.status(400).json({ message: !userId ? "Invalid user identity." : validated.error });
    return;
  }

  const current = await usersCollection.findOne({ _id: userId }, { projection: { sellerApplication: 1 } });
  if (!current) {
    res.status(404).json({ message: "User not found." });
    return;
  }
  if (current.sellerApplication?.status === "pending" || current.sellerApplication?.status === "approved") {
    res.status(409).json({ message: "You cannot submit another application while this application is pending or approved." });
    return;
  }

  const application: SellerApplication = { ...validated.value, status: "pending", submittedAt: new Date(), reviewedAt: null };
  await usersCollection.updateOne({ _id: userId }, { $set: { sellerApplication: application } });
  res.status(201).json({ application });
}

export async function listApplications(_req: Request, res: Response) {
  const users = await usersCollection.find({ sellerApplication: { $exists: true } }, { projection: { name: 1, email: 1, sellerApplication: 1 } }).sort({ "sellerApplication.submittedAt": -1 }).toArray();
  res.json({ applications: users.map((user) => serializeUser(user)) });
}

export async function getApplication(req: Request, res: Response) {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(400).json({ message: "Invalid user id." });
    return;
  }
  const user = await usersCollection.findOne({ _id: new ObjectId(id) }, { projection: { name: 1, email: 1, sellerApplication: 1 } });
  if (!user?.sellerApplication) {
    res.status(404).json({ message: "Seller application not found." });
    return;
  }
  res.json({ application: serializeUser(user) });
}

async function reviewApplication(req: Request, res: Response, status: "approved" | "rejected") {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(400).json({ message: "Invalid user id." });
    return;
  }

  const update = status === "approved" ? { "sellerApplication.status": status, "sellerApplication.reviewedAt": new Date(), role: "seller" } : { "sellerApplication.status": status, "sellerApplication.reviewedAt": new Date() };
  const result = await usersCollection.updateOne({ _id: new ObjectId(id), "sellerApplication.status": "pending" }, { $set: update });
  if (result.matchedCount === 0) {
    const exists = await usersCollection.findOne({ _id: new ObjectId(id) }, { projection: { sellerApplication: 1 } });
    res.status(exists?.sellerApplication ? 409 : 404).json({ message: exists?.sellerApplication ? "Only pending applications can be reviewed." : "Seller application not found." });
    return;
  }
  const updated = await usersCollection.findOne({ _id: new ObjectId(id) }, { projection: { name: 1, email: 1, sellerApplication: 1 } });
  res.json({ application: serializeUser(updated!) });
}

export function approveApplication(req: Request, res: Response) {
  return reviewApplication(req, res, "approved");
}

export function rejectApplication(req: Request, res: Response) {
  return reviewApplication(req, res, "rejected");
}
