// Generates the favicon, touch icon and social share images in src/app (Next.js file conventions).
// Run: node scripts/make-brand-assets.mjs
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const BG = "#1b1713";
const GOLD = "#d6b070";
const IVORY = "#f3ece0";
const serif = "Didot, 'Bodoni 72', 'Playfair Display', Georgia, serif";

const mark = (
  size,
) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="${BG}"/>
  <circle cx="32" cy="32" r="22" fill="none" stroke="${GOLD}" stroke-width="1.5" opacity=".55"/>
  <text x="32" y="43.5" text-anchor="middle" font-family="${serif}" font-size="34" fill="${GOLD}">S</text>
</svg>`;

writeFileSync("src/app/icon.svg", mark(64));
const png = (size) =>
  sharp(Buffer.from(mark(64)), { density: 384 })
    .resize(size, size)
    .png()
    .toBuffer();
writeFileSync("src/app/apple-icon.png", await png(180));
// favicon.ico: an ICO container holding a 48px PNG (valid in every current browser).
const ico = await png(48);
const head = Buffer.alloc(22);
head.writeUInt16LE(0, 0);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(1, 4);
head[6] = 48;
head[7] = 48;
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(ico.length, 14);
head.writeUInt32LE(22, 18);
writeFileSync("src/app/favicon.ico", Buffer.concat([head, ico]));

// Share image, 1200x630: wordmark and promise on the left, a piece on the right.
const art = await sharp("public/renders/utsav-kundan-choker.webp")
  .resize(520, 520, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toBuffer();
const text = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs><radialGradient id="g" cx="78%" cy="50%" r="55%"><stop offset="0" stop-color="${GOLD}" stop-opacity=".28"/><stop offset="1" stop-color="${GOLD}" stop-opacity="0"/></radialGradient></defs>
  <rect width="1200" height="630" fill="${BG}"/><rect width="1200" height="630" fill="url(#g)"/>
  <text x="72" y="150" font-family="${serif}" font-size="34" letter-spacing="12" fill="${GOLD}">SWARNA</text>
  <text x="72" y="300" font-family="${serif}" font-size="76" fill="${IVORY}">Fine jewellery,</text>
  <text x="72" y="388" font-family="${serif}" font-size="76" font-style="italic" fill="${GOLD}">priced in the open.</text>
  <text x="72" y="470" font-family="Helvetica, Arial, sans-serif" font-size="26" fill="${IVORY}" opacity=".7">Metal × today's rate + making + stones + GST,</text>
  <text x="72" y="508" font-family="Helvetica, Arial, sans-serif" font-size="26" fill="${IVORY}" opacity=".7">with every line of the breakup shown.</text>
  <text x="72" y="582" font-family="Helvetica, Arial, sans-serif" font-size="20" letter-spacing="2" fill="${IVORY}" opacity=".45">OPEN-SOURCE SHOWCASE · BUILT BY PRANAY BATHINI</text>
</svg>`;
const card = await sharp(Buffer.from(text))
  .composite([{ input: art, left: 620, top: 55 }])
  .png()
  .toBuffer();
writeFileSync("src/app/opengraph-image.png", card);
writeFileSync("src/app/twitter-image.png", card);
console.log("brand assets written");
