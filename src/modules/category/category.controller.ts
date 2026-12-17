import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { categoriesCollection } from "./category.repository.js";
import { createSlug, normalizeCategoryName } from "./category.utils.js";

const MAX_NAME_LENGTH = 100;

function isValidName(name: string) {
  return name.length > 0 && name.length <= MAX_NAME_LENGTH && createSlug(name).length > 0;
}

function isDuplicateError(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

function serializeCategory(category: { _id?: ObjectId; name: string; slug: string; isActive: boolean; createdAt: Date; updatedAt: Date }) {
  return { ...category, _id: String(category._id) };
}

export async function listActiveCategories(_req: Request, res: Response) {
  const categories = await categoriesCollection.find({ isActive: true }).sort({ name: 1 }).toArray();
  res.json({ categories: categories.map((category) => serializeCategory(category)) });
}

export async function listAdminCategories(_req: Request, res: Response) {
  const categories = await categoriesCollection.find().sort({ name: 1 }).toArray();
  res.json({ categories: categories.map((category) => serializeCategory(category)) });
}

export async function createCategory(req: Request, res: Response) {
  const name = normalizeCategoryName(req.body?.name);
  if (!isValidName(name)) {
    res.status(400).json({ message: "Category name is required and must be 100 characters or fewer." });
    return;
  }

  const slug = createSlug(name);
  const now = new Date();
  try {
    const existing = await categoriesCollection.findOne({ slug });
    if (existing) {
      res.status(409).json({ message: "A category with this name already exists." });
      return;
    }

    const category = { name, slug, isActive: true, createdAt: now, updatedAt: now };
    const result = await categoriesCollection.insertOne(category);
    res.status(201).json({ category: serializeCategory({ ...category, _id: result.insertedId }) });
  } catch (error) {
    if (isDuplicateError(error)) {
      res.status(409).json({ message: "A category with this name already exists." });
      return;
    }
    throw error;
  }
}

export async function updateCategory(req: Request, res: Response) {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  const name = normalizeCategoryName(req.body?.name);
  if (!ObjectId.isValid(id) || !isValidName(name)) {
    res.status(400).json({ message: "A valid category id and name are required." });
    return;
  }

  const slug = createSlug(name);
  try {
    const existing = await categoriesCollection.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      res.status(404).json({ message: "Category not found." });
      return;
    }

    const duplicate = await categoriesCollection.findOne({ slug, _id: { $ne: new ObjectId(id) } });
    if (duplicate) {
      res.status(409).json({ message: "A category with this name already exists." });
      return;
    }

    const updatedAt = new Date();
    const updated = await categoriesCollection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { name, slug, updatedAt } },
      { returnDocument: "after" },
    );
    if (!updated) {
      res.status(404).json({ message: "Category not found." });
      return;
    }
    res.json({ category: serializeCategory(updated) });
  } catch (error) {
    if (isDuplicateError(error)) {
      res.status(409).json({ message: "A category with this name already exists." });
      return;
    }
    throw error;
  }
}

export async function updateCategoryStatus(req: Request, res: Response) {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id) || typeof req.body?.isActive !== "boolean") {
    res.status(400).json({ message: "A valid category id and boolean isActive value are required." });
    return;
  }

  const updated = await categoriesCollection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { isActive: req.body.isActive, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!updated) {
    res.status(404).json({ message: "Category not found." });
    return;
  }
  res.json({ category: serializeCategory(updated) });
}
