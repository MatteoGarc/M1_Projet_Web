import { startServer } from "./startup.js";
try {
  await startServer();
} catch (error) {
  console.error("[startup] Server could not start", error);
  process.exitCode = 1;
}
