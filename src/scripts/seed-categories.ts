import "dotenv/config";
import { client } from "../config/db.js";
import { ensureCategoryIndexes, categoriesCollection } from "../modules/category/category.repository.js";

const categoryNames = ["Website Templates", "UI Kits", "Source Code", "Graphics", "Illustrations", "E-books", "Presentation Templates"];

function createSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

try {
  await ensureCategoryIndexes();
  const now = new Date();
  const operations = categoryNames.map((name) => ({
    updateOne: {
      filter: { slug: createSlug(name) },
      update: { $setOnInsert: { name, slug: createSlug(name), isActive: true, createdAt: now, updatedAt: now } },
      upsert: true,
    },
  }));

  const result = await categoriesCollection.bulkWrite(operations);
  console.log(`Categories seeded. Added ${result.upsertedCount}; existing records were preserved.`);
} finally {
  await client.close();
}
