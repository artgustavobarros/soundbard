import { createHash } from "node:crypto";
import { expect } from "@playwright/test";
import { emptyLibrary } from "../src/lib/model";
import { test, wav } from "./fixtures";

test.beforeEach(async ({ page }) => {
  const current = await (await page.request.get("/api/library")).json();
  const files = new FormData();
  const sounds = [
    { kind: "music", name: "Trilha calma", tags: ["Calmaria"] },
    { kind: "music", name: "Trilha tensa", tags: ["Tensão"] },
    { kind: "music", name: "Trilha sem tag", tags: [] },
    { kind: "ambience", name: "Chuva", tags: ["Chuva"] },
    { kind: "effect", name: "Porta", tags: [] },
  ].map((item, index) => {
    const file = wav(item.name, 220 + index * 40, 1);
    const id = createHash("sha256").update(file.buffer).digest("hex");
    files.append(
      "files",
      new Blob([new Uint8Array(file.buffer)], { type: file.mimeType }),
      id
    );
    return {
      ...item,
      duration: 1,
      id,
      loop: false,
      mime: file.mimeType,
      size: file.buffer.length,
      volume: 0.75,
    };
  });
  files.append(
    "library",
    JSON.stringify({
      ...emptyLibrary(),
      playlists: [
        {
          id: "calma",
          name: "Seleção calma",
          repeat: "off",
          shuffle: false,
          soundIds: [sounds[0].id],
        },
      ],
      revision: current.revision,
      sounds,
      tags: ["Sem uso", "Calmaria", "Tensão", "Chuva"],
    })
  );
  expect(
    (await page.request.put("/api/library", { multipart: files })).ok()
  ).toBe(true);
});

for (const width of [1440, 390]) {
  test(`mostra subtags apenas da categoria selecionada e filtra os pads em ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width });
    await page.goto("/");
    const types = page.getByRole("group", { name: "Filtrar por tipo" });
    const tags = page.getByRole("group", { name: "Filtrar por tag" });
    const pads = page.locator("[data-ceramic-pad-grid] [data-ceramic-module]");
    await expect(pads).toHaveCount(6);
    await expect(tags).toHaveCount(0);

    await types.getByRole("button", { exact: true, name: "Música" }).click();
    await expect(tags).toBeVisible();
    await expect(tags.getByRole("button")).toHaveText([
      "Todas",
      "Calmaria",
      "Tensão",
    ]);
    await expect(pads).toHaveCount(4);
    await tags.getByRole("button", { exact: true, name: "Calmaria" }).click();
    await expect(pads).toHaveCount(2);
    await expect(
      page.getByRole("button", { exact: true, name: "Tocar Trilha calma" })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { exact: true, name: "Tocar Seleção calma" })
    ).toBeVisible();
    await tags.getByRole("button", { exact: true, name: "Tensão" }).click();
    await expect(pads).toHaveCount(1);
    await expect(
      tags.getByRole("button", { exact: true, name: "Tensão" })
    ).toHaveAttribute("aria-pressed", "true");
    await tags.getByRole("button", { exact: true, name: "Todas" }).click();
    await expect(pads).toHaveCount(4);
    await tags.getByRole("button", { exact: true, name: "Calmaria" }).click();
    await types.getByRole("button", { exact: true, name: "Ambiente" }).click();
    await expect(tags.getByRole("button")).toHaveText(["Todas", "Chuva"]);
    await expect(
      tags.getByRole("button", { exact: true, name: "Todas" })
    ).toHaveAttribute("aria-pressed", "true");
    await expect(pads).toHaveCount(1);

    await types.getByRole("button", { exact: true, name: "Efeitos" }).click();
    await expect(tags).toHaveCount(0);
    await expect(pads).toHaveCount(1);
    await types.getByRole("button", { exact: true, name: "Música" }).click();
    await tags.getByRole("button", { exact: true, name: "Tensão" }).click();
    await types.getByRole("button", { exact: true, name: "Todos" }).click();
    await expect(tags).toHaveCount(0);
    await expect(pads).toHaveCount(6);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      )
    ).toBe(false);
    expect(await page.pageErrors()).toEqual([]);
  });
}

test("uma subtag longa não alarga a página no celular", async ({ page }) => {
  const library = await (await page.request.get("/api/library")).json();
  const longTag = "a".repeat(60);
  library.sounds[0].tags = [longTag];
  expect(
    (
      await page.request.put("/api/library", {
        multipart: { library: JSON.stringify(library) },
      })
    ).ok()
  ).toBe(true);
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/");
  await page
    .getByRole("group", { name: "Filtrar por tipo" })
    .getByRole("button", { exact: true, name: "Música" })
    .click();
  const tag = page
    .getByRole("group", { name: "Filtrar por tag" })
    .getByRole("button", { exact: true, name: longTag });
  await expect(tag).toBeVisible();
  await expect(tag).toBeInViewport({ ratio: 1 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    )
  ).toBe(false);
  await tag.focus();
  await page.keyboard.press("Space");
  await expect(tag).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-ceramic-module]")).toHaveCount(2);
});

for (const width of [1440, 390]) {
  test(`filtra pads tocando e com loop habilitado em ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width });
    await page.goto("/");
    const filters = page.getByRole("group", { name: "Filtrar por tipo" });
    const pads = page.locator("[data-ceramic-pad-grid] [data-ceramic-module]");
    await expect(pads).toHaveCount(6);
    await page
      .getByRole("switch", { exact: true, name: "Loop de Trilha calma" })
      .click();
    await filters.getByRole("button", { exact: true, name: "Em loop" }).click();
    await expect(pads).toHaveCount(1);
    await expect(
      page.getByRole("button", { exact: true, name: "Tocar Trilha calma" })
    ).toBeVisible();
    await page
      .getByRole("button", { exact: true, name: "Tocar Trilha calma" })
      .click();
    await expect(
      page.getByRole("button", { exact: true, name: "Pausar Trilha calma" })
    ).toBeVisible();
    await filters.getByRole("button", { exact: true, name: "Tocando" }).click();
    await expect(pads).toHaveCount(1);
    await page
      .getByRole("button", { exact: true, name: "Pausar Trilha calma" })
      .click();
    await expect(pads).toHaveCount(0);
    await filters.getByRole("button", { exact: true, name: "Em loop" }).click();
    await expect(pads).toHaveCount(1);
    await page
      .getByRole("switch", { exact: true, name: "Loop de Trilha calma" })
      .click();
    await expect(pads).toHaveCount(0);
    await filters.getByRole("button", { exact: true, name: "Todos" }).click();
    await expect(pads).toHaveCount(6);
    await filters.getByRole("button", { exact: true, name: "Música" }).click();
    await page
      .getByRole("group", { name: "Filtrar por tag" })
      .getByRole("button", { exact: true, name: "Calmaria" })
      .click();
    await expect(pads).toHaveCount(2);
    await filters.getByRole("button", { exact: true, name: "Tocando" }).click();
    await expect(pads).toHaveCount(0);
    await filters.getByRole("button", { exact: true, name: "Tocando" }).click();
    await expect(pads).toHaveCount(6);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth
      )
    ).toBe(false);
    expect(await page.pageErrors()).toEqual([]);
  });
}

test("remove do filtro Tocando um efeito que terminou naturalmente", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { exact: true, name: "Tocar Porta" }).click();
  await page
    .getByRole("group", { name: "Filtrar por tipo" })
    .getByRole("button", { exact: true, name: "Tocando" })
    .click();
  await expect(page.locator("[data-ceramic-module]")).toHaveCount(1);
  await expect(page.locator("[data-ceramic-module]")).toHaveCount(0);
});
