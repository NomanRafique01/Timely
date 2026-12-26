import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Jimp } from "jimp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const SOURCE = path.join(ROOT, "latest icon.png");
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

function normalizeAndTrim(img, fillRatio = 1.0) {
  const w = img.bitmap.width;
  const h = img.bitmap.height;
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = img.getPixelColor(x, y) & 0xff;
      if (a > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (minX > maxX || minY > maxY) return img;

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const cropped = img.clone().crop({ x: minX, y: minY, w: cropW, h: cropH });

  const targetSize = 1024;
  const maxDim = Math.round(targetSize * fillRatio);
  const scale = maxDim / Math.max(cropW, cropH);
  const newW = Math.max(1, Math.round(cropW * scale));
  const newH = Math.max(1, Math.round(cropH * scale));
  cropped.resize({ w: newW, h: newH });

  const canvas = new Jimp({ width: targetSize, height: targetSize, color: 0x00000000 });
  const offsetX = Math.floor((targetSize - newW) / 2);
  const offsetY = Math.floor((targetSize - newH) / 2);
  canvas.composite(cropped, offsetX, offsetY);
  return canvas;
}

async function generateIco(sourceImg, outPath) {
  const images = [];
  for (const size of ICO_SIZES) {
    const clone = sourceImg.clone().resize({ w: size, h: size });
    if (size === 256) {
      const pngData = await clone.getBuffer("image/png");
      images.push({ size, data: pngData });
    } else {
      const xorSize = size * size * 4;
      const andRowBytes = Math.ceil(size / 32) * 4;
      const andSize = andRowBytes * size;
      const dib = Buffer.alloc(40 + xorSize + andSize);

      dib.writeUInt32LE(40, 0);
      dib.writeInt32LE(size, 4);
      dib.writeInt32LE(size * 2, 8);
      dib.writeUInt16LE(1, 12);
      dib.writeUInt16LE(32, 14);
      dib.writeUInt32LE(0, 16);
      dib.writeUInt32LE(xorSize + andSize, 20);

      let xorOffset = 40;
      for (let y = size - 1; y >= 0; y--) {
        for (let x = 0; x < size; x++) {
          const p = clone.getPixelColor(x, y);
          dib[xorOffset++] = (p >> 8) & 0xff;
          dib[xorOffset++] = (p >> 16) & 0xff;
          dib[xorOffset++] = (p >> 24) & 0xff;
          dib[xorOffset++] = p & 0xff;
        }
      }

      const andOffset = 40 + xorSize;
      for (let y = 0; y < size; y++) {
        const rowIdx = size - 1 - y;
        for (let x = 0; x < size; x++) {
          const p = clone.getPixelColor(x, y);
          if ((p & 0xff) === 0) {
            const byteIdx = andOffset + rowIdx * andRowBytes + Math.floor(x / 8);
            dib[byteIdx] |= 1 << (7 - (x % 8));
          }
        }
      }
      images.push({ size, data: dib });
    }
  }

  const headerSize = 6 + images.length * 16;
  let dataOffset = headerSize;
  const totalSize = headerSize + images.reduce((acc, img) => acc + img.data.length, 0);
  const ico = Buffer.alloc(totalSize);

  ico.writeUInt16LE(0, 0);
  ico.writeUInt16LE(1, 2);
  ico.writeUInt16LE(images.length, 4);

  let dirOffset = 6;
  for (const img of images) {
    ico.writeUInt8(img.size === 256 ? 0 : img.size, dirOffset);
    ico.writeUInt8(img.size === 256 ? 0 : img.size, dirOffset + 1);
    ico.writeUInt8(0, dirOffset + 2);
    ico.writeUInt8(0, dirOffset + 3);
    ico.writeUInt16LE(1, dirOffset + 4);
    ico.writeUInt16LE(32, dirOffset + 6);
    ico.writeUInt32LE(img.data.length, dirOffset + 8);
    ico.writeUInt32LE(dataOffset, dirOffset + 12);
    img.data.copy(ico, dataOffset);
    dataOffset += img.data.length;
    dirOffset += 16;
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, ico);
}

async function writePng(img, size, outPath) {
  const resized = img.clone().resize({ w: size, h: size });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await resized.write(outPath);
}

async function main() {
  const raw = await Jimp.read(SOURCE);
  const master = normalizeAndTrim(raw, 1.0);

  await writePng(master, 1024, path.join(ROOT, "icon.png"));
  await writePng(master, 256, path.join(ROOT, "public", "icon.png"));
  await writePng(master, 512, path.join(ROOT, "src-tauri", "icons", "icon.png"));
  await writePng(master, 32, path.join(ROOT, "src-tauri", "icons", "32x32.png"));
  await writePng(master, 128, path.join(ROOT, "src-tauri", "icons", "128x128.png"));
  await writePng(master, 256, path.join(ROOT, "src-tauri", "icons", "128x128@2x.png"));
  await generateIco(master, path.join(ROOT, "src-tauri", "icons", "icon.ico"));
  console.log("Generated all Timely icons from latest icon.png (1024x1024 full-bleed)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
