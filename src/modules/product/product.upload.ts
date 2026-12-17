import crypto from "node:crypto";
import type { Request, Response } from "express";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const allowedTypes = new Set(["application/zip", "application/pdf"]);

function getSignature(parameters: Record<string, string>, secret: string) {
  const payload = Object.entries(parameters).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join("&");
  return crypto.createHash("sha1").update(`${payload}${secret}`).digest("hex");
}

export function signProductFileUpload(req: Request, res: Response) {
  const fileType = typeof req.body?.fileType === "string" ? req.body.fileType : "";
  const fileSize = Number(req.body?.fileSize);
  if (!allowedTypes.has(fileType) || !Number.isInteger(fileSize) || fileSize <= 0 || fileSize > MAX_FILE_SIZE) {
    res.status(400).json({ message: "Product files must be ZIP or PDF and 10 MB or smaller." });
    return;
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    res.status(503).json({ message: "Private product file upload is not configured." });
    return;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `pixelmart/products/${req.authSession?.user.id}`;
  const type = "authenticated";
  const parameters = { folder, timestamp: String(timestamp), type };
  res.json({
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`,
    apiKey,
    timestamp,
    folder,
    type,
    signature: getSignature(parameters, apiSecret),
    maxFileSize: MAX_FILE_SIZE,
  });
}
