// main.ts — the news-image-20261205 entry.
//
// What this program does, in one sentence: it takes the finished front
// page for Saturday 5 December 2026, which this repository holds as
// entry.png, and puts an exact copy of it where the harness expects the
// entry to be, so the judge sees the image and nothing else.
//
// The picture itself was drawn in code (Python PIL) as a single
// 1024x1024 newspaper front page: 32 dated stories from 5 December 2026
// across 7 regions and 20 fields, with a numbers strip, a UTC timeline,
// a schematic world map with numbered pins and a date check. Nothing in
// this program draws, fetches or changes the picture.
//
// It runs on Node 22 with the standard library only. It never touches
// the network, never reads the clock, never rolls any dice: run it twice
// and the two outputs are the same bytes. Before it reports success it
// proves the copy is exact, by reading the destination back and
// comparing every byte with the source.

import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const IMAGE = "entry.png";

// The first eight bytes of every PNG file, in order.
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function destinationDirectory(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv !== undefined && fromEnv.trim() !== "") {
    return resolve(fromEnv);
  }
  return "/output";
}

function looksLikePng(bytes: Buffer): boolean {
  if (bytes.length < PNG_MAGIC.length) {
    return false;
  }
  for (let i = 0; i < PNG_MAGIC.length; i++) {
    if (bytes[i] !== PNG_MAGIC[i]) {
      return false;
    }
  }
  return true;
}

// The PNG header (IHDR) starts at byte 16: four bytes of width, then
// four bytes of height, both big-endian. The contest wants a 1024x1024
// front page, so refuse anything else instead of shipping the wrong size.
function pngDimensions(bytes: Buffer): { width: number; height: number } {
  if (bytes.length < 24 || bytes.toString("ascii", 12, 16) !== "IHDR") {
    throw new Error("entry.png has no PNG header (IHDR) where one belongs");
  }
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  };
}

async function main(): Promise<void> {
  const sourcePath = join(import.meta.dirname, IMAGE);
  const targetDir = destinationDirectory();
  const targetPath = join(targetDir, IMAGE);

  const bytes = await readFile(sourcePath);
  if (bytes.length === 0) {
    throw new Error(`${sourcePath} is empty`);
  }
  if (!looksLikePng(bytes)) {
    throw new Error(`${sourcePath} does not start with the PNG signature`);
  }
  const { width, height } = pngDimensions(bytes);
  if (width !== 1024 || height !== 1024) {
    throw new Error(
      `${sourcePath} is ${width}x${height}, not the 1024x1024 front page the contest wants`,
    );
  }

  await mkdir(targetDir, { recursive: true });
  await writeFile(targetPath, bytes);

  // Read the copy back and compare it with the source, byte for byte.
  // A size check alone could not catch a corrupted copy.
  const written = await readFile(targetPath);
  if (written.length !== bytes.length) {
    throw new Error(
      `${targetPath} is ${written.length} bytes, expected ${bytes.length}`,
    );
  }
  if (!bytes.equals(written)) {
    throw new Error(`${targetPath} differs from ${sourcePath} after copying`);
  }
  const digest = createHash("sha256").update(written).digest("hex");
  const info = await stat(targetPath);
  console.log(
    `wrote ${targetPath} (${width}x${height}, ${info.size} bytes, sha256 ${digest})`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
