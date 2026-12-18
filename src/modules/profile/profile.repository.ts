import { ObjectId } from "mongodb";
import { db } from "../../config/db.js";

const users = () => db.collection("users");

export function profileProjection() {
  return { email: 1, name: 1, image: 1, phone: 1, bio: 1, role: 1, status: 1 };
}

export async function findProfile(id: ObjectId) {
  return users().findOne({ _id: id }, { projection: profileProjection() });
}

export async function updateProfile(id: ObjectId, values: { name: string; image: string | null; phone: string; bio: string }) {
  return users().findOneAndUpdate(
    { _id: id },
    { $set: { ...values, updatedAt: new Date() } },
    { returnDocument: "after", projection: profileProjection() },
  );
}
