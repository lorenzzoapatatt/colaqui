import { ProductForm } from "@/components/products/product-form";
import { getProduct } from "@/modules/products/application/get-product";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const product = await getProduct((await params).productId);
  return (
    <main className="app-shell app-shell--narrow">
      <header className="page-header">
        <div>
          <p className="eyebrow">Editar item</p>
          <h1>{product.title}</h1>
        </div>
      </header>
      <ProductForm mode="edit" product={product} />
    </main>
  );
}
