import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

const GUEST_CART_KEY = "loot-lab-cart";

export type CartLine = {
  productId: string;
  quantity: number;
  customText?: string;
  color?: string;
};

type CartMode = "guest" | "loading" | "account" | "fallback";
type CartRow = { items: unknown };

function normalizeCart(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const item = entry as Record<string, unknown>;
    if (
      typeof item.productId !== "string" ||
      !item.productId ||
      typeof item.quantity !== "number" ||
      !Number.isFinite(item.quantity) ||
      item.quantity < 1
    ) return [];
    const customText = typeof item.customText === "string" ? item.customText.trim() || undefined : undefined;
    return [{
      productId: item.productId,
      quantity: Math.floor(item.quantity),
      customText,
      color: typeof item.color === "string" ? item.color || undefined : undefined,
    }];
  });
}

function readGuestCart(): CartLine[] {
  try {
    return normalizeCart(JSON.parse(localStorage.getItem(GUEST_CART_KEY) ?? "[]"));
  } catch {
    return [];
  }
}

function writeGuestCart(items: CartLine[]) {
  try {
    if (items.length) localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
    else localStorage.removeItem(GUEST_CART_KEY);
  } catch {
    // The in-memory cart still works if this browser blocks local storage.
  }
}

function cartKey(item: CartLine) {
  return JSON.stringify([item.productId, item.customText ?? "", item.color ?? ""]);
}

function mergeCarts(first: CartLine[], second: CartLine[]): CartLine[] {
  const merged = new Map<string, CartLine>();
  for (const item of [...normalizeCart(first), ...normalizeCart(second)]) {
    const key = cartKey(item);
    const existing = merged.get(key);
    merged.set(key, existing ? { ...existing, quantity: existing.quantity + item.quantity } : item);
  }
  return [...merged.values()];
}

function cartSignature(items: CartLine[]) {
  return JSON.stringify(items);
}

function reconcileCarts(base: CartLine[], local: CartLine[], remote: CartLine[]): CartLine[] {
  const baseByKey = new Map(normalizeCart(base).map((item) => [cartKey(item), item]));
  const localByKey = new Map(normalizeCart(local).map((item) => [cartKey(item), item]));
  const remoteByKey = new Map(normalizeCart(remote).map((item) => [cartKey(item), item]));
  const result = new Map<string, CartLine>();
  const allKeys = new Set([...baseByKey.keys(), ...localByKey.keys(), ...remoteByKey.keys()]);

  for (const key of allKeys) {
    const before = baseByKey.get(key);
    const localItem = localByKey.get(key);
    const remoteItem = remoteByKey.get(key);
    const baseQuantity = before?.quantity ?? 0;
    const localQuantity = localItem?.quantity ?? 0;
    const remoteQuantity = remoteItem?.quantity ?? 0;
    const localChanged = localQuantity !== baseQuantity;
    const remoteChanged = remoteQuantity !== baseQuantity;
    const quantity = localChanged && remoteChanged
      ? Math.max(0, localQuantity + remoteQuantity - baseQuantity)
      : localChanged
        ? localQuantity
        : remoteQuantity;
    const source = localChanged ? localItem ?? remoteItem : remoteItem ?? localItem;
    if (source && quantity > 0) result.set(key, { ...source, quantity });
  }
  return [...result.values()];
}

function rememberSignature(signatures: Map<string, number>, signature: string) {
  const now = Date.now();
  for (const [savedSignature, expiresAt] of signatures) {
    if (expiresAt <= now) signatures.delete(savedSignature);
  }
  signatures.set(signature, now + 10_000);
  if (signatures.size > 20) signatures.delete(signatures.keys().next().value as string);
}

function isRecentSignature(signatures: Map<string, number>, signature: string) {
  const expiresAt = signatures.get(signature);
  if (!expiresAt) return false;
  if (expiresAt <= Date.now()) {
    signatures.delete(signature);
    return false;
  }
  return true;
}

export function useCart(user: User | null, isAuthReady: boolean): {
  cart: CartLine[];
  setCart: Dispatch<SetStateAction<CartLine[]>>;
  flushAccountCart: () => Promise<boolean>;
  clearAfterPurchase: () => Promise<boolean>;
  clearForLogout: () => void;
} {
  const [storedCart, setStoredCart] = useState<CartLine[]>(readGuestCart);
  const [mode, setMode] = useState<CartMode>("guest");
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const cartRef = useRef(storedCart);
  const baseCartRef = useRef<CartLine[]>([]);
  const lastSavedRef = useRef<string | null>(null);
  const localWriteSignaturesRef = useRef(new Map<string, number>());
  const accountLoadRef = useRef<{ userId: string; promise: Promise<CartLine[]> } | null>(null);
  const refreshInFlightRef = useRef(false);

  useEffect(() => {
    cartRef.current = storedCart;
  }, [storedCart]);

  useEffect(() => {
    if (!isAuthReady) return;
    let active = true;

    if (!user) {
      setOwnerId(null);
      setMode("guest");
      setStoredCart(readGuestCart());
      baseCartRef.current = [];
      lastSavedRef.current = null;
      localWriteSignaturesRef.current.clear();
      accountLoadRef.current = null;
      return () => { active = false; };
    }

    // Guests keep a device-only cart. Signed-in carts move to the user's Supabase row.
    const userId = user.id;
    const client = supabase;
    const guestCart = readGuestCart();
    setMode("loading");
    setOwnerId(null);
    setStoredCart([]);
    baseCartRef.current = [];
    lastSavedRef.current = null;
    localWriteSignaturesRef.current.clear();

    let loadPromise =
      accountLoadRef.current?.userId === userId ? accountLoadRef.current.promise : null;
    if (!loadPromise) {
      loadPromise = (async () => {
        if (!client) throw new Error("The Supabase client is not configured.");
        const { data, error } = await client
          .from("carts")
          .select("items")
          .eq("user_id", userId)
          .maybeSingle();
        if (error) throw error;

        const accountCart = normalizeCart((data as CartRow | null)?.items);
        const mergedCart = mergeCarts(accountCart, guestCart);
        const { error: saveError } = await client
          .from("carts")
          .upsert(
            { user_id: userId, items: mergedCart, updated_at: new Date().toISOString() },
            { onConflict: "user_id" },
          );
        if (saveError) throw saveError;
        return mergedCart;
      })();
      accountLoadRef.current = { userId, promise: loadPromise };
    }

    void loadPromise.then((mergedCart) => {
      if (!active) return;
      const signature = cartSignature(mergedCart);
      // Merge matching products/customizations by quantity, then clear the device copy.
      writeGuestCart([]);
      baseCartRef.current = mergedCart;
      lastSavedRef.current = `${userId}:${signature}`;
      rememberSignature(localWriteSignaturesRef.current, signature);
      setStoredCart(mergedCart);
      setOwnerId(userId);
      setMode("account");
    }).catch((error: unknown) => {
      if (!active) return;
      console.error("[Supabase cart error]", error);
      setStoredCart(guestCart);
      setOwnerId(userId);
      setMode("fallback");
      accountLoadRef.current = null;
    });
    return () => { active = false; };
  }, [isAuthReady, user?.id]);

  useEffect(() => {
    const client = supabase;
    if (!user || mode !== "account" || ownerId !== user.id || !client) return;
    const userId = user.id;
    const signature = cartSignature(storedCart);
    const ownerSignature = `${userId}:${signature}`;
    if (lastSavedRef.current === ownerSignature) return;

    let active = true;
    const timer = window.setTimeout(async () => {
      rememberSignature(localWriteSignaturesRef.current, signature);
      try {
        const { error } = await client
          .from("carts")
          .upsert(
            { user_id: userId, items: storedCart, updated_at: new Date().toISOString() },
            { onConflict: "user_id" },
          );
        if (error) throw error;
        if (!active) return;
        baseCartRef.current = storedCart;
        lastSavedRef.current = ownerSignature;
      } catch (error) {
        console.error("[Supabase cart error]", error);
      }
    }, 500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [mode, ownerId, storedCart, user?.id]);

  useEffect(() => {
    const client = supabase;
    if (!user || mode !== "account" || ownerId !== user.id || !client) return;
    const userId = user.id;
    let active = true;
    let recoveryTimer: number | undefined;
    const applyRemoteCart = (value: unknown) => {
      const remoteCart = normalizeCart(value);
      const signature = cartSignature(remoteCart);
      if (isRecentSignature(localWriteSignaturesRef.current, signature)) return;

      const reconciledCart = reconcileCarts(baseCartRef.current, cartRef.current, remoteCart);
      baseCartRef.current = remoteCart;
      lastSavedRef.current = `${userId}:${signature}`;
      setStoredCart(reconciledCart);
    };
    const refreshFromAccount = async () => {
      if (refreshInFlightRef.current) return;
      refreshInFlightRef.current = true;
      try {
        const { data, error } = await client
          .from("carts")
          .select("items")
          .eq("user_id", userId)
          .maybeSingle();
        if (error) throw error;
        if (active) applyRemoteCart((data as CartRow | null)?.items);
      } catch (error) {
        console.error("[Supabase cart error]", error);
      } finally {
        refreshInFlightRef.current = false;
      }
    };
    const channel = client
      .channel(`cart-sync:${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "carts", filter: `user_id=eq.${userId}` },
        (payload) => {
          applyRemoteCart((payload.new as CartRow | null)?.items);
        },
      )
      .subscribe((status, error) => {
        if (!active) return;
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("[Supabase cart realtime error]", error ?? status);
          if (recoveryTimer === undefined) {
            recoveryTimer = window.setTimeout(() => {
              recoveryTimer = undefined;
              void refreshFromAccount();
            }, 2000);
          }
        }
      });
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void refreshFromAccount();
    };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      if (recoveryTimer !== undefined) window.clearTimeout(recoveryTimer);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      void client.removeChannel(channel);
    };
  }, [mode, ownerId, user?.id]);

  useEffect(() => {
    if (user && mode === "fallback" && ownerId === user.id) {
      // Keep the device copy if the account cart could not be loaded.
      writeGuestCart(storedCart);
    } else if (!user && mode === "guest") {
      writeGuestCart(storedCart);
    }
  }, [mode, ownerId, storedCart, user?.id]);

  async function flushAccountCart() {
    const client = supabase;
    if (!user || mode !== "account" || ownerId !== user.id || !client) return false;
    const userId = user.id;
    const cartSnapshot = cartRef.current;
    const signature = cartSignature(cartSnapshot);
    const ownerSignature = `${userId}:${signature}`;
    if (lastSavedRef.current === ownerSignature) return true;

    rememberSignature(localWriteSignaturesRef.current, signature);
    try {
      const { error } = await client
        .from("carts")
        .upsert(
          { user_id: userId, items: cartSnapshot, updated_at: new Date().toISOString() },
          { onConflict: "user_id" },
        );
      if (error) throw error;
      baseCartRef.current = cartSnapshot;
      lastSavedRef.current = ownerSignature;
      return true;
    } catch (error) {
      console.error("[Supabase cart error]", error);
      return false;
    }
  }

  async function clearAfterPurchase() {
    const userId = user?.id;
    if (!userId) {
      writeGuestCart([]);
      cartRef.current = [];
      baseCartRef.current = [];
      setStoredCart([]);
      return true;
    }

    const pendingLoad =
      accountLoadRef.current?.userId === userId
        ? accountLoadRef.current.promise
        : null;
    if (pendingLoad) {
      try {
        await pendingLoad;
      } catch {
        // Still attempt to clear the account cart after a failed initial read.
      }
    }

    if (!supabase) {
      writeGuestCart([]);
      cartRef.current = [];
      baseCartRef.current = [];
      setStoredCart([]);
      return false;
    }
    try {
      const { error } = await supabase
        .from("carts")
        .upsert(
          { user_id: userId, items: [], updated_at: new Date().toISOString() },
          { onConflict: "user_id" },
        );
      if (error) throw error;
      writeGuestCart([]);
      cartRef.current = [];
      baseCartRef.current = [];
      lastSavedRef.current = `${userId}:${cartSignature([])}`;
      rememberSignature(localWriteSignaturesRef.current, cartSignature([]));
      setStoredCart([]);
      setOwnerId(userId);
      setMode("account");
      return true;
    } catch (error) {
      console.error("[Supabase cart clear error]", error);
      cartRef.current = [];
      baseCartRef.current = [];
      setStoredCart([]);
      return false;
    }
  }

  function clearForLogout() {
    writeGuestCart([]);
    setStoredCart([]);
    setOwnerId(null);
    setMode("guest");
    baseCartRef.current = [];
    lastSavedRef.current = null;
    localWriteSignaturesRef.current.clear();
  }

  const cart =
    !user && mode === "guest"
      ? storedCart
      : user && ownerId === user.id && (mode === "account" || mode === "fallback")
        ? storedCart
        : [];

  return {
    cart,
    setCart: setStoredCart,
    flushAccountCart,
    clearAfterPurchase,
    clearForLogout,
  };
}
