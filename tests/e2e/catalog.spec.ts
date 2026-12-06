import sharp from "sharp";
import { expect, test } from "@playwright/test";

async function syntheticPhoto(color: string, name: string) {
  return {
    name,
    mimeType: "image/jpeg",
    buffer: await sharp({
      create: {
        width: 180,
        height: 120,
        channels: 3,
        background: color,
      },
    })
      .jpeg()
      .toBuffer(),
  };
}

test("manages a personal used product from dashboard through archive without signing in", async ({
  page,
}) => {
  test.setTimeout(60_000);

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "O que vamos vender hoje?" })).toBeVisible();

  await page.getByRole("link", { name: "Cadastrar produto" }).click();
  await page.getByLabel("Título").fill("Cadeira pessoal usada");
  await page
    .getByLabel("Descrição")
    .fill("Cadeira pessoal usada, firme, limpa e em bom estado de conservação.");
  await page.getByLabel("Estado do item").selectOption("GOOD");
  await page.getByLabel("Preço (R$)").fill("123,45");
  await page.getByLabel("Categoria").fill("Móveis");
  await page.getByLabel("Cidade ou região").fill("São Paulo - SP");
  await page.getByRole("button", { name: "Cadastrar produto" }).click();
  await expect(page.getByRole("status")).toContainText("Produto salvo");
  await page.getByRole("link", { name: "Abrir produto" }).click();

  const input = page.getByLabel("Adicionar foto");
  await input.setInputFiles(await syntheticPhoto("#b94c42", "vermelha.jpg"));
  await expect(page.getByRole("img", { name: "Foto 1 do produto" })).toBeVisible();
  await input.setInputFiles(await syntheticPhoto("#4269b9", "azul.jpg"));
  await expect(page.getByRole("img", { name: "Foto 2 do produto" })).toBeVisible();

  const firstSource = await page
    .getByRole("img", { name: "Foto 1 do produto" })
    .getAttribute("src");
  await page.getByRole("button", { name: "Mover foto 1 para a direita" }).click();
  const firstObjectPath = new URL(firstSource ?? "http://invalid").pathname;
  await expect
    .poll(async () => {
      const source = await page
        .getByRole("img", { name: "Foto 2 do produto" })
        .getAttribute("src");
      return new URL(source ?? "http://invalid").pathname;
    })
    .toBe(firstObjectPath);

  const productPath = new URL(page.url()).pathname;
  const photosResponse = await page.request.get(`/api${productPath}/photos`);
  expect(photosResponse.status()).toBe(200);
  expect(await photosResponse.json()).toHaveLength(2);

  await page.getByRole("button", { name: "Remover foto 2" }).click();
  await expect(page.getByRole("img", { name: "Foto 2 do produto" })).toHaveCount(0);

  await page.getByRole("link", { name: "Editar produto" }).click();
  await page.getByLabel("Título").fill("Cadeira pessoal usada e revisada");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByRole("status")).toContainText("Produto salvo");
  await page.getByRole("link", { name: "Abrir produto" }).click();
  await expect(
    page.getByRole("heading", { name: "Cadeira pessoal usada e revisada" }),
  ).toBeVisible();

  await page.goto("/");
  await expect(page.getByText("Rascunhos").locator("..")).toContainText("1");
  await page.getByRole("link", { name: "Cadeira pessoal usada e revisada" }).click();
  await page.getByRole("button", { name: "Arquivar produto" }).click();
  await expect(page).toHaveURL(/\/products$/);
  await expect(page.getByText("Nenhum produto cadastrado")).toBeVisible();
  await expect(page.getByText("Cadeira pessoal usada e revisada")).toHaveCount(0);
  expect(await page.context().cookies()).not.toContainEqual(
    expect.objectContaining({ name: "colaqui_session" }),
  );
});

test("removed sign-in pages and endpoints return 404", async ({ request }) => {
  for (const path of ["/login", "/setup"]) {
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
  }

  for (const action of ["setup", "login", "logout", "change-password"]) {
    const path = `/api/auth/${action}`;
    expect((await request.post(path, { maxRedirects: 0 })).status(), path).toBe(404);
  }
});
