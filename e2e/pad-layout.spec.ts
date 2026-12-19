import { createHash } from "node:crypto";
import { expect } from "@playwright/test";
import { emptyLibrary } from "../src/lib/model";
import { test, wav } from "./fixtures";

test.beforeEach(async ({ page }) => {
  const current = await (await page.request.get("/api/library")).json();
  const files = new FormData();
  const sounds = Array.from({ length: 24 }, (_, index) => {
    const file = wav(`Trilha ${index + 1}`, 220 + index * 10, 1);
    const id = createHash("sha256").update(file.buffer).digest("hex");
    files.append(
      "files",
      new Blob([new Uint8Array(file.buffer)], { type: file.mimeType }),
      id
    );
    return {
      duration: 1,
      id,
      kind: "music",
      loop: false,
      mime: file.mimeType,
      name: file.name.replace(".wav", ""),
      size: file.buffer.length,
      tags: [],
      volume: 0.75,
    };
  });
  files.append(
    "library",
    JSON.stringify({ ...emptyLibrary(), revision: current.revision, sounds })
  );
  const saved = await page.request.put("/api/library", { multipart: files });
  expect(saved.ok()).toBe(true);
});

for (const width of [1440, 1920]) {
  test(`a mesa mantém quatro colunas em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ height: 900, width });
    await page.goto("/");
    const modules = page.locator(
      "[data-ceramic-pad-grid] [data-ceramic-module]"
    );
    await expect(modules).toHaveCount(24);
    const positions = await modules.evaluateAll((elements) =>
      elements.map((element) => {
        const { left, top } = element.getBoundingClientRect();
        return { left, top };
      })
    );
    expect(new Set(positions.map(({ left }) => left)).size).toBe(4);
    expect(new Set(positions.slice(0, 4).map(({ top }) => top)).size).toBe(1);
    expect(positions[4].top).toBeGreaterThan(positions[0].top);
  });
}

for (const width of [1024, 1180, 1280, 1366]) {
  test(`o tablet deitado mostra cinco colunas sem cortar pads em ${width}px`, async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      hasTouch: true,
      viewport: { height: 768, width },
    });
    try {
      const page = await context.newPage();
      await page.goto("/");
      const modules = page.locator(
        "[data-ceramic-pad-grid] [data-ceramic-module]"
      );
      await expect(modules).toHaveCount(24);
      const positions = await modules.evaluateAll((elements) =>
        elements.map((element) => {
          const { left, top, right } = element.getBoundingClientRect();
          return { left, right, top };
        })
      );
      expect(new Set(positions.map(({ left }) => left)).size).toBe(5);
      expect(new Set(positions.slice(0, 5).map(({ top }) => top)).size).toBe(1);
      expect(positions[5].top).toBeGreaterThan(positions[0].top);
      expect(
        await page
          .locator("[data-ceramic-pad-grid]")
          .evaluate((grid) => grid.scrollWidth <= grid.clientWidth)
      ).toBe(true);
      expect(
        positions.every(({ left, right }) => left >= 0 && right <= width)
      ).toBe(true);
      await page.setViewportSize({ height: width, width: 768 });
      expect(
        await modules.evaluateAll(
          (elements) =>
            new Set(
              elements.map((element) => element.getBoundingClientRect().left)
            ).size
        )
      ).toBe(3);
      expect(await page.pageErrors()).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

for (const viewport of [
  { height: 900, ratio: 1, visibleIndex: 10, width: 1440 },
  { height: 600, ratio: 1, visibleIndex: 0, width: 1366 },
  { height: 320, ratio: 0.1, visibleIndex: 0, width: 568 },
]) {
  test(`a grade quebra linhas e permite rolar todos os pads em ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const modules = page.locator(
      "[data-ceramic-pad-grid] [data-ceramic-module]"
    );
    await expect(modules).toHaveCount(24);
    const first = await modules.first().boundingBox();
    const second = await modules.nth(1).boundingBox();
    if (!(first && second)) {
      throw new Error("Pads sem posição visível");
    }
    expect(second.x).toBeGreaterThan(first.x);
    expect(second.y).toBeCloseTo(first.y, 0);
    await expect(modules.nth(viewport.visibleIndex)).toBeInViewport({
      ratio: viewport.ratio,
    });
    await modules.last().scrollIntoViewIfNeeded();
    await expect(modules.last()).toBeInViewport({ ratio: 0.1 });
    expect(
      await page
        .locator("[data-ceramic-pad-grid]")
        .evaluate((grid) => grid.scrollWidth <= grid.clientWidth)
    ).toBe(true);
    await expect(
      page.getByRole("region", { exact: true, name: "Controles do pad" })
    ).toBeInViewport({ ratio: 1 });
    expect(await page.pageErrors()).toEqual([]);
  });
}

for (const { count, width } of [
  { count: 1, width: 1440 },
  { count: 3, width: 1440 },
  { count: 6, width: 1440 },
  { count: 3, width: 390 },
]) {
  test(`${count} pads ficam juntos à esquerda em ${width}px`, async ({
    page,
  }) => {
    const library = await (await page.request.get("/api/library")).json();
    library.sounds = library.sounds.slice(0, count);
    expect(
      (
        await page.request.put("/api/library", {
          multipart: { library: JSON.stringify(library) },
        })
      ).ok()
    ).toBe(true);
    await page.setViewportSize({ height: 900, width });
    await page.goto("/");
    const modules = page.locator(
      "[data-ceramic-pad-grid] [data-ceramic-module]"
    );
    await expect(modules).toHaveCount(count);
    const tops = await modules.evaluateAll((elements) =>
      elements.slice(0, 2).map((element) => element.getBoundingClientRect().top)
    );
    expect(tops.every((top) => Math.abs(top - tops[0]) < 1)).toBe(true);
    await expect
      .poll(() =>
        modules.evaluateAll((elements) => {
          const grid = elements[0].parentElement?.getBoundingClientRect();
          return grid
            ? Math.abs(elements[0].getBoundingClientRect().left - grid.left)
            : Number.POSITIVE_INFINITY;
        })
      )
      .toBeLessThan(1);
    const columns = await modules.evaluateAll((elements) => {
      const positions = new Map<number, number>();
      for (const element of elements) {
        const { left, width: moduleWidth } = element.getBoundingClientRect();
        positions.set(left, moduleWidth);
      }
      return [...positions.entries()].sort(([left], [right]) => left - right);
    });
    for (let index = 1; index < columns.length; index += 1) {
      const [previousLeft, previousWidth] = columns[index - 1];
      expect(columns[index][0] - previousLeft - previousWidth).toBeCloseTo(
        21,
        0
      );
    }
    expect(await page.pageErrors()).toEqual([]);
  });
}

test("em tela baixa o card em arraste mantém o tamanho do pad", async ({
  page,
}) => {
  await page.setViewportSize({ height: 320, width: 568 });
  await page.goto("/");
  const module = page.locator("[data-ceramic-pad-grid] [data-ceramic-module]");
  const original = await module.first().boundingBox();
  const handle = await page
    .locator("[data-ceramic-pad-grid] [data-pad-drag-handle]")
    .first()
    .boundingBox();
  if (!(original && handle)) {
    throw new Error("Pad sem posição visível");
  }
  await page.mouse.move(
    handle.x + handle.width / 2,
    handle.y + handle.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(handle.x + 40, handle.y + handle.height / 2, {
    steps: 5,
  });
  const lifted = await page.locator('[data-lifted="true"]').boundingBox();
  await page.screenshot({ path: ".qa/pwa-fix/drag-short.png" });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect(lifted?.width).toBeGreaterThan(original.width * 0.9);
  expect(lifted?.width).toBeLessThan(original.width * 1.1);
  expect(lifted?.height).toBeLessThanOrEqual(original.height * 1.15);
});
