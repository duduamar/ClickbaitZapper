import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";

const rootDir = process.cwd();
const assetsDir = resolve(rootDir, "public", "assets");
const svgPath = resolve(assetsDir, "logo-mark.svg");
const svg = readFileSync(svgPath, "utf8");
const sizes = [16, 32, 48, 64, 128, 256, 512];

mkdirSync(assetsDir, { recursive: true });

for (const size of sizes) {
  const resvg = new Resvg(svg, {
    fitTo: {
      mode: "width",
      value: size
    }
  });
  const outputPath = resolve(assetsDir, `icon-${size}.png`);
  writeFileSync(outputPath, resvg.render().asPng());
  console.log(`Wrote ${outputPath}`);
}
