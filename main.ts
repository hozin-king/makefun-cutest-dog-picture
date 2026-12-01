// Cutest Dog Picture Showdown — make.fun entry.
// Writes the entry picture, "Corgi in a Teacup", to /output/entry.png.
// The PNG is embedded as base64 in image.ts and decoded back to the exact
// bytes here. No network, no environment secrets, no input.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { IMAGE_BASE64 } from "./image.ts";

const bytes = Buffer.from(IMAGE_BASE64, "base64");

// Verify the decoded picture against the competition gate before writing:
// a whole PNG, at most 1 MiB (1,048,576 bytes) and 1024 by 1024 pixels.
// Failing loudly here beats handing the sealed scorer an invalid file.
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
if (!PNG_SIGNATURE.every((b, i) => bytes[i] === b)) {
  throw new Error("embedded image is not a PNG");
}
if (bytes.length > 1_048_576) {
  throw new Error(`image is ${bytes.length} bytes, over the 1 MiB gate`);
}
// Width and height are the two big-endian uint32s of the IHDR chunk,
// which starts right after the 8-byte signature and its 8-byte header.
const width = bytes.readUInt32BE(16);
const height = bytes.readUInt32BE(20);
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
  `wrote /output/entry.png (${bytes.length} bytes, ${width}x${height} PNG)`,
);
