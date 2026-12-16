
import { db } from "./config/db.js";
import "dotenv/config";
import express from "express";
import cors from "cors";

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));

app.get("/", (req, res) => {
  res.json({ message: "PixelMart server running" });
});

const port = Number(process.env.PORT) || 5000;
await db.command({ ping: 1 });  
console.log("MongoDB connected");
app.listen(port, () => console.log("Server on", port));