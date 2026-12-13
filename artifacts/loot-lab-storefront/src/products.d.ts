export type Product = {
  id: string;
  databaseId?: string;
  name: string;
  category: "Anime" | "Gaming";
  customizable: boolean;
  badge?: "3D Printed" | "Customizable";
  price: number;
  description: string;
  images: [string, string];
};

export const products: Product[];
