// Test-only launcher: retain the real HTTP server so IPC shutdown can close it,
// flush V8 coverage and stop MongoDB connections without killing the process.
import http from "node:http";
import mongoose from "mongoose";

let server;
const listen = http.Server.prototype.listen;
http.Server.prototype.listen = function (...args) {
  server = this;
  return listen.apply(this, args);
};

try {
  await import("../../src/server.js");
} finally {
  http.Server.prototype.listen = listen;
}

if (server?.listening) {
  process.on("message", async (message) => {
    if (message !== "shutdown") return;
    try {
      await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
      await mongoose.disconnect();
      process.disconnect();
    } catch (error) {
      console.error("[test-server] Shutdown failed", error);
      process.exitCode = 1;
      process.disconnect();
    }
  });
  process.send({ port: server.address().port });
} else if (process.connected) {
  process.disconnect();
}
