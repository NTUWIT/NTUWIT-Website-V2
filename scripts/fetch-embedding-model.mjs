// Puts the matching model in models/ so it ships with the server function. Pinned to one revision and
// checked against its hash, so a build can never pick up a different file. Skips work already done.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const REPO = "Xenova/all-MiniLM-L6-v2";
const REVISION = "751bff37182d3f1213fa05d7196b954e230abad9";
const FILES = {
  "config.json": "7135149f7cffa1a573466c6e4d8423ed73b62fd2332c575bf738a0d033f70df7",
  "tokenizer.json": "da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0",
  "tokenizer_config.json": "9261e7d79b44c8195c1cada2b453e55b00aeb81e907a6664974b4d7776172ab3",
  "onnx/model_quantized.onnx": "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
};
const sha = (buf) => createHash("sha256").update(buf).digest("hex");

for (const [file, hash] of Object.entries(FILES)) {
  const to = path.join("models", REPO, file);
  const have = await readFile(to).then(sha, () => null);
  if (have === hash) continue;
  const res = await fetch(`https://huggingface.co/${REPO}/resolve/${REVISION}/${file}`);
  if (!res.ok) throw new Error(`Could not download ${file}: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (sha(buf) !== hash) throw new Error(`${file} does not match its expected hash`);
  await mkdir(path.dirname(to), { recursive: true });
  await writeFile(to, buf);
  console.log(`model: ${file}`);
}
