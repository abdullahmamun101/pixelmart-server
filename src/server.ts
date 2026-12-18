
import { app, ensureReady } from "./app.js";
import { env } from "./config/env.js";

await ensureReady();
console.log("MongoDB connected");
app.listen(env.port, () => console.log(`Server on ${env.port}`));
