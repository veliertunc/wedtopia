import ProductForm from "../product-form";

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<{ copy?: string | string[] }>;
}) {
  const { copy } = await searchParams;
  return (
    <ProductForm sourceId={typeof copy === "string" ? copy : undefined} copy />
  );
}
