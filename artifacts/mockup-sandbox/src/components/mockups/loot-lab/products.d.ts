export type ProductCategory = "Anime" | "Gaming";

export type Product = {
  id: string;
  name: string;
  category: ProductCategory;
  customizable: boolean;
  badge?: "3D Printed" | "Customizable";
  price: number;
  description: string;
  images: [string, string];
};

export const products: Product[];
