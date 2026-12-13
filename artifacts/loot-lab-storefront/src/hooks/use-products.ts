import { useEffect, useState } from "react";
import { products as savedProducts, type Product } from "../products.js";
import { supabase } from "../lib/supabase";

type CatalogRow = {
  id: string;
  slug: string;
  name: string;
  category: Product["category"];
  badge: Product["badge"] | null;
  customizable: boolean | null;
  price: number | string;
  description: string | null;
  image_front: string | null;
  image_angle: string | null;
};

type CatalogStatus = "loading" | "success" | "error";

function mapCatalogRow(row: CatalogRow): Product {
  if (!row.slug || !row.name) {
    throw new Error("A product row is missing its slug or name.");
  }
  if (row.category !== "Anime" && row.category !== "Gaming") {
    throw new Error(`Product "${row.slug}" has an unsupported category.`);
  }

  const price = Number(row.price);
  if (!Number.isFinite(price)) {
    throw new Error(`Product "${row.slug}" has an invalid price.`);
  }

  // Keep slugs as UI IDs so cart lines stay stable, and retain the database ID for linked favorites.
  return {
    id: row.slug,
    databaseId: row.id,
    name: row.name,
    category: row.category,
    customizable: row.customizable ?? false,
    badge: row.badge ?? undefined,
    price,
    description: row.description ?? "",
    images: [
      row.image_front || `/images/products/${row.slug}-front.webp`,
      row.image_angle || `/images/products/${row.slug}-angle.webp`,
    ],
  };
}

export function useProducts() {
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<CatalogStatus>("loading");
  const [showLoading, setShowLoading] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let isCurrentRequest = true;
    const controller = new AbortController();

    setStatus("loading");
    setShowLoading(false);

    // Show the mascot only when the request lasts more than 300 ms.
    const loadingTimer = window.setTimeout(() => {
      if (isCurrentRequest) setShowLoading(true);
    }, 300);

    // Stop waiting after eight seconds so the saved catalog can be shown.
    const timeoutTimer = window.setTimeout(() => controller.abort(), 8000);

    async function fetchProducts() {
      try {
        if (!supabase) {
          throw new Error("The Supabase client is not configured.");
        }

        const { data, error } = await supabase
          .from("products")
          .select(
            "id, slug, name, category, badge, customizable, price, description, image_front, image_angle",
          )
          .order("created_at", { ascending: true })
          .abortSignal(controller.signal);

        if (error) throw error;
        if (!data) throw new Error("Supabase returned no product data.");

        // Successful requests replace the saved catalog with live database rows.
        if (isCurrentRequest) {
          setLiveProducts((data as unknown as CatalogRow[]).map(mapCatalogRow));
          setStatus("success");
        }
      } catch (error) {
        // Failed requests use the saved catalog and log the original error.
        if (isCurrentRequest) {
          console.error("[Supabase products error]", error);
          setStatus("error");
        }
      } finally {
        window.clearTimeout(loadingTimer);
        window.clearTimeout(timeoutTimer);
        if (isCurrentRequest) setShowLoading(false);
      }
    }

    void fetchProducts();

    return () => {
      isCurrentRequest = false;
      controller.abort();
      window.clearTimeout(loadingTimer);
      window.clearTimeout(timeoutTimer);
    };
  }, [retryKey]);

  const retry = () => setRetryKey((current) => current + 1);
  const catalogProducts = status === "error" ? savedProducts : liveProducts;
  const nameplateProduct =
    catalogProducts.find((product) => product.id === "custom-gamer-nameplate") ??
    savedProducts.find((product) => product.id === "custom-gamer-nameplate")!;

  return {
    products: catalogProducts,
    nameplateProduct,
    status,
    showLoading: status === "loading" && showLoading,
    retry,
  };
}
