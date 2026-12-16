import { Router, type Request, type Response } from "express";

const router = Router();
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function hasValidSignature(buffer: Buffer, contentType: string) {
  if (contentType === "image/jpeg") {
    return buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  }

  if (contentType === "image/png") {
    return buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
  }

  return (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

router.post("/image", async (req: Request, res: Response) => {
  const apiKey = process.env.IMGBB_API_KEY;

  if (!apiKey) {
    return res.status(503).json({
      message: "Image upload is not configured on the server.",
    });
  }

  const image = typeof req.body?.image === "string" ? req.body.image : "";
  const contentType =
    typeof req.body?.contentType === "string" ? req.body.contentType : "";
  const match = image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);

  if (!match || !allowedMimeTypes.has(contentType) || match[1] !== contentType) {
    return res.status(400).json({
      message: "Please upload a valid JPG, PNG, or WEBP image.",
    });
  }

  const imageBuffer = Buffer.from(match[2], "base64");

  if (imageBuffer.length > MAX_FILE_SIZE) {
    return res.status(413).json({
      message: "Image size must be 5 MB or less.",
    });
  }

  if (!hasValidSignature(imageBuffer, contentType)) {
    return res.status(400).json({
      message: "The uploaded file does not match a supported image format.",
    });
  }

  try {
    const formData = new FormData();
    formData.append("image", match[2]);

    const uploadResponse = await fetch(
      `https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`,
      { method: "POST", body: formData },
    );
    const uploadResult = (await uploadResponse.json()) as {
      success?: boolean;
      data?: { url?: string };
      error?: { message?: string };
    };

    if (!uploadResponse.ok || !uploadResult.success || !uploadResult.data?.url) {
      return res.status(502).json({
        message: uploadResult.error?.message || "Image hosting service failed to upload the image.",
      });
    }

    return res.status(200).json({ url: uploadResult.data.url });
  } catch {
    return res.status(502).json({
      message: "Unable to upload the image right now. Please try again.",
    });
  }
});

export default router;
