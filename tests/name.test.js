import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import "../app-name.js";

/** git의 origin 주소 끝부분(저장소 이름). git이나 origin이 없으면 null */
function repoName() {
  try {
    const url = execFileSync("git", ["remote", "get-url", "origin"], {
      cwd: fileURLToPath(new URL("..", import.meta.url)),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return url.trim().replace(/\/+$/, "").split(/[/:]/).pop().replace(/\.git$/, "") || null;
  } catch {
    return null;
  }
}

test("APP_NAME uses only lowercase letters, digits and hyphens (R2)", () => {
  assert.match(globalThis.APP_NAME, /^[a-z0-9-]+$/);
});

test("APP_NAME is not travel-app, the travel app's storage prefix (R2)", () => {
  assert.notEqual(globalThis.APP_NAME, "travel-app");
});

test("APP_NAME matches the repository name (R2)", (t) => {
  const repo = repoName();
  if (!repo) return t.skip("git origin이 없어 저장소 이름을 알 수 없음");
  assert.equal(
    globalThis.APP_NAME,
    repo,
    `앱 이름(APP_NAME "${globalThis.APP_NAME}")이 저장소 이름("${repo}")과 달라요. ` +
      `CLAUDE.md '새 앱을 이 틀로 만들었을 때' 1단계대로 app-name.js와 package.json의 이름을 저장소 이름과 같게 바꾸세요.`,
  );
});

test("package.json name matches APP_NAME", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.name, globalThis.APP_NAME);
});
