// main.ts — delivers the news-image-20261205 entry.
//
// This repository holds one finished picture, entry.png: a 1024x1024
// newspaper front page for Saturday 5 December 2026, drawn in code.
// This program's only job is to place an exact copy of that picture at
// <output>/entry.png, where the harness looks for it.
//
// The picture is not drawn here. It was rendered beforehand by a Python
// script (PIL) from 32 verified stories dated 5 December 2026, and it
// ships in this repository as a file. Copying it, rather than redrawing
// it, keeps the entry byte-identical on every run.
//
// Guarantees: Node's standard library only; no network; no clock; no
// randomness. Two runs produce the same bytes. The program checks its
// own work: after writing, it reads the destination back, compares it
// byte for byte with the source, and prints the SHA-256 of what it wrote.

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const IMAGE_NAME = "entry.png";
const WANT_WIDTH = 1024;
const WANT_HEIGHT = 1024;
const FALLBACK_DIR = "/output";

// Every PNG begins with these eight bytes.
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function here(): string {
  return dirname(fileURLToPath(import.meta.url));
}

function outputDir(): string {
  const given = process.env.MAKEFUN_OUTPUT_DIR;
  if (given !== undefined && given.trim() !== "") {
    return resolve(given);
  }
  return FALLBACK_DIR;
}

// Fail loudly unless the bytes are a 1024x1024 PNG. The header layout:
// bytes 0-7 signature, bytes 12-15 the letters IHDR, bytes 16-19 the
// width and bytes 20-23 the height, both big-endian.
function checkImage(bytes: Buffer, label: string): void {
  if (bytes.length < 24) {
    throw new Error(`${label} is ${bytes.length} bytes, too short to be a PNG`);
  }
  if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error(`${label} does not begin with the PNG signature`);
  }
  if (bytes.toString("ascii", 12, 16) !== "IHDR") {
    throw new Error(`${label} has no IHDR chunk where a PNG header belongs`);
  }
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (width !== WANT_WIDTH || height !== WANT_HEIGHT) {
    throw new Error(
      `${label} is ${width}x${height}; this entry must be ${WANT_WIDTH}x${WANT_HEIGHT}`,
    );
  }
}

async function run(): Promise<void> {
  const source = join(here(), IMAGE_NAME);
  const dir = outputDir();
  const target = join(dir, IMAGE_NAME);

  const original = await readFile(source);
  if (original.length === 0) {
    throw new Error(`${source} is empty`);
  }
  checkImage(original, source);

  await mkdir(dir, { recursive: true });
  await writeFile(target, original);

  // Prove the copy is exact before reporting success.
  const copy = await readFile(target);
  if (copy.length !== original.length) {
    throw new Error(
      `copy is ${copy.length} bytes but the source is ${original.length}`,
    );
  }
  if (!copy.equals(original)) {
    throw new Error(`copy at ${target} differs from ${source}`);
  }
  const sha = createHash("sha256").update(copy).digest("hex");
  console.log(
    `wrote ${target} (${WANT_WIDTH}x${WANT_HEIGHT}, ${copy.length} bytes, sha256 ${sha})`,
  );
}

run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
