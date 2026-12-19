import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const svg = await readFile("public/favicon-monochrome.svg", "utf8");
await mkdir("public/icons", { recursive: true });
const browser = await chromium.launch();
try {
  await Promise.all(
    [
      { filename: "icon-192.png", size: 192 },
      { filename: "icon-512.png", size: 512 },
      { filename: "apple-touch-icon.png", size: 180 },
    ].map(async ({ filename, size }) => {
      const page = await browser.newPage({
        deviceScaleFactor: 1,
        viewport: { height: size, width: size },
      });
      await page.setContent(
        `<style>html,body{margin:0;width:100%;height:100%;background:#111}svg{display:block;width:100%;height:100%}</style>${svg}`
      );
      await page.screenshot({ path: `public/icons/${filename}` });
      await page.close();
    })
  );
} finally {
  await browser.close();
}
