import { expect, test } from "@playwright/test";

const loginUrl = /\/entrar$/u;
const deskUrl = /\/$/u;

test("mostra e oculta a senha sem apagar o valor nem enviar o formulário", async ({
  page,
}) => {
  const loginRequests: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/api/login")) {
      loginRequests.push(request.url());
    }
  });
  await page.goto("/entrar");
  const password = page.getByLabel("Senha", { exact: true });
  await password.fill("senha-de-exemplo");
  await expect(password).toHaveAttribute("type", "password");
  await page
    .getByRole("button", { exact: true, name: "Mostrar senha" })
    .click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("senha-de-exemplo");
  const hide = page.getByRole("button", { exact: true, name: "Ocultar senha" });
  await expect(hide).toHaveAttribute("aria-pressed", "true");
  await hide.focus();
  await page.keyboard.press("Space");
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toHaveValue("senha-de-exemplo");
  await expect(page).toHaveURL(loginUrl);
  expect(loginRequests).toEqual([]);
});

test("oferece manifesto e ícones instaláveis antes do login", async ({
  page,
  request,
}) => {
  await page.goto("/entrar");
  const manifestLink = page.locator('link[rel="manifest"]');
  await expect(manifestLink).toHaveAttribute("href", "/manifest.webmanifest");
  const response = await request.get("/manifest.webmanifest");
  expect(response.status()).toBe(200);
  const manifest = await response.json();
  expect(manifest).toMatchObject({
    background_color: "#f8f8f8",
    display: "standalone",
    id: "/",
    name: "Soundbard",
    scope: "/",
    start_url: "/",
    theme_color: "#f8f8f8",
  });
  for (const size of [192, 512]) {
    expect(manifest.icons).toContainEqual(
      expect.objectContaining({ sizes: `${size}x${size}`, type: "image/png" })
    );
  }
  await Promise.all(
    manifest.icons.map(async (icon: { sizes: string; src: string }) => {
      const image = await request.get(icon.src);
      expect(image.status()).toBe(200);
      expect(image.headers()["content-type"]).toContain("image/png");
      const bytes = await image.body();
      const [width, height] = icon.sizes.split("x").map(Number);
      expect(bytes.readUInt32BE(16)).toBe(width);
      expect(bytes.readUInt32BE(20)).toBe(height);
    })
  );
  const appleIcon = await request.get("/icons/apple-touch-icon.png");
  expect(appleIcon.status()).toBe(200);
  expect((await appleIcon.body()).readUInt32BE(16)).toBe(180);
  expect((await request.get("/api/library")).status()).toBe(401);
  const session = await page.context().newCDPSession(page);
  const recognized = await session.send("Page.getAppManifest");
  expect(recognized.errors).toEqual([]);
  if (!recognized.data) {
    throw new Error("O navegador não recebeu o manifesto do aplicativo.");
  }
  expect(JSON.parse(recognized.data)).toMatchObject({ display: "standalone" });
  await session.detach();
});

test("pede só senha, protege dados e mantém sessão após recarregar", async ({
  page,
  request,
}) => {
  expect((await request.get("/api/library")).status()).toBe(401);
  await page.goto("/");
  await expect(page).toHaveURL(loginUrl);
  await expect(page.getByRole("heading", { name: "Soundbard" })).toBeVisible();
  await expect(page.getByLabel("Senha", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Usuário")).toHaveCount(0);
  await page.getByLabel("Senha", { exact: true }).fill("incorreta");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "Senha incorreta. Tente novamente."
  );
  await page
    .getByLabel("Senha", { exact: true })
    .fill("senha-de-teste-do-e2e-longa");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(deskUrl);
  await expect(
    page.getByRole("region", { name: "Pads de Todos os pads" })
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("region", { name: "Pads de Todos os pads" })
  ).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const session = await page.context().newCDPSession(page);
  const installability = await session.send("Page.getInstallabilityErrors");
  expect(installability.installabilityErrors).toEqual([]);
  await session.detach();
  const cookies = await page.context().cookies();
  expect(
    cookies.find((cookie) => cookie.name === "soundbard_session")?.httpOnly
  ).toBe(true);
});

test("a página de senha cabe no celular", async ({ page }) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/entrar");
  await expect(page.getByLabel("Senha", { exact: true })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(overflow).toBe(false);
});
