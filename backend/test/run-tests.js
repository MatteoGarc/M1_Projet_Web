import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { spawn } from "node:child_process";

const root = fileURLToPath(new URL("../", import.meta.url));
const mode = process.argv[2] || "all";
if (!["all", "unit", "integration", "coverage"].includes(mode)) {
  console.error(`Unknown suite: ${mode}`);
  process.exitCode = 1;
} else {
  const groups = ["unit", "integration"].filter((group) => !["unit", "integration"].includes(mode) || group === mode);
  const files = groups.flatMap((group) => readdirSync(path.join(root, "test", group))
    .filter((file) => file.endsWith(".test.js")).sort().map((file) => path.join(root, "test", group, file)));
  if (!files.length) throw new Error("No test files selected");
  const child = spawn(process.execPath, [
    "--test", "--test-reporter=./test/helpers/reporter.js", "--test-concurrency=1", "--test-timeout=240000",
    ...(mode === "coverage" ? ["--experimental-test-coverage", "--test-coverage-include=src/**/*.js"] : []), ...files,
  ], {
    cwd: root, stdio: "inherit",
    env: { ...process.env, NODE_ENV: "test", NODE_OPTIONS: "", MONGODB_URI: "", JWT_SECRET: "", UPLOADS_DIR: "", FRONTEND_DIR: "" },
  });
  child.on("error", (error) => { console.error("Test runner failed", error); process.exitCode = 1; });
  child.on("exit", (code) => { process.exitCode = code ?? 1; });
}
