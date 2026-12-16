import "dotenv/config";
import { client, db } from "../config/db.js";

const email = process.argv[2]?.trim().toLowerCase();

if (!email) {
  console.error("Usage: npm run promote-admin -- user@example.com");
  process.exitCode = 1;
} else {
  try {
    await client.connect();
    const result = await db.collection("users").updateOne(
      { email },
      { $set: { role: "admin" } },
    );

    if (result.matchedCount === 0) {
      console.error(`No user found for ${email}.`);
      process.exitCode = 1;
    } else {
      console.log(`Promoted ${email} to admin.`);
    }
  } finally {
    await client.close();
  }
}

