import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const workerPath = resolve(projectRoot, "dist/server/index.js");
const manifestPath = resolve(projectRoot, "dist/.openai/hosting.json");

const [source, manifest] = await Promise.all([
  readFile(workerPath, "utf8"),
  readFile(manifestPath, "utf8"),
]);
JSON.parse(manifest);

// A data URL forces ESM parsing even though the generated output has no package.json.
const moduleUrl = `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const workerModule = await import(moduleUrl);
assert.equal(
  typeof workerModule.default?.fetch,
  "function",
  `${pathToFileURL(workerPath)} must export default.fetch`,
);

for (const [path, type] of [['/', 'text/html'], ['/roulette.js', 'application/javascript'], ['/roulette-core.mjs', 'application/javascript'], ['/roulette-render.mjs', 'application/javascript'], ['/roulette.css', 'text/css'], ['/media/neon.jpg', 'image/jpeg'], ['/classic', 'text/html']]) {
  const response = await workerModule.default.fetch(new Request(`https://postroulette.test${path}`));
  assert.equal(response.status, 200, `${path} must be included in the deployed build`);
  assert.ok(response.headers.get('content-type')?.startsWith(type), `${path} must have the correct content type`);
  assert.ok((await response.arrayBuffer()).byteLength, `${path} must not be empty`);
}
const home = await workerModule.default.fetch(new Request('https://postroulette.test/'));
assert.ok((await home.text()).includes('id="exportPreview"'), 'The new studio must be the deployed entry page');
const head = await workerModule.default.fetch(new Request('https://postroulette.test/', { method: 'HEAD' }));
assert.equal(await head.text(), '');
const rejected = await workerModule.default.fetch(new Request('https://postroulette.test/', { method: 'POST' }));
assert.equal(rejected.status, 405);

console.log("Artifact routes, media, new studio entry, and HTTP behavior are valid");
