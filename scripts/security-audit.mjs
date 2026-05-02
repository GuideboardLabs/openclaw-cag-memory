import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";

const files = execSync("rg --files src skill skills plugin", { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter(Boolean);

const forbiddenImports = [
  "from \"node:http\"",
  "from \"http\"",
  "from \"node:https\"",
  "from \"https\"",
  "from \"net\"",
  "from \"node:net\"",
  "from \"tls\"",
  "from \"node:tls\"",
  "from \"undici\"",
  "from \"axios\"",
  "fetch("
];
const findings = [];

for (const file of files) {
  const content = readFileSync(file, "utf8");
  for (const term of forbiddenImports) {
    if (content.includes(term)) {
      findings.push(`${file}: contains '${term}'`);
    }
  }

  if (
    content.includes("from \"node:child_process\"") ||
    content.includes("from \"child_process\"") ||
    content.includes("execSync(") ||
    content.includes("spawnSync(")
  ) {
    if (!file.endsWith("validationAdapters.ts") && !file.endsWith("security-audit.mjs")) {
      findings.push(`${file}: unexpected command-exec surface`);
    }
  }
}

if (findings.length > 0) {
  console.error("Security audit failed:");
  for (const line of findings) {
    console.error(`- ${line}`);
  }
  process.exit(1);
}

console.log("Security audit passed: no forbidden network imports or uncontrolled execution surfaces.");
