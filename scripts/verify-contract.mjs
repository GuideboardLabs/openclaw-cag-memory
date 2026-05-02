import { readFileSync } from "node:fs";

const contract = JSON.parse(readFileSync("contracts/mcp-contract.v1.json", "utf8"));
const src = readFileSync("src/mcp/tools.ts", "utf8");

const missing = contract.tools.filter((tool) => !src.includes(`\"${tool}\"`));
if (missing.length > 0) {
  console.error(`Missing tools from source: ${missing.join(", ")}`);
  process.exit(1);
}

console.log(`MCP contract ${contract.contractVersion} verified (${contract.tools.length} tools).`);
