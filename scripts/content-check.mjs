import { createHash } from "node:crypto";
import { appendFile, readFile, readdir, writeFile } from "node:fs/promises";

const site = "https://roadways.kr";
const statePath = ".content-check-state.json";
const notes = await readFile("lib/event-source-notes.ts", "utf8");
const official = new Set(
  Array.from(notes.matchAll(/sourceUrl:\s*"(https:\/\/[^"]+)"/g), (match) => match[1]),
);
const guides = await readdir("lib/guides/articles");
const links = new Set();

for (const filename of guides.filter((file) => file.endsWith(".ts"))) {
  const text = await readFile(`lib/guides/articles/${filename}`, "utf8");
  for (const match of text.matchAll(/\]\((\/(?!\/)[^\s)]+)\)/g)) {
    links.add(new URL(match[1], site).href);
  }
}

let previous = {};
try {
  previous = JSON.parse(await readFile(statePath, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const current = { ...previous };
const findings = [];

for (const url of new Set([...official, ...links])) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
    if (!response.ok) {
      await response.body?.cancel();
      findings.push(`- HTTP ${response.status} · ${url}`);
      continue;
    }
    if (!official.has(url)) {
      await response.body?.cancel();
      continue;
    }
    const body = (await response.text())
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
      .replace(/<!--[^]*?-->/g, "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (body.length < 100) {
      findings.push(`- 원문 확인 필요 · ${url}`);
      continue;
    }
    const hash = createHash("sha256").update(body).digest("hex");
    if (previous[url] && previous[url] !== hash) {
      findings.push(`- 공식 페이지 내용 변경 감지 · 변경된 운영 날짜와 취소 공지 확인 · ${url}`);
    }
    current[url] = hash;
  } catch {
    findings.push(`- 응답 확인 필요 · ${url}`);
  }
}

if (official.size === 0 || links.size === 0) {
  throw new Error("The audit did not discover both official sources and internal guide links.");
}
await writeFile(statePath, JSON.stringify(current, null, 2) + "\n");
const summary = [
  "# 여행고고 자동 콘텐츠 점검",
  "",
  `공식 출처 ${official.size}개, 가이드 내부 링크 ${links.size}개 점검.`,
  "",
  ...(findings.length ? findings : ["이번 실행에서 확인이 필요한 항목이 발견되지 않았습니다."]),
].join("\n");
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) {
  await appendFile(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
}
