import mongoose from "mongoose";
import { once } from "node:events";
import { createApp } from "./app.js";
import { User } from "./models/User.js";

/** Connect before listening; options allow ephemeral databases and ports in tests. */
export async function startServer({
  uri = process.env.MONGODB_URI,
  port = process.env.PORT || 3000,
  appOptions,
  connectionOptions,
} = {}) {
  if (!uri) throw new Error("MONGODB_URI manque dans backend/.env");
  let server;
  try {
    await mongoose.connect(uri, connectionOptions);
    console.log("[startup] Connecté à MongoDB");
    if (!(await User.exists({ email: "demo@example.com" }))) {
      await User.create({ name: "Demo", email: "demo@example.com", password: "Demo1234!" });
      console.log("[startup] Compte de démonstration créé");
    } else {
      console.log("[startup] Compte de démonstration déjà présent");
    }
    server = createApp(appOptions).listen(port);
    await once(server, "listening");
    server.on("error", (error) => console.error("[startup] Erreur du serveur HTTP", error));
    console.log(`[startup] API prête sur le port ${server.address().port}`);
    return server;
  } catch (error) {
    if (server?.listening) await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    throw error;
  }
}
