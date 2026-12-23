import ProductForm from "../product-form";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <ProductForm sourceId={(await params).id} />;
}
