// Entry for make.fun news-image-20261205: the poster summing up the world
// news of Saturday 5 December 2026, shipped as entry.png beside this file.
// The program clears whatever is already in the output directory (its
// children only, never the directory itself), then copies the poster
// there. It is deterministic: every run writes the same bytes, uses no
// network, and needs only the Node 22 standard library.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { closeSync, copyFileSync, mkdirSync, openSync, readSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const SRC = new URL("./entry.png", import.meta.url);
const DST = join(OUT, "entry.png");

// Gate limits for the picture: a whole PNG or JPEG, at most 1 MiB and at
// most 1024 by 1024 pixels. Warn on stderr when the poster is past one,
// but copy it either way; the gate itself decides.
const poster = statSync(SRC);
if (poster.size > 1048576) {
  console.error(`entry.png is ${poster.size} bytes, over the 1 MiB limit`);
}
const size = readPictureSize(SRC);
if (size === null) {
  console.error("entry.png is neither a PNG nor a JPEG the gate can read");
} else if (size.width > 1024 || size.height > 1024) {
  console.error(`entry.png is ${size.width}x${size.height}, over the 1024x1024 limit`);
}

// Clear the output directory's contents without removing the directory
// itself: in the grader /output is a bind mount, so deleting it fails.
mkdirSync(OUT, { recursive: true });
for (const child of readdirSync(OUT)) {
  rmSync(join(OUT, child), { recursive: true, force: true });
}
copyFileSync(SRC, DST);

// Confirm the copy landed whole: the destination must match the source
// byte for byte in size, so a truncated write is caught here, not by the
// gate.
const copied = statSync(DST);
if (copied.size !== poster.size) {
  console.error(`entry.png copied ${copied.size} bytes, expected ${poster.size}`);
} else {
  console.log(`wrote ${DST} (${copied.size} bytes)`);
}

// Width and height from the first bytes of a PNG (IHDR) or a JPEG (first
// frame header), or null when the file is neither.
function readPictureSize(file: URL): { width: number; height: number } | null {
  const bytes = new Uint8Array(65536);
  const fd = openSync(file);
  try {
    const n = readSync(fd, bytes, 0, bytes.length, 0);
    const b = bytes.subarray(0, n);
    if (isPng(b)) return { width: u32(b, 16), height: u32(b, 20) };
    if (!isJpeg(b)) return null;
    let at = 2;
    while (at + 9 <= b.length && b[at] === 0xff) {
      const marker = b[at + 1]!;
      if (marker === 0xff) { at += 1; continue; }
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { at += 2; continue; }
      if (marker === 0xd9 || marker === 0xda) return null;
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: u16(b, at + 7), height: u16(b, at + 5) };
      }
      at += 2 + u16(b, at + 2);
    }
    return null;
  } finally {
    closeSync(fd);
  }
}

function isPng(b: Uint8Array): boolean {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  return b.length >= 24 && sig.every((v, i) => b[i] === v);
}

function isJpeg(b: Uint8Array): boolean {
  return b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
}

function u16(b: Uint8Array, at: number): number {
  return (b[at]! << 8) | b[at + 1]!;
}

function u32(b: Uint8Array, at: number): number {
  return ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
}
