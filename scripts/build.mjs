import { build, context } from "esbuild";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const rootDir = process.cwd();
const publicDir = resolve(rootDir, "public");
const distDir = resolve(rootDir, "dist");
const watchMode = process.argv.includes("--watch");

function resetDist() {
  rmSync(distDir, { recursive: true, force: true });
  mkdirSync(distDir, { recursive: true });
}

function copyStaticAssets() {
  if (!existsSync(publicDir)) {
    return;
  }

  cpSync(publicDir, distDir, { recursive: true });
}

async function buildAll() {
  const common = {
    bundle: true,
    logLevel: "info",
    outbase: "src",
    outdir: distDir,
    platform: "browser",
    sourcemap: true,
    target: "chrome120"
  };

  const moduleEntries = [
    "src/background/index.ts",
    "src/offscreen/index.ts",
    "src/options/index.ts",
    "src/popup/index.ts"
  ];

  const contentEntries = ["src/content/index.ts"];

  if (watchMode) {
    const moduleContext = await context({
      ...common,
      entryPoints: moduleEntries,
      format: "esm"
    });

    const contentContext = await context({
      ...common,
      entryPoints: contentEntries,
      format: "iife",
      globalName: "ClickbaitZapperContent"
    });

    await Promise.all([moduleContext.watch(), contentContext.watch()]);
    console.log("Watching for changes...");
    return;
  }

  await Promise.all([
    build({
      ...common,
      entryPoints: moduleEntries,
      format: "esm"
    }),
    build({
      ...common,
      entryPoints: contentEntries,
      format: "iife",
      globalName: "ClickbaitZapperContent"
    })
  ]);
}

resetDist();
copyStaticAssets();
await buildAll();
