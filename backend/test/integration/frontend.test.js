import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createApp } from "../../src/app.js";

// Faux build Angular : index.html, un script et un fichier dans un sous-dossier.
const INDEX = "<!doctype html><title>GPC</title><app-root></app-root>";
let root, server, base;

before(async () => {
  root = await mkdtemp(path.join(tmpdir(), "gpc-frontend-"));
  await mkdir(path.join(root, "browser", "visualizers"), { recursive: true });
  await writeFile(path.join(root, "browser", "index.html"), INDEX);
  await writeFile(path.join(root, "browser", "main.js"), "console.log('main');");
  await writeFile(path.join(root, "browser", "visualizers", "butter-0.json"), "{}");
  const app = createApp({ uploadsDir: path.join(root, "uploads"), frontendDir: path.join(root, "browser") });
  app.set("env", "production");
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => { server.once("listening", resolve); server.once("error", reject); });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  try {
    if (server) await new Promise((resolve) => server.close(resolve));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

const get = (route) => fetch(base + route, { signal: AbortSignal.timeout(15_000) });

test("la racine renvoie index.html, revalidé à chaque visite", async () => {
  const response = await get("/");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /text\/html/);
  assert.equal(response.headers.get("cache-control"), "no-cache");
  assert.equal(await response.text(), INDEX);
});

test("une route de l'application renvoie index.html (rechargement de /tracks)", async () => {
  for (const route of ["/tracks", "/record", "/settings/account"]) {
    const response = await get(route);
    assert.equal(response.status, 200, route);
    assert.equal(await response.text(), INDEX, route);
  }
});

test("les fichiers du build sont servis tels quels", async () => {
  const script = await get("/main.js");
  assert.equal(script.status, 200);
  assert.match(script.headers.get("content-type"), /javascript/);
  assert.equal(script.headers.get("cache-control"), "no-cache");
  assert.equal(await script.text(), "console.log('main');");

  const preset = await get("/visualizers/butter-0.json");
  assert.equal(preset.status, 200);
  assert.deepEqual(await preset.json(), {});
});

test("un fichier absent donne 404, pas index.html", async () => {
  const response = await get("/inconnu.js");
  assert.equal(response.status, 404);
  assert.notEqual(await response.text(), INDEX);
});

test("l'API reste prioritaire et une route /api inconnue garde son 404", async () => {
  const health = await get("/api/health");
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });

  for (const route of ["/api", "/api/inconnue"]) {
    const response = await get(route);
    assert.equal(response.status, 404, route);
    assert.notEqual(await response.text(), INDEX, route);
  }
});

test("une route privée sans token reste refusée", async () => {
  const response = await get("/api/tracks");
  assert.equal(response.status, 401);
});
