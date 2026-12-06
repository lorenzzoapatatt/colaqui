import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import ProductsPage from "@/app/(app)/products/page";
import HomePage from "@/app/page";

vi.mock("next/server", () => ({
  connection: async () => {},
}));

vi.mock("@/modules/dashboard/application/get-catalog-dashboard", () => ({
  getCatalogDashboard: async () => ({
    counts: { DRAFT: 0, READY: 0, LISTED: 0, RESERVED: 0, SOLD: 0 },
    recentProducts: [],
  }),
}));

vi.mock("@/modules/products/application/list-products", () => ({
  listProducts: async () => ({ items: [], nextCursor: null }),
}));

describe("catalog pages without a browser session", () => {
  it("renders the dashboard and its catalog link", async () => {
    render(await HomePage());

    expect(screen.getByRole("heading", { name: "O que vamos vender hoje?" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Produtos" })).toHaveAttribute("href", "/products");
  });

  it("renders the empty catalog and its product creation link", async () => {
    render(await ProductsPage());

    expect(screen.getByRole("heading", { name: "Nenhum produto cadastrado" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Cadastrar primeiro produto" })).toHaveAttribute(
      "href",
      "/products/new",
    );
  });
});
