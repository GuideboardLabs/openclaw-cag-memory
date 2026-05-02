import { createHash, createPrivateKey, sign } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const target = process.argv[2] ?? "dist/index.js";
const outDir = process.argv[3] ?? "release";
const privateKeyPath = process.env.UNCAGD_RELEASE_PRIVATE_KEY ?? process.env.CAG_RELEASE_PRIVATE_KEY;

const payload = readFileSync(target);
const digest = createHash("sha256").update(payload).digest("hex");

mkdirSync(outDir, { recursive: true });
const shaPath = join(outDir, `${target.replace(/[\\/]/g, "_")}.sha256`);
writeFileSync(shaPath, `${digest}  ${target}\n`, "utf8");

if (privateKeyPath) {
  const keyPem = readFileSync(privateKeyPath, "utf8");
  const key = createPrivateKey(keyPem);
  const signature = sign(null, Buffer.from(digest, "utf8"), key).toString("base64");
  const sigPath = join(outDir, `${target.replace(/[\\/]/g, "_")}.sig`);
  writeFileSync(sigPath, `${signature}\n`, "utf8");
  console.log(`Signed release hash written: ${sigPath}`);
} else {
  console.log("No UNCAGD_RELEASE_PRIVATE_KEY set; generated hash only.");
}

console.log(`SHA256 written: ${shaPath}`);
