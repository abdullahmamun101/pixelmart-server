import "dotenv/config";
import crypto from "node:crypto";
import { ObjectId } from "mongodb";
import { client, db } from "../config/db.js";
import { ensureProductIndexes, productsCollection, type Product } from "../modules/product/product.repository.js";

const SELLER_EMAIL = "jack@gmail.com";
const MAX_FILE_SIZE = 10 * 1024 * 1024;

type SeedDefinition = {
  name: string;
  category: string;
  shortDescription: string;
  description: string;
  tags: string[];
  price: number;
  discountPrice?: number;
  fileType: "zip" | "pdf";
  createdAt: string;
  image: string;
  preview: string;
};

const image = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&h=800&q=82`;

const products: SeedDefinition[] = [
  { name: "Aurora SaaS Landing Kit", category: "Website Templates", shortDescription: "A polished landing page system for modern SaaS products.", description: "Aurora includes responsive landing page sections, pricing layouts, feature grids, testimonials, and a carefully documented customization guide for fast product launches.", tags: ["saas", "landing-page", "startup"], price: 49, discountPrice: 39, fileType: "zip", createdAt: "2026-01-08", image: image("photo-1558655146-d09347e92766"), preview: image("photo-1559028012-481c04fa702d") },
  { name: "Minimal Commerce Theme", category: "Website Templates", shortDescription: "A clean storefront template for focused digital shops.", description: "A minimal commerce experience with product grids, editorial content blocks, a cart-ready layout, and responsive mobile-first screens.", tags: ["commerce", "minimal", "storefront"], price: 59, fileType: "zip", createdAt: "2026-01-15", image: image("photo-1556742049-0cfed4f6a45d"), preview: image("photo-1556740749-887f6717d7e4") },
  { name: "Orbit Mobile UI Kit", category: "UI Kits", shortDescription: "A flexible mobile interface kit for productivity apps.", description: "Orbit contains reusable mobile screens, navigation patterns, empty states, onboarding flows, and a compact design system for shipping consistent app experiences.", tags: ["mobile", "figma", "productivity"], price: 36, discountPrice: 28, fileType: "zip", createdAt: "2026-01-22", image: image("photo-1512941937669-90a1b58e7e9c"), preview: image("photo-1551650975-87deedd944c3") },
  { name: "Fintech Dashboard UI", category: "UI Kits", shortDescription: "Data-rich dashboard screens for finance products.", description: "A practical fintech UI kit with account summaries, transaction tables, charts, cards, alerts, and responsive dashboard states.", tags: ["fintech", "dashboard", "analytics"], price: 44, fileType: "zip", createdAt: "2026-02-02", image: image("photo-1551288049-bebda4e38f71"), preview: image("photo-1556761175-b413da4baf72") },
  { name: "TypeScript Starter Workspace", category: "Source Code", shortDescription: "A structured TypeScript foundation for web projects.", description: "A maintainable starter workspace with typed configuration, shared utilities, environment handling, and a clear folder structure for teams.", tags: ["typescript", "starter", "developer"], price: 32, discountPrice: 24, fileType: "zip", createdAt: "2026-02-09", image: image("photo-1515879218367-8466d910aaa4"), preview: image("photo-1461749280684-dccba630e2f6") },
  { name: "REST API Architecture Guide", category: "Source Code", shortDescription: "A practical PDF guide to designing dependable APIs.", description: "A concise architecture guide covering resource design, validation, authentication boundaries, error handling, pagination, and maintainable service layers.", tags: ["api", "backend", "architecture"], price: 18, fileType: "pdf", createdAt: "2026-02-16", image: image("photo-1558494949-ef010cbdcc31"), preview: image("photo-1518770660439-4636190af475") },
  { name: "Paper Texture Collection", category: "Graphics", shortDescription: "High-resolution paper textures for editorial work.", description: "A versatile collection of warm, neutral paper textures scanned for posters, packaging, social graphics, and presentation backgrounds.", tags: ["texture", "paper", "editorial"], price: 14, fileType: "zip", createdAt: "2026-02-23", image: image("photo-1541701494587-cb58502866ab"), preview: image("photo-1513364776144-60967b0f800f") },
  { name: "Brand Gradient Pack", category: "Graphics", shortDescription: "Bold gradient backgrounds for digital brand systems.", description: "A curated pack of vibrant gradient compositions sized for social posts, hero sections, pitch decks, and campaign artwork.", tags: ["gradient", "branding", "background"], price: 16, discountPrice: 12, fileType: "zip", createdAt: "2026-03-01", image: image("photo-1557682250-33bd709cbe85"), preview: image("photo-1557682250-33bd709cbe85") },
  { name: "Hand-drawn Editorial Shapes", category: "Illustrations", shortDescription: "Playful illustrated shapes for expressive layouts.", description: "A friendly collection of hand-drawn accents, abstract shapes, and editorial illustrations for adding character to digital products and campaigns.", tags: ["illustration", "hand-drawn", "editorial"], price: 22, fileType: "zip", createdAt: "2026-03-08", image: image("photo-1547891654-e66ed7ebb968"), preview: image("photo-1561214115-f2f134cc4912") },
  { name: "Botanical Line Illustrations", category: "Illustrations", shortDescription: "Elegant botanical line art for print and web.", description: "A refined botanical illustration set with leaves, stems, flowers, and compositions that work across packaging, invitations, and brand collateral.", tags: ["botanical", "line-art", "nature"], price: 19, fileType: "zip", createdAt: "2026-03-15", image: image("photo-1497250681960-ef046c08a56e"), preview: image("photo-1441974231531-c6227db76b6e") },
  { name: "Design Systems Field Notes", category: "E-books", shortDescription: "A concise handbook for building scalable design systems.", description: "Field Notes distills practical lessons on tokens, components, contribution models, documentation, and the habits that keep design systems useful.", tags: ["design-system", "ebook", "workflow"], price: 15, discountPrice: 10, fileType: "pdf", createdAt: "2026-03-22", image: image("photo-1512820790803-83ca734da794"), preview: image("photo-1495446815901-a7297e633e8d") },
  { name: "Freelance Pricing Playbook", category: "E-books", shortDescription: "A practical guide to pricing creative freelance work.", description: "A focused playbook for packaging services, estimating projects, communicating value, handling revisions, and creating pricing structures that are easy to explain.", tags: ["freelance", "pricing", "business"], price: 12, fileType: "pdf", createdAt: "2026-03-29", image: image("photo-1457369804613-52c61a468e7d"), preview: image("photo-1521587760476-6c12a4b040da") },
  { name: "Product Launch Deck", category: "Presentation Templates", shortDescription: "A confident presentation system for product launches.", description: "A presentation template with story-driven layouts for problem framing, product demos, market context, roadmap slides, and launch milestones.", tags: ["presentation", "pitch-deck", "launch"], price: 29, discountPrice: 21, fileType: "zip", createdAt: "2026-04-05", image: image("photo-1556761175-b413da4baf72"), preview: image("photo-1497366754035-f200968a6e72") },
  { name: "Creative Portfolio Slides", category: "Presentation Templates", shortDescription: "A visual portfolio deck for showcasing creative work.", description: "A flexible portfolio presentation with project case studies, image-led layouts, service pages, testimonials, and a polished closing section.", tags: ["portfolio", "slides", "creative"], price: 24, fileType: "zip", createdAt: "2026-04-12", image: image("photo-1558655146-9f40138edfeb"), preview: image("photo-1497366811353-6870744d04b2") },
];

function signature(parameters: Record<string, string>, secret: string) {
  const payload = Object.entries(parameters).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join("&");
  return crypto.createHash("sha1").update(`${payload}${secret}`).digest("hex");
}

function crc32(buffer: Buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZip(name: string, contents: string) {
  const filename = Buffer.from(name); const data = Buffer.from(contents); const crc = crc32(data);
  const local = Buffer.alloc(30 + filename.length); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0, 6); local.writeUInt16LE(0, 8); local.writeUInt16LE(0, 10); local.writeUInt16LE(0, 12); local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(filename.length, 26); local.writeUInt16LE(0, 28); filename.copy(local, 30);
  const central = Buffer.alloc(46 + filename.length); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0, 8); central.writeUInt16LE(0, 10); central.writeUInt16LE(0, 12); central.writeUInt16LE(0, 14); central.writeUInt32LE(crc, 16); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(filename.length, 28); central.writeUInt16LE(0, 30); central.writeUInt16LE(0, 32); central.writeUInt16LE(0, 34); central.writeUInt16LE(0, 36); central.writeUInt32LE(0, 38); central.writeUInt32LE(0, 42); filename.copy(central, 46);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(central.length, 12); end.writeUInt32LE(local.length + data.length, 16); return Buffer.concat([local, data, central, end]);
}

function createPdf(title: string) {
  const objects = [`<< /Type /Catalog /Pages 2 0 R >>`, `<< /Type /Pages /Kids [3 0 R] /Count 1 >>`, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>`, `<< /Length ${title.length + 44} >>\nstream\nBT /F1 22 Tf 72 700 Td (${title.replace(/[()]/g, "")}) Tj ET\nendstream`, `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`]; let output = "%PDF-1.4\n"; const offsets = [0]; for (let index = 0; index < objects.length; index++) { offsets.push(Buffer.byteLength(output)); output += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`; } const xref = Buffer.byteLength(output); output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`; for (let index = 1; index < offsets.length; index++) output += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`; output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`; return Buffer.from(output);
}

async function uploadCloudinary(buffer: Buffer, fileType: "zip" | "pdf", sellerId: ObjectId, filename: string) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME; const apiKey = process.env.CLOUDINARY_API_KEY; const secret = process.env.CLOUDINARY_API_SECRET; if (!cloudName || !apiKey || !secret) throw new Error("Cloudinary configuration is missing.");
  const timestamp = Math.floor(Date.now() / 1000); const folder = `pixelmart/products/${sellerId.toHexString()}`; const type = "authenticated"; const signed = { folder, timestamp: String(timestamp), type }; const form = new FormData(); const blobData = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer; form.append("file", new Blob([blobData], { type: fileType === "pdf" ? "application/pdf" : "application/zip" }), filename); form.append("api_key", apiKey); form.append("timestamp", String(timestamp)); form.append("folder", folder); form.append("type", type); form.append("signature", signature(signed, secret)); const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`, { method: "POST", body: form }); const result = await response.json() as { public_id?: string; error?: { message?: string } }; if (!response.ok || !result.public_id) throw new Error(result.error?.message || `Cloudinary ${fileType} upload failed.`); return result.public_id;
}

const imageCache = new Map<string, string>();
async function uploadCloudinaryImage(url: string) {
  const cached = imageCache.get(url);
  if (cached) return cached;
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !secret) throw new Error("Cloudinary configuration is missing.");
  const source = await fetch(url);
  if (!source.ok) throw new Error(`Image download failed (${source.status}): ${url}`);
  const imageBuffer = Buffer.from(await source.arrayBuffer());
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "pixelmart/seed-images";
  const type = "upload";
  const signed = { folder, timestamp: String(timestamp), type };
  const form = new FormData();
  const blobData = imageBuffer.buffer.slice(imageBuffer.byteOffset, imageBuffer.byteOffset + imageBuffer.byteLength) as ArrayBuffer;
  form.append("file", new Blob([blobData], { type: source.headers.get("content-type") || "image/jpeg" }), `seed-${Date.now()}.jpg`);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("type", type);
  form.append("signature", signature(signed, secret));
  const uploaded = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: "POST", body: form });
  const result = await uploaded.json() as { secure_url?: string; error?: { message?: string } };
  if (!uploaded.ok || !result.secure_url) throw new Error(result.error?.message || "Cloudinary public image upload failed.");
  const verification = await fetch(result.secure_url);
  if (!verification.ok) throw new Error(`Cloudinary image verification failed (${verification.status}).`);
  imageCache.set(url, result.secure_url);
  return result.secure_url;
}

try {
  const seller = await db.collection("users").findOne({ email: SELLER_EMAIL });
  if (!seller) throw new Error(`Cannot seed products: seller ${SELLER_EMAIL} was not found.`);
  if (seller.role !== "seller" || seller.sellerApplication?.status !== "approved") throw new Error(`Cannot seed products: ${SELLER_EMAIL} is not an approved seller.`);
  const activeCategories = await db.collection("categories").find({ isActive: true }).sort({ name: 1 }).toArray();
  if (!activeCategories.length) throw new Error("Cannot seed products: no active categories were found. Run seed:categories first.");
  await ensureProductIndexes();
  const categoryMap = new Map(activeCategories.map((category) => [String(category.name).toLowerCase(), category]));
  let added = 0; let skipped = 0;
  for (const [index, definition] of products.entries()) {
    const existing = await productsCollection.findOne({ sellerId: seller._id, name: definition.name });
    if (existing) { skipped++; continue; }
    const category = categoryMap.get(definition.category.toLowerCase()) || activeCategories[index % activeCategories.length];
    const fileBuffer = definition.fileType === "pdf" ? createPdf(definition.name) : createZip("README.txt", `${definition.name}\nPixelMart seller product seed asset.`);
    if (!fileBuffer.length || fileBuffer.length > MAX_FILE_SIZE) throw new Error(`Generated ${definition.fileType} for ${definition.name} is invalid or too large.`);
    const thumbnail = await uploadCloudinaryImage(definition.image);
    const preview = await uploadCloudinaryImage(definition.preview);
    const fileKey = await uploadCloudinary(fileBuffer, definition.fileType, seller._id, `${definition.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${definition.fileType}`);
    const createdAt = new Date(`${definition.createdAt}T12:00:00.000Z`); const product: Product = { sellerId: seller._id, name: definition.name, categoryId: category._id, shortDescription: definition.shortDescription, description: definition.description, thumbnail, previewImages: [preview], fileKey, price: definition.price, ...(definition.discountPrice === undefined ? {} : { discountPrice: definition.discountPrice }), tags: definition.tags, fileType: definition.fileType, fileSize: fileBuffer.length, status: "approved", rejectionReason: null, totalSales: 0, averageRating: 0, reviewCount: 0, createdAt, updatedAt: createdAt };
    await productsCollection.insertOne(product); added++; console.log(`Seeded ${index + 1}/14: ${definition.name}`);
  }
  console.log(`Product seed complete. Added ${added}; skipped ${skipped} existing products.`);
} finally { await client.close(); }
