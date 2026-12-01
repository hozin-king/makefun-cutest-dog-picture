// Cutest Dog Picture Showdown — make.fun entry.
// Writes the entry picture, "Corgi in a Teacup", to /output/entry.png.
// The picture is a JPEG embedded as base64 in image.ts and decoded back
// to the exact bytes here (the gate accepts a whole PNG or JPEG; the
// output filename stays entry.png). No network, no secrets, no input.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { IMAGE_BASE64 } from "./image.ts";

const bytes = Buffer.from(IMAGE_BASE64, "base64");

// Verify the decoded picture against the competition gate before writing:
// a whole JPEG, at most 1 MiB (1,048,576 bytes) and 1024 by 1024 pixels.
// Failing loudly here beats handing the sealed scorer an invalid file.
// A JPEG opens with the SOI marker FF D8 followed by another marker FF.
if (!(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) {
  throw new Error("embedded image is not a JPEG");
}
if (bytes.length > 1_048_576) {
  throw new Error(`image is ${bytes.length} bytes, over the 1 MiB gate`);
}
// Walk the JPEG marker segments looking for a Start Of Frame segment
// (SOF0 0xc0 or SOF2 0xc2): its payload is precision (1 byte), then
// height and width as big-endian uint16s. Length-bearing segments are
// framed as 0xff, marker, and a big-endian length that counts its own
// 2 bytes; standalone markers (TEM, RSTn, SOI, EOI) carry no length.
let width = 0;
let height = 0;
let offset = 2;
while (offset + 3 < bytes.length) {
  if (bytes[offset] !== 0xff) {
    throw new Error(`lost JPEG segment sync at byte ${offset}`);
  }
  const marker = bytes[offset + 1];
  if (marker === 0xc0 || marker === 0xc2) {
    height = bytes.readUInt16BE(offset + 5);
    width = bytes.readUInt16BE(offset + 7);
    break;
  }
  if (marker === 0xda) break; // Start Of Scan reached with no SOF seen.
  const standalone = marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9);
  offset += standalone ? 2 : 2 + bytes.readUInt16BE(offset + 2);
}
if (width === 0 || height === 0) {
  throw new Error("no SOF0/SOF2 segment found: dimensions unknown");
}
if (width > 1024 || height > 1024) {
  throw new Error(`image is ${width}x${height}, over the 1024x1024 gate`);
}

mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.png", bytes);

// Read back what landed on disk: the file the judge sees must be the
// exact bytes that were checked above, not a truncated write.
const written = readFileSync("/output/entry.png");
if (!written.equals(bytes)) {
  throw new Error("written file differs from the checked image bytes");
}
console.log(
  `wrote /output/entry.png (${bytes.length} bytes, ${width}x${height} JPEG)`,
);
