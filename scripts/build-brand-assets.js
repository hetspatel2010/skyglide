const fs = require("node:fs");
const path = require("node:path");
const { Resvg } = require("@resvg/resvg-js");

const root = path.join(__dirname, "..");
const brandDir = path.join(root, "assets", "brand");
const iconsDir = path.join(root, "assets", "icons");
fs.mkdirSync(brandDir, { recursive: true });
fs.mkdirSync(iconsDir, { recursive: true });

function renderSvg(svgPath, width, loadFonts = false) {
  const svgData = fs.readFileSync(svgPath);
  const resvg = new Resvg(svgData, {
    fitTo: { mode: "width", value: width },
    font: { defaultFontFamily: "Segoe UI", loadSystemFonts: loadFonts },
  });
  const rendered = resvg.render();
  return {
    width: rendered.width,
    height: rendered.height,
    png: rendered.asPng(),
    pixels: rendered.pixels, // RGBA top-down
  };
}

/**
 * Encodes a 32-bit BGRA BMP-DIB entry (for <= 128px) or PNG (for 256px)
 * so every Windows API (Explorer, NSIS, rcedit, Electron, System.Drawing.Icon)
 * reads every layer cleanly.
 */
function encodeIcoFrame(frame) {
  if (frame.width >= 256) {
    return frame.png;
  }
  const w = frame.width;
  const h = frame.height;
  const headerSize = 40;
  const xorSize = w * h * 4;
  const andRowBytes = Math.ceil(w / 32) * 4;
  const andSize = andRowBytes * h;
  const buf = Buffer.alloc(headerSize + xorSize + andSize);

  // BITMAPINFOHEADER
  buf.writeUInt32LE(headerSize, 0);
  buf.writeInt32LE(w, 4);
  buf.writeInt32LE(h * 2, 8); // combined XOR + AND height
  buf.writeUInt16LE(1, 12); // planes
  buf.writeUInt16LE(32, 14); // 32 bpp BGRA
  buf.writeUInt32LE(0, 16); // BI_RGB
  buf.writeUInt32LE(xorSize + andSize, 20);

  // Bottom-up BGRA pixel rows
  const src = frame.pixels;
  for (let y = 0; y < h; y++) {
    const srcY = h - 1 - y;
    const dstRowOffset = headerSize + y * w * 4;
    const srcRowOffset = srcY * w * 4;
    const andRowOffset = headerSize + xorSize + y * andRowBytes;

    for (let x = 0; x < w; x++) {
      const si = srcRowOffset + x * 4;
      const di = dstRowOffset + x * 4;
      const r = src[si];
      const g = src[si + 1];
      const b = src[si + 2];
      const a = src[si + 3];
      buf[di] = b;
      buf[di + 1] = g;
      buf[di + 2] = r;
      buf[di + 3] = a;

      // AND mask bit = 1 where pixel is fully transparent
      if (a === 0) {
        const byteIdx = andRowOffset + (x >> 3);
        buf[byteIdx] |= 0x80 >> (x & 7);
      }
    }
  }
  return buf;
}

function buildIco(svgPath, sizes) {
  const frames = sizes.map((size) => {
    const rendered = renderSvg(svgPath, size);
    return {
      width: rendered.width,
      height: rendered.height,
      payload: encodeIcoFrame(rendered),
    };
  });

  const count = frames.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = ICO
  header.writeUInt16LE(count, 4);

  const entries = Buffer.alloc(16 * count);
  let offset = 6 + 16 * count;
  frames.forEach((f, idx) => {
    const base = idx * 16;
    entries[base] = f.width >= 256 ? 0 : f.width;
    entries[base + 1] = f.height >= 256 ? 0 : f.height;
    entries[base + 2] = 0; // palette count
    entries[base + 3] = 0; // reserved
    entries.writeUInt16LE(1, base + 4); // planes
    entries.writeUInt16LE(32, base + 6); // bpp
    entries.writeUInt32LE(f.payload.length, base + 8);
    entries.writeUInt32LE(offset, base + 12);
    offset += f.payload.length;
  });

  return Buffer.concat([header, entries, ...frames.map((f) => f.payload)]);
}

function verifyIco(filePath, expectedSizes) {
  const data = fs.readFileSync(filePath);
  if (data.length < 6) throw Error(`Invalid ICO (too small): ${filePath}`);
  const reserved = data.readUInt16LE(0);
  const type = data.readUInt16LE(2);
  const count = data.readUInt16LE(4);
  if (reserved !== 0 || type !== 1 || count !== expectedSizes.length) {
    throw Error(
      `Invalid ICO header in ${filePath}: reserved=${reserved}, type=${type}, count=${count}`,
    );
  }
  const actualSizes = [];
  for (let i = 0; i < count; i++) {
    const base = 6 + i * 16;
    const w = data[base] === 0 ? 256 : data[base];
    const h = data[base + 1] === 0 ? 256 : data[base + 1];
    const bytes = data.readUInt32LE(base + 8);
    const off = data.readUInt32LE(base + 12);
    if (off + bytes > data.length) {
      throw Error(`Corrupt ICO offset/length at entry ${i} in ${filePath}`);
    }
    actualSizes.push(w);
    if (w !== h) throw Error(`Non-square ICO frame ${w}x${h} in ${filePath}`);
  }
  for (const s of expectedSizes) {
    if (!actualSizes.includes(s)) {
      throw Error(`Missing ${s}x${s} layer in ${filePath}`);
    }
  }
  return actualSizes;
}

const logoSvg = path.join(brandDir, "skyglide-logo.svg");
const bannerSvg = path.join(brandDir, "skyglide-banner.svg");

// 1. Render master PNGs
const png256 = renderSvg(logoSvg, 256);
fs.writeFileSync(path.join(brandDir, "skyglide-256.png"), png256.png);

const png512 = renderSvg(logoSvg, 512);
fs.writeFileSync(path.join(brandDir, "skyglide-512.png"), png512.png);

const bannerPng = renderSvg(bannerSvg, 1280, true);
if (bannerPng.width !== 1280 || bannerPng.height !== 320) {
  throw Error(
    `Expected banner 1280x320, got ${bannerPng.width}x${bannerPng.height}`,
  );
}
fs.writeFileSync(path.join(brandDir, "skyglide-banner.png"), bannerPng.png);

// 2. Compile multi-resolution skyglide.ico (16, 24, 32, 48, 64, 128, 256)
const appSizes = [16, 24, 32, 48, 64, 128, 256];
const appIcoPath = path.join(brandDir, "skyglide.ico");
fs.writeFileSync(appIcoPath, buildIco(logoSvg, appSizes));
const verifiedApp = verifyIco(appIcoPath, appSizes);

// 3. Compile state-aware tray ICOs + tray PNGs
const traySizes = [16, 24, 32, 48];
for (const state of ["idle", "listening", "acting", "confirm"]) {
  const svgPath = path.join(brandDir, `tray-${state}.svg`);
  const icoPath = path.join(brandDir, `tray-${state}.ico`);
  fs.writeFileSync(icoPath, buildIco(svgPath, traySizes));
  verifyIco(icoPath, traySizes);
  const png32 = renderSvg(svgPath, 32);
  fs.writeFileSync(path.join(brandDir, `tray-${state}.png`), png32.png);
}

// 4. Populate legacy/blueprint asset locations cleanly
fs.copyFileSync(appIcoPath, path.join(iconsDir, "skyglide.ico"));
fs.copyFileSync(
  path.join(brandDir, "tray-idle.png"),
  path.join(iconsDir, "tray_idle.png"),
);
fs.copyFileSync(
  path.join(brandDir, "tray-acting.png"),
  path.join(iconsDir, "tray_active.png"),
);
fs.copyFileSync(logoSvg, path.join(root, "assets", "icon.svg"));
fs.copyFileSync(
  png512.png
    ? path.join(brandDir, "skyglide-512.png")
    : path.join(brandDir, "skyglide-256.png"),
  path.join(root, "assets", "icon.png"),
);
fs.copyFileSync(
  path.join(brandDir, "tray-idle.png"),
  path.join(root, "assets", "tray.png"),
);

console.log("Generated all SkyGlide brand assets successfully.");
console.log("skyglide.ico layers:", verifiedApp.join(", "));
