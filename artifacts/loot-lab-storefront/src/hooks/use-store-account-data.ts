import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

const LOCAL_FAVORITES_KEY = "loot-lab-favorites";

export type OrderSnapshotItem = {
  name: string;
  price: number;
  quantity: number;
  customization: { text?: string; color?: string } | null;
  image: string;
};

export type SavedOrder = {
  id: string;
  orderRef: string;
  items: OrderSnapshotItem[];
  subtotal: number;
  area: string | null;
  deliveryMethod: string | null;
  paymentMethod: string | null;
  status: string;
  createdAt: string;
};

type ProductLinkRow = { id: string; slug: string };
type FavoriteRow = { product_id: string };
type OrderRow = {
  id: string;
  order_ref: string;
  items: unknown;
  subtotal: number | string;
  area: string | null;
  delivery_method: string | null;
  payment_method: string | null;
  status: string | null;
  created_at: string;
};

function readLocalFavorites(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(LOCAL_FAVORITES_KEY) ?? "[]");
    return Array.isArray(value)
      ? [...new Set(value.filter((id): id is string => typeof id === "string"))]
      : [];
  } catch {
    return [];
  }
}

function writeLocalFavorites(ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(LOCAL_FAVORITES_KEY, JSON.stringify(ids));
    else localStorage.removeItem(LOCAL_FAVORITES_KEY);
  } catch {
    // Favorites remain available in memory if this browser blocks local storage.
  }
}

function normalizeOrderItem(value: unknown): OrderSnapshotItem | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (
    typeof item.name !== "string" ||
    typeof item.price !== "number" ||
    typeof item.quantity !== "number" ||
    typeof item.image !== "string"
  ) return null;

  const customization = item.customization;
  return {
    name: item.name,
    price: item.price,
    quantity: item.quantity,
    customization:
      customization && typeof customization === "object"
        ? customization as OrderSnapshotItem["customization"]
        : null,
    image: item.image,
  };
}

function mapOrder(row: OrderRow): SavedOrder {
  const snapshot = Array.isArray(row.items)
    ? row.items.map(normalizeOrderItem).filter((item): item is OrderSnapshotItem => item !== null)
    : [];

  return {
    id: row.id,
    orderRef: row.order_ref,
    items: snapshot,
    subtotal: Number(row.subtotal),
    area: row.area,
    deliveryMethod: row.delivery_method,
    paymentMethod: row.payment_method,
    status: row.status || "Received",
    createdAt: row.created_at,
  };
}

export function useStoreAccountData(user: User | null, isAuthReady: boolean) {
  const [favoriteIds, setFavoriteIds] = useState<string[]>(readLocalFavorites);
  const [favoriteOwnerId, setFavoriteOwnerId] = useState<string | null>(null);
  const [favoritesLoading, setFavoritesLoading] = useState(false);
  const [favoritesError, setFavoritesError] = useState(false);
  const [orders, setOrders] = useState<SavedOrder[]>([]);
  const [ordersOwnerId, setOrdersOwnerId] = useState<string | null>(null);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const refreshAccountData = useCallback(() => {
    setRefreshKey((current) => current + 1);
  }, []);

  useEffect(() => {
    if (!isAuthReady) return;

    if (!user) {
      setFavoriteOwnerId(null);
      setFavoriteIds(readLocalFavorites());
      setFavoritesLoading(false);
      setFavoritesError(false);
      setOrders([]);
      setOrdersOwnerId(null);
      setOrdersLoading(false);
      setOrdersError(false);
      return;
    }

    let isCurrent = true;
    const userId = user.id;
    setFavoriteOwnerId(userId);
    setFavoriteIds([]);
    setFavoritesLoading(true);
    setFavoritesError(false);
    setOrders([]);
    setOrdersOwnerId(userId);
    setOrdersLoading(true);
    setOrdersError(false);

    async function loadAccountData() {
      let localFavorites = readLocalFavorites();
      let favoriteErrorOccurred = false;

      if (!supabase) {
        const error = new Error("The Supabase client is not configured.");
        console.error("[Supabase favorites error]", error);
        console.error("[Supabase orders error]", error);
        if (isCurrent) {
          setFavoriteIds(localFavorites);
          setFavoritesError(true);
          setFavoritesLoading(false);
          setOrdersError(true);
          setOrdersLoading(false);
        }
        return;
      }

      let productLinks: ProductLinkRow[] = [];
      try {
        const { data, error } = await supabase.from("products").select("id, slug");
        if (error) throw error;
        productLinks = (data ?? []) as ProductLinkRow[];

        if (localFavorites.length) {
          const productIdBySlug = new Map(productLinks.map((product) => [product.slug, product.id]));
          const migrationRows = localFavorites.flatMap((slug) => {
            const productId = productIdBySlug.get(slug);
            return productId ? [{ user_id: userId, product_id: productId }] : [];
          });
          const migratedSlugs = new Set(
            localFavorites.filter((slug) => productIdBySlug.has(slug)),
          );

          if (migrationRows.length) {
            // Favorites link to the current product row, so duplicates can be ignored safely.
            const { error: migrationError } = await supabase
              .from("favorites")
              .upsert(migrationRows, {
                onConflict: "user_id,product_id",
                ignoreDuplicates: true,
              });
            if (migrationError) throw migrationError;

            localFavorites = localFavorites.filter((slug) => !migratedSlugs.has(slug));
            writeLocalFavorites(localFavorites);
          }
        }
      } catch (error) {
        favoriteErrorOccurred = true;
        console.error("[Supabase favorites error]", error);
      }

      const productSlugById = new Map(productLinks.map((product) => [product.id, product.slug]));
      try {
        const { data, error } = await supabase
          .from("favorites")
          .select("product_id")
          .eq("user_id", userId);
        if (error) throw error;

        const favoriteRows = (data ?? []) as FavoriteRow[];
        const remoteFavorites = favoriteRows
          .map((favorite) => productSlugById.get(favorite.product_id))
          .filter((slug): slug is string => Boolean(slug));
        if (remoteFavorites.length !== favoriteRows.length) favoriteErrorOccurred = true;
        if (isCurrent) {
          setFavoriteIds([...new Set([...remoteFavorites, ...localFavorites])]);
          setFavoritesError(favoriteErrorOccurred);
        }
      } catch (error) {
        favoriteErrorOccurred = true;
        console.error("[Supabase favorites error]", error);
        if (isCurrent) {
          setFavoriteIds(localFavorites);
          setFavoritesError(true);
        }
      } finally {
        if (isCurrent) setFavoritesLoading(false);
      }

      try {
        const { data, error } = await supabase
          .from("orders")
          .select("id, order_ref, items, subtotal, area, delivery_method, payment_method, status, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false });
        if (error) throw error;
        if (isCurrent) setOrders(((data ?? []) as OrderRow[]).map(mapOrder));
      } catch (error) {
        console.error("[Supabase orders error]", error);
        if (isCurrent) setOrdersError(true);
      } finally {
        if (isCurrent) setOrdersLoading(false);
      }
    }

    void loadAccountData();
    return () => {
      isCurrent = false;
    };
  }, [isAuthReady, refreshKey, user?.id]);

  useEffect(() => {
    if (!isAuthReady || user || favoriteOwnerId !== null) return;
    writeLocalFavorites(favoriteIds);
  }, [favoriteIds, favoriteOwnerId, isAuthReady, user]);

  const visibleFavoriteIds = user
    ? favoriteOwnerId === user.id ? favoriteIds : []
    : favoriteOwnerId === null ? favoriteIds : [];

  return {
    favoriteIds: visibleFavoriteIds,
    setFavoriteIds,
    favoritesLoading,
    favoritesError,
    orders: user && ordersOwnerId === user.id ? orders : [],
    ordersLoading,
    ordersError,
    refreshAccountData,
  };
}
