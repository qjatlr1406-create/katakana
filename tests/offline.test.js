import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FILES = [...readFileSync(join(ROOT, "sw.js"), "utf8").match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);

test("sw.js FILES holds every file the app needs to open without data", () => {
  const js = readdirSync(join(ROOT, "js"), { recursive: true }).filter((f) => f.endsWith(".js")).map((f) => `./js/${f}`);
  const need = ["./", "./index.html", "./style.css", "./manifest.webmanifest", "./app-name.js", "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png", ...js];
  assert.deepEqual(need.filter((f) => !FILES.includes(f)), []);
});

test("every file in sw.js FILES exists", () => {
  assert.deepEqual(FILES.filter((f) => f !== "./" && !existsSync(join(ROOT, f))), []);
});
