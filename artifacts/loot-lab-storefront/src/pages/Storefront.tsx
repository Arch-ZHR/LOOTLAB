import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Heart, Lock, LogOut, Menu, Minus, Package, Plus, Printer, Search, ShoppingBag, Trash2, UserRound, X } from "lucide-react";
import type { Product } from "../products.js";
import { useCart, type CartLine } from "../hooks/use-cart";
import { useProducts } from "../hooks/use-products";
import { useAuthSession } from "../hooks/use-auth-session";
import { AccountPanel } from "../components/account-panel";
import { AuthDialog, type AuthMode, type AuthSuccess } from "../components/auth-dialog";
import { SkellyAvatar } from "../components/SkellyAvatar";
import { SkellyLocker, type LockerSettings } from "../components/SkellyLocker";
import { supabase } from "../lib/supabase";
import { DEFAULT_PROFILE_SETTINGS, useProfile } from "../hooks/use-profile";
import { useStoreAccountData } from "../hooks/use-store-account-data";

type Stage = "shop" | "checkout" | "success";
type ColorOption = { name: string; value: string; shadow: string };
type AccountAction = "profile" | "favorites" | "orders" | "logout";
type AuthToast = { mode: "signup" | "login" | "locker" | "error"; message: string; detail?: string };
const accountActions = [
  { key: "profile", label: "My profile", icon: UserRound },
  { key: "favorites", label: "My favorites", icon: Heart },
  { key: "orders", label: "My orders", icon: Package },
  { key: "logout", label: "Log out", icon: LogOut },
] as const;
const colors: ColorOption[] = [
  { name: "Magenta", value: "#FF2E88", shadow: "#8E174E" },
  { name: "Cyan", value: "#2EE6D6", shadow: "#116F69" },
  { name: "Lilac", value: "#B89CFF", shadow: "#59419A" },
  { name: "Tangerine", value: "#FFAA54", shadow: "#9A4C18" },
];
const profileGlowColors: Record<LockerSettings["glowColor"], string> = {
  magenta: "#FF2E88",
  cyan: "#2EE6D6",
  gold: "#F5C542",
  purple: "#9B5CFF",
  green: "#3DDC84",
};
const lockerHintPendingKey = (userId: string) => `loot-lab-locker-hint-pending:${userId}`;
const lockerHintSeenKey = (userId: string) => `loot-lab-locker-hint-seen:${userId}`;
const money = (amount: number) => `KWD ${amount.toFixed(3)}`;
const KWD_TO_USD = 3.25;
const stripePendingKey = (sessionId: string) => `loot-lab-pending-stripe:${sessionId}`;
const initialStage = (): Stage => {
  if (window.location.pathname === "/checkout") return "checkout";
  if (window.location.pathname === "/order-success") return "success";
  return "shop";
};
const isCancelledStripeReturn = () =>
  window.location.pathname === "/checkout" &&
  new URLSearchParams(window.location.search).get("payment") === "cancelled";

export default function Storefront() {
  const { products, nameplateProduct, status: productsStatus, showLoading, retry } = useProducts();
  // Wait for Supabase to restore the saved session before showing account-only UI.
  const { user, isAuthReady } = useAuthSession();
  const { cart, setCart, flushAccountCart, clearAfterPurchase, clearForLogout } = useCart(user, isAuthReady);
  const { profile, setProfile, isProfileLoading } = useProfile(user, isAuthReady);
  const {
    favoriteIds: favorites,
    setFavoriteIds,
    favoritesLoading,
    favoritesError,
    orders,
    ordersLoading,
    ordersError,
    refreshAccountData,
  } = useStoreAccountData(user, isAuthReady);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [category, setCategory] = useState<"All" | Product["category"]>("All");
  const [pendingFavoriteIds, setPendingFavoriteIds] = useState<Set<string>>(() => new Set());
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [quickView, setQuickView] = useState<Product | null>(null);
  const [quickImage, setQuickImage] = useState(0);
  const [quickName, setQuickName] = useState("");
  const [quickColor, setQuickColor] = useState(colors[0].name);
  const [quickQuantity, setQuickQuantity] = useState(1);
  const [buyNowLines, setBuyNowLines] = useState<CartLine[] | null>(null);
  const [buildName, setBuildName] = useState("");
  const [buildColor, setBuildColor] = useState(colors[0].name);
  const [stage, setStage] = useState<Stage>(initialStage);
  const [showAll, setShowAll] = useState(false);
  const [orderRef, setOrderRef] = useState("");
  const [orderSaveFailed, setOrderSaveFailed] = useState(false);
  const [paidCartClearFailed, setPaidCartClearFailed] = useState(false);
  const [checkoutFieldErrors, setCheckoutFieldErrors] = useState<Partial<Record<"name" | "phone" | "area", string>>>({});
  const [checkout, setCheckout] = useState({
    name: "",
    phone: "",
    area: "",
    fulfillment: "Delivery",
    payment: isCancelledStripeReturn() ? "Card (Stripe)" : "Cash on Delivery",
  });
  const [paymentNotice, setPaymentNotice] = useState(
    isCancelledStripeReturn() ? "Payment cancelled. Your cart is safe." : "",
  );
  const [isStripeRedirecting, setIsStripeRedirecting] = useState(false);
  const [stripeVerification, setStripeVerification] = useState<
    "idle" | "loading" | "paid" | "error"
  >(window.location.pathname === "/order-success" ? "loading" : "idle");
  const [stripeVerificationMessage, setStripeVerificationMessage] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authInitialName, setAuthInitialName] = useState("");
  const [authToast, setAuthToast] = useState<AuthToast | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [accountPanel, setAccountPanel] = useState<"orders" | null>(null);
  const [lockerOpen, setLockerOpen] = useState(false);
  const [showLockerHint, setShowLockerHint] = useState(false);
  const [pendingLockerHintUserId, setPendingLockerHintUserId] = useState<string | null>(null);
  const [saveCheckoutDetails, setSaveCheckoutDetails] = useState(false);
  const [editingSavedCheckout, setEditingSavedCheckout] = useState(true);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const checkoutTouched = useRef(false);
  const checkoutPrefilledFor = useRef<string | null>(null);
  const stripeVerificationStarted = useRef<string | null>(null);
  const clearAfterPurchaseRef = useRef(clearAfterPurchase);
  clearAfterPurchaseRef.current = clearAfterPurchase;
  const checkoutFieldRefs = useRef<Record<"name" | "phone" | "area", HTMLInputElement | HTMLSelectElement | null>>({
    name: null,
    phone: null,
    area: null,
  });

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return products.filter((product) => (category === "All" || product.category === category) &&
      (!term || `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(term)));
  }, [category, products, query]);
  const visible = showAll ? filtered : filtered.slice(0, 8);
  const favoriteProducts = products.filter((product) => favorites.includes(product.id));
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = cart.reduce((sum, line) => {
    const product = products.find((item) => item.id === line.productId);
    return sum + (product?.price ?? 0) * line.quantity;
  }, 0);
  const checkoutLines = buyNowLines ?? cart;
  const checkoutCount = checkoutLines.reduce((sum, line) => sum + line.quantity, 0);
  const checkoutSubtotal = checkoutLines.reduce((sum, line) => {
    const product = products.find((item) => item.id === line.productId);
    return sum + (product?.price ?? 0) * line.quantity;
  }, 0);
  const checkoutUsdCents = checkoutLines.reduce((sum, line) => {
    const product = products.find((item) => item.id === line.productId);
    return sum + (product ? Math.round(product.price * KWD_TO_USD * 100) * line.quantity : 0);
  }, 0);
  const accountName =
    profile?.displayName.trim() ||
    (user ? String(user.user_metadata?.display_name ?? "").trim() || user.email || "Loot Hunter" : "");
  const accountInitial = accountName.slice(0, 1).toUpperCase();
  const profileSettings = useMemo<LockerSettings>(() => ({
    displayName: profile?.displayName || accountName,
    avatarPose: profile?.avatarPose ?? DEFAULT_PROFILE_SETTINGS.avatarPose,
    glowColor: profile?.glowColor ?? DEFAULT_PROFILE_SETTINGS.glowColor,
    badgeShape: profile?.badgeShape ?? DEFAULT_PROFILE_SETTINGS.badgeShape,
    title: profile?.title ?? DEFAULT_PROFILE_SETTINGS.title,
  }), [accountName, profile]);
  const hasSavedCheckout = Boolean(profile?.checkoutName && profile.checkoutPhone && profile.checkoutArea);

  useEffect(() => {
    if (!authToast) return;
    const timer = window.setTimeout(() => setAuthToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [authToast]);
  useEffect(() => {
    // The signup tip appears once for each account, even if the user refreshes.
    if (!isAuthReady) return;
    if (!user) {
      setShowLockerHint(false);
      setPendingLockerHintUserId(null);
      return;
    }

    const signupJustCompleted = pendingLockerHintUserId === user.id;
    let signupIsPending = false;
    let hintWasSeen = false;
    try {
      signupIsPending = localStorage.getItem(lockerHintPendingKey(user.id)) === "true";
      hintWasSeen = localStorage.getItem(lockerHintSeenKey(user.id)) === "true";
    } catch {
      // The hint can still appear in this session if local storage is blocked.
    }
    if (signupJustCompleted || signupIsPending) {
      setShowLockerHint(!hintWasSeen);
      try {
        localStorage.setItem(lockerHintSeenKey(user.id), "true");
        localStorage.removeItem(lockerHintPendingKey(user.id));
      } catch {
        // The hint still stays dismissed in memory for this session.
      }
      return;
    }
    setShowLockerHint(false);
  }, [isAuthReady, pendingLockerHintUserId, user?.id]);
  useEffect(() => {
    checkoutTouched.current = false;
    checkoutPrefilledFor.current = null;
    setSaveCheckoutDetails(false);
    setEditingSavedCheckout(true);
    if (stage !== "success") {
      setCheckout((current) => ({
        ...current,
        name: String(user?.user_metadata?.display_name ?? "").trim(),
        phone: "",
        area: "",
        fulfillment: "Delivery",
        payment: isCancelledStripeReturn() ? "Card (Stripe)" : "Cash on Delivery",
      }));
    }
  }, [user?.id]);
  useEffect(() => {
    setLockerOpen(false);
    setAccountPanel(null);
    setAccountMenuOpen(false);
    setMobileMenu(false);
  }, [user?.id]);
  useEffect(() => {
    if (!user || !profile || profile.id !== user.id || isProfileLoading) return;
    if (checkoutPrefilledFor.current === user.id) return;
    checkoutPrefilledFor.current = user.id;
    if (checkoutTouched.current) return;
    if (profile.checkoutName && profile.checkoutPhone && profile.checkoutArea) {
      setCheckout((current) => ({
        ...current,
        name: profile.checkoutName ?? current.name,
        phone: profile.checkoutPhone ?? current.phone,
        area: profile.checkoutArea ?? current.area,
        fulfillment:
          profile.checkoutDelivery === "Pickup" ? "Pickup" : "Delivery",
      }));
      setEditingSavedCheckout(false);
    }
  }, [isProfileLoading, profile, user?.id]);
  useEffect(() => {
    if (!accountMenuOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!accountMenuRef.current?.contains(event.target as Node)) setAccountMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [accountMenuOpen]);
  useEffect(() => { setShowAll(false); }, [category, query]);
  useEffect(() => {
    const modalOpen = !!quickView || cartOpen;
    if (!modalOpen) return;
    previousFocus.current = document.activeElement as HTMLElement;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => dialogRef.current?.focus());
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") { setQuickView(null); setCartOpen(false); }
      if (event.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),[href],select'))
          .filter((element) => element.offsetParent !== null);
        if (!focusable.length) return;
        const first = focusable[0]; const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; previousFocus.current?.focus(); };
  }, [quickView, cartOpen]);
  useEffect(() => {
    if (window.location.pathname !== "/order-success" || !isAuthReady) return;
    const sessionId = new URLSearchParams(window.location.search).get("session_id");
    if (!sessionId) {
      setStripeVerification("error");
      setStripeVerificationMessage("We couldn't find this payment. Your cart is still safe.");
      return;
    }
    const paymentSessionId = sessionId;
    if (stripeVerificationStarted.current === paymentSessionId) return;
    stripeVerificationStarted.current = paymentSessionId;
    let active = true;

    async function verifyPayment() {
      try {
        const response = await fetch(
          `/api/verify-session?session_id=${encodeURIComponent(paymentSessionId)}`,
        );
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Payment verification failed.");
        if (
          result.paid !== true ||
          result.currency !== "usd" ||
          !Number.isInteger(result.amountTotal) ||
          typeof result.amountTotalKwd !== "number" ||
          !Number.isFinite(result.amountTotalKwd) ||
          !Array.isArray(result.items) ||
          result.items.length === 0
        ) {
          throw new Error("This payment has not been confirmed yet.");
        }

        const amountTotalKwd = result.amountTotalKwd as number;
        const verifiedItems = result.items as Array<{
          productId: string;
          name: string;
          price: number;
          quantity: number;
          customization: { text: string; color: string } | null;
        }>;
        let pending: Record<string, unknown> | null = null;
        try {
          const localPending = sessionStorage.getItem(stripePendingKey(paymentSessionId));
          pending = localPending ? JSON.parse(localPending) : null;
        } catch {
          // The verified Stripe session still contains the order and delivery details.
        }
        const savedName = typeof pending?.name === "string" ? pending.name : "";
        const savedPhone = typeof pending?.phone === "string" ? pending.phone : "";
        const savedArea =
          typeof pending?.area === "string" ? pending.area : result.area ?? "";
        const savedFulfillment =
          typeof pending?.fulfillment === "string"
            ? pending.fulfillment
            : result.fulfillment ?? "Delivery";

        if (!active) return;
        setCheckout((current) => ({
          ...current,
          name: savedName || current.name,
          phone: savedPhone || current.phone,
          area: savedArea,
          fulfillment: savedFulfillment,
          payment: "Card (Stripe)",
        }));
        setOrderRef(`LL-${paymentSessionId.slice(-6).toUpperCase()}`);
        setOrderSaveFailed(false);
        setPaidCartClearFailed(false);

        if (user && !supabase) {
          setOrderSaveFailed(true);
        } else if (user && supabase) {
          const items = verifiedItems.map((item) => {
            return {
              name: item.name,
              price: item.price,
              quantity: item.quantity,
              customization: item.customization,
              image: `/images/products/${item.productId}-front.webp`,
            };
          });
          try {
            const { error } = await supabase.from("orders").upsert(
              {
                user_id: user.id,
                order_ref: `LL-${paymentSessionId.slice(-6).toUpperCase()}`,
                items,
                subtotal: amountTotalKwd,
                area: savedArea || null,
                delivery_method: savedFulfillment,
                payment_method: "Card (Stripe)",
                status: "Paid",
                stripe_session_id: paymentSessionId,
              },
              { onConflict: "stripe_session_id", ignoreDuplicates: true },
            );
            if (error) throw error;
            sessionStorage.removeItem(stripePendingKey(paymentSessionId));
          } catch (error) {
            console.error("[Supabase paid order save error]", error);
            setOrderSaveFailed(true);
          }
        } else {
          sessionStorage.removeItem(stripePendingKey(paymentSessionId));
        }

        // The server-verified payment is complete; only now clear the saved cart.
        const cartCleared = await clearAfterPurchaseRef.current();
        if (!cartCleared) setPaidCartClearFailed(true);
        setBuyNowLines(null);
        if (!active) return;
        setStripeVerification("paid");
        setStage("success");
      } catch (error) {
        if (!active) return;
        console.error("[Stripe payment verification error]", error);
        setStripeVerification("error");
        setStripeVerificationMessage("We couldn't verify this payment. Your cart is still safe.");
      }
    }

    void verifyPayment();
    return () => {
      active = false;
    };
  }, [isAuthReady, user?.id]);

  async function toggleFavorite(id: string) {
    if (pendingFavoriteIds.has(id) || (user && favoritesLoading)) return;
    const wasFavorite = favorites.includes(id);
    setFavoriteIds((current) =>
      wasFavorite ? current.filter((item) => item !== id) : [...current, id],
    );
    if (!user) return;

    const product = products.find((item) => item.id === id);
    setPendingFavoriteIds((current) => new Set(current).add(id));
    try {
      if (!supabase) throw new Error("The Supabase client is not configured.");
      if (!product?.databaseId) throw new Error(`Product "${id}" has no database ID.`);

      if (wasFavorite) {
        const { error } = await supabase
          .from("favorites")
          .delete()
          .eq("user_id", user.id)
          .eq("product_id", product.databaseId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("favorites").insert({
          user_id: user.id,
          product_id: product.databaseId,
        });
        if (error) throw error;
      }
    } catch (error) {
      console.error("[Supabase favorites error]", error);
      setFavoriteIds((current) =>
        wasFavorite
          ? current.includes(id) ? current : [...current, id]
          : current.filter((item) => item !== id),
      );
      setAuthToast({
        mode: "error",
        message: "Couldn't update your favorites. Please try again.",
      });
    } finally {
      setPendingFavoriteIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  }
  function addToCart(product: Product, text?: string, quantity = 1, color?: string) {
    const personalization = text?.trim() || undefined;
    const colorChoice = product.customizable ? color : undefined;
    setCart((current) => {
      const existing = current.find((line) => line.productId === product.id && line.customText === personalization && line.color === colorChoice);
      return existing
        ? current.map((line) => line === existing ? { ...line, quantity: line.quantity + quantity } : line)
        : [...current, { productId: product.id, quantity, customText: personalization, color: colorChoice }];
    });
    setQuickView(null);
    setCartOpen(true);
    setQuickQuantity(1);
  }
  function openProduct(product: Product) {
    setQuickImage(0); setQuickName(""); setQuickColor(colors[0].name); setQuickQuantity(1); setQuickView(product);
  }
  function updateQuantity(line: CartLine, amount: number) {
    setCart((current) => current.map((item) => item === line ? { ...item, quantity: item.quantity + amount } : item).filter((item) => item.quantity > 0));
  }
  function removeLine(line: CartLine) { setCart((current) => current.filter((item) => item !== line)); }
  function beginCheckout() {
    setBuyNowLines(null);
    setSaveCheckoutDetails(false);
    setEditingSavedCheckout(!hasSavedCheckout);
    setCheckoutFieldErrors({});
    setCartOpen(false);
    setStage("checkout");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function buyNow(product: Product, text?: string, quantity = 1, color?: string) {
    setBuyNowLines([{
      productId: product.id,
      quantity,
      customText: product.customizable ? text?.trim() || undefined : undefined,
      color: product.customizable ? color : undefined,
    }]);
    setSaveCheckoutDetails(false);
    setEditingSavedCheckout(!hasSavedCheckout);
    setCheckoutFieldErrors({});
    setQuickView(null);
    setStage("checkout");
    setQuickQuantity(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function openAuth(mode: AuthMode, initialName = "") {
    setAuthInitialName(initialName);
    setAuthMode(mode);
    setAuthOpen(true);
    setAccountMenuOpen(false);
    setMobileMenu(false);
  }
  function handleAuthSuccess(result: AuthSuccess) {
    setAuthOpen(false);
    if (result.mode === "signup") {
      setPendingLockerHintUserId(result.userId);
      try {
        localStorage.setItem(lockerHintPendingKey(result.userId), "true");
      } catch {
        // The pending hint can still show during this session.
      }
    }
    // Auth state imports guest favorites and merges the device cart into account storage.
    setAuthToast({
      mode: result.mode,
      message:
        result.mode === "signup"
          ? `Welcome to the guild, ${result.displayName}! 🗝️`
          : `Welcome back, ${result.displayName}!`,
      detail: result.needsEmailConfirmation ? "Check your inbox to confirm your account." : undefined,
    });
  }
  function dismissLockerHint() {
    if (user) {
      try {
        localStorage.setItem(lockerHintSeenKey(user.id), "true");
        localStorage.removeItem(lockerHintPendingKey(user.id));
      } catch {
        // The hint is still dismissed for the current session.
      }
    }
    setPendingLockerHintUserId(null);
    setShowLockerHint(false);
  }
  async function handleAccountAction(action: AccountAction) {
    setAccountMenuOpen(false);
    setMobileMenu(false);
    if (action === "profile") {
      setLockerOpen(true);
      return;
    }
    if (action === "orders") {
      setAccountPanel("orders");
      refreshAccountData();
      return;
    }
    if (action === "favorites") {
      setFavoritesOpen(true);
      setCartOpen(false);
      refreshAccountData();
      return;
    }
    if (!supabase) {
      setAuthToast({ mode: "error", message: "Connection problem. Please try again." });
      return;
    }
    try {
      // Finish the account save before logout clears this device's cart and favorites.
      if (!(await flushAccountCart())) {
        setAuthToast({ mode: "error", message: "Couldn't save your cart. Try again before logging out." });
        return;
      }
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      clearForLogout();
      setFavoriteIds([]);
      try {
        localStorage.removeItem("loot-lab-favorites");
      } catch {
        // The favorites still clear from memory if this browser blocks local storage.
      }
    } catch {
      setAuthToast({ mode: "error", message: "We couldn't log out. Please try again." });
    }
  }
  async function saveLockerSettings(settings: LockerSettings) {
    if (!user || !supabase) return false;

    try {
      // RLS checks auth.uid() against this ID, so the update can only change this user's profile.
      const { data, error } = await supabase
        .from("profiles")
        .update({
          display_name: settings.displayName.trim(),
          avatar_pose: settings.avatarPose,
          glow_color: settings.glowColor,
          badge_shape: settings.badgeShape,
          title: settings.title,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("The profile row was not found.");

      setProfile((current) => ({
        id: user.id,
        displayName: settings.displayName.trim(),
        avatarPose: settings.avatarPose,
        glowColor: settings.glowColor,
        badgeShape: settings.badgeShape,
        title: settings.title,
        checkoutName: current?.checkoutName ?? null,
        checkoutPhone: current?.checkoutPhone ?? null,
        checkoutArea: current?.checkoutArea ?? null,
        checkoutDelivery: current?.checkoutDelivery ?? null,
      }));
      setAuthToast({ mode: "locker", message: "Skelly saved! 💀✨" });
      return true;
    } catch (error) {
      console.error("[Supabase profile update error]", error);
      return false;
    }
  }
  function renderAccountActions(className: string) {
    return (
      <div className={className}>
        {accountActions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              data-testid={`button-account-${item.key}`}
              onClick={() => void handleAccountAction(item.key)}
            >
              <Icon size={15} /> {item.label}
            </button>
          );
        })}
      </div>
    );
  }
  const authLayer = (
    <>
      <AuthDialog
        open={authOpen}
        mode={authMode}
        initialDisplayName={authInitialName}
        onClose={() => setAuthOpen(false)}
        onModeChange={setAuthMode}
        onSuccess={handleAuthSuccess}
      />
      {user && accountPanel && (
        <AccountPanel
          orders={orders}
          loading={ordersLoading}
          hasError={ordersError}
          onClose={() => setAccountPanel(null)}
          onRetry={refreshAccountData}
          onShop={() => {
            setAccountPanel(null);
            document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
          }}
        />
      )}
      {user && (
        <SkellyLocker
          open={lockerOpen && !isProfileLoading}
          initialValues={profileSettings}
          onClose={() => setLockerOpen(false)}
          onSave={saveLockerSettings}
        />
      )}
      {authToast && (
        <div className="auth-toast" role="status" aria-live="polite" data-testid="toast-auth-success">
          {authToast.mode === "signup" && (
            <img src="/images/mascot/skelly-correct.png" alt="" />
          )}
          <div className="auth-toast-text">
            <span>{authToast.message}</span>
            {authToast.detail && <small>{authToast.detail}</small>}
          </div>
          <button
            className="auth-toast-close"
            type="button"
            aria-label="Dismiss message"
            onClick={() => setAuthToast(null)}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
  function updateCheckout(key: keyof typeof checkout, value: string) {
    setCheckout((current) => ({ ...current, [key]: value }));
    if (key === "payment") setPaymentNotice("");
    if (key === "name" || key === "phone" || key === "area" || key === "fulfillment") {
      checkoutTouched.current = true;
    }
    if (key === "name" || key === "phone" || key === "area") {
      setCheckoutFieldErrors((current) => current[key] ? { ...current, [key]: undefined } : current);
    }
  }
  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const phoneDigits = checkout.phone.replace(/\D/g, "");
    const errors: Partial<Record<"name" | "phone" | "area", string>> = {};
    if (!checkout.name.trim()) errors.name = "Please enter your name";
    if (!checkout.phone.trim()) errors.phone = "Please enter your phone number";
    else if (!(phoneDigits.length === 8 || (phoneDigits.startsWith("965") && phoneDigits.length === 11))) {
      errors.phone = "Please enter a valid Kuwait phone number";
    }
    if (!checkout.area) errors.area = "Please select your area";
    setCheckoutFieldErrors(errors);
    const firstInvalid = (["name", "phone", "area"] as const).find((key) => errors[key]);
    if (firstInvalid) {
      if (!editingSavedCheckout) setEditingSavedCheckout(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const field = checkoutFieldRefs.current[firstInvalid];
          field?.scrollIntoView({ behavior: "smooth", block: "center" });
          field?.focus({ preventScroll: true });
        });
      });
      return;
    }
    if (checkout.payment === "Card (Stripe)") {
      setIsStripeRedirecting(true);
      setPaymentNotice("");
      try {
        const response = await fetch("/api/create-checkout-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: checkoutLines.map((line) => ({
              productId: line.productId,
              quantity: line.quantity,
              customText: line.customText,
              color: line.color,
            })),
            customer: {
              name: checkout.name,
              phone: checkout.phone,
              area: checkout.area,
              fulfillment: checkout.fulfillment,
            },
          }),
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "We couldn't start card checkout.");
        }
        if (
          typeof result.url !== "string" ||
          typeof result.sessionId !== "string"
        ) {
          throw new Error("We couldn't start card checkout.");
        }
        try {
          sessionStorage.setItem(
            stripePendingKey(result.sessionId),
            JSON.stringify({
              name: checkout.name.trim(),
              phone: checkout.phone.trim(),
              area: checkout.area,
              fulfillment: checkout.fulfillment,
            }),
          );
        } catch {
          // The server-verified payment and cart remain safe if storage is unavailable.
        }
        window.location.assign(result.url);
      } catch (error) {
        console.error("[Stripe checkout session creation error]", error);
        setIsStripeRedirecting(false);
        setPaymentNotice("Payment couldn't start. Please try again, or choose Cash on Delivery.");
      }
      return;
    }
    const nextOrderRef = `LL-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    setOrderRef(nextOrderRef);
    setOrderSaveFailed(false);

    if (user) {
      const items = checkoutLines.flatMap((line) => {
        const product = products.find((item) => item.id === line.productId);
        if (!product) return [];
        return [{
          name: product.name,
          price: product.price,
          quantity: line.quantity,
          customization: line.customText
            ? { text: line.customText, color: line.color }
            : null,
          image: product.images[0],
        }];
      });
      const controller = new AbortController();
      const saveTimeout = window.setTimeout(() => controller.abort(), 8000);

      try {
        if (!supabase) throw new Error("The Supabase client is not configured.");
        if (items.length !== checkoutLines.length) {
          throw new Error("An order item could not be copied into the order snapshot.");
        }
        // Orders keep item snapshots, so future catalog edits do not change this purchase history.
        const { error } = await supabase
          .from("orders")
          .insert({
            user_id: user.id,
            order_ref: nextOrderRef,
            items,
            subtotal: checkoutSubtotal,
            area: checkout.area,
            delivery_method: checkout.fulfillment,
            payment_method: checkout.payment,
          })
          .abortSignal(controller.signal);
        if (error) throw error;
        refreshAccountData();
      } catch (error) {
        console.error("[Supabase order save error]", error);
        setOrderSaveFailed(true);
      } finally {
        window.clearTimeout(saveTimeout);
      }
    }

    if (user && saveCheckoutDetails) {
      if (!supabase) {
        setAuthToast({ mode: "error", message: "Your order is placed, but we couldn't save your checkout details." });
      } else {
        try {
          // RLS verifies auth.uid() matches this ID before these saved checkout details can change.
          const { data, error } = await supabase
            .from("profiles")
            .update({
              checkout_name: checkout.name.trim(),
              checkout_phone: checkout.phone.trim(),
              checkout_area: checkout.area,
              checkout_delivery: checkout.fulfillment,
              updated_at: new Date().toISOString(),
            })
            .eq("id", user.id)
            .select("id")
            .maybeSingle();
          if (error) throw error;
          if (!data) throw new Error("The profile row was not found.");
          setProfile((current) => current ? {
            ...current,
            checkoutName: checkout.name.trim(),
            checkoutPhone: checkout.phone.trim(),
            checkoutArea: checkout.area,
            checkoutDelivery: checkout.fulfillment,
          } : current);
        } catch (error) {
          console.error("[Supabase checkout details save error]", error);
          setAuthToast({
            mode: "error",
            message: "Your order is placed, but we couldn't save your details. You can try again next time.",
          });
        }
      }
    }

    if (buyNowLines === null) setCart([]);
    setBuyNowLines(null);
    setSaveCheckoutDetails(false);
    setStage("success");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function backdropKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") { setQuickView(null); setCartOpen(false); }
  }
  const selectedColor = (name: string) => colors.find((color) => color.name === name) ?? colors[0];

  if (stage === "checkout") return (
    <main className="loot">
      <div className="checkout-page">
        <header className="checkout-header">
          <a className="brand" href="/" onClick={(event) => { event.preventDefault(); window.history.replaceState({}, "", "/"); setBuyNowLines(null); setStage("shop"); }} aria-label="LOOT LAB home" data-testid="link-home-checkout"><LogoMark /><span>LOOT <b>LAB</b></span></a>
          <span className="step">01 / CHECKOUT</span>
        </header>
        <button className="back-link" type="button" data-testid="button-back-to-shop" onClick={() => { window.history.replaceState({}, "", "/"); setBuyNowLines(null); setStage("shop"); }}><ArrowLeft size={16} /> Back to the drop</button>
        <div className="checkout-layout">
          <section className="checkout-form">
            <span className="kicker">NO ACCOUNT NEEDED</span><h1>Secure your <em>loot.</em></h1>
            <p>A few details, then your next favorite is on its way.</p>
            <form onSubmit={placeOrder} noValidate>
              {user && hasSavedCheckout && !editingSavedCheckout ? (
                <div className="checkout-saved-summary" data-testid="saved-checkout-details">
                  <span className="kicker">SAVED CHECKOUT DETAILS</span>
                  <strong>{checkout.name}</strong>
                  <span>{checkout.phone} · {checkout.area}</span>
                  <small>{checkout.fulfillment}</small>
                  <button
                    className="checkout-edit-details"
                    type="button"
                    data-testid="link-edit-checkout-details"
                    onClick={() => setEditingSavedCheckout(true)}
                  >
                    Not you? Edit details
                  </button>
                </div>
              ) : (
                <div className="checkout-fields">
                  <label><span>Your name</span><input ref={(element) => { checkoutFieldRefs.current.name = element; }} id="checkout-name" data-testid="input-checkout-name" autoComplete="name" required aria-invalid={Boolean(checkoutFieldErrors.name)} aria-describedby={checkoutFieldErrors.name ? "checkout-name-error" : undefined} value={checkout.name} onChange={(e) => updateCheckout("name", e.target.value)} placeholder="Name for the order" />{checkoutFieldErrors.name && <small className="field-error" id="checkout-name-error" role="alert">{checkoutFieldErrors.name}</small>}</label>
                  <label><span>Phone number</span><input ref={(element) => { checkoutFieldRefs.current.phone = element; }} id="checkout-phone" data-testid="input-checkout-phone" autoComplete="tel" inputMode="tel" required aria-invalid={Boolean(checkoutFieldErrors.phone)} aria-describedby={checkoutFieldErrors.phone ? "checkout-phone-error" : undefined} value={checkout.phone} onChange={(e) => updateCheckout("phone", e.target.value)} placeholder="+965 5XXX XXXX" />{checkoutFieldErrors.phone && <small className="field-error" id="checkout-phone-error" role="alert">{checkoutFieldErrors.phone}</small>}</label>
                  <label><span>Area in Kuwait</span><select ref={(element) => { checkoutFieldRefs.current.area = element; }} id="checkout-area" data-testid="select-checkout-area" required aria-invalid={Boolean(checkoutFieldErrors.area)} aria-describedby={checkoutFieldErrors.area ? "checkout-area-error" : undefined} value={checkout.area} onChange={(e) => updateCheckout("area", e.target.value)}><option value="" disabled>Select your area</option>{["Salmiya", "Hawally", "Kuwait City", "Farwaniya", "Jahra", "Ahmadi", "Mubarak Al-Kabeer", "Other"].map((area) => <option key={area}>{area}</option>)}</select>{checkoutFieldErrors.area && <small className="field-error" id="checkout-area-error" role="alert">{checkoutFieldErrors.area}</small>}</label>
                </div>
              )}
              {user && (
                <label className="save-checkout-toggle" data-testid="save-checkout-details-toggle">
                  <input
                    type="checkbox"
                    checked={saveCheckoutDetails}
                    onChange={(event) => setSaveCheckoutDetails(event.target.checked)}
                    data-testid="checkbox-save-checkout-details"
                  />
                  <span>Save my details for one-tap checkout next time</span>
                </label>
              )}
              <fieldset className="choices"><legend>Get your order</legend><div className="choice-grid">{["Delivery", "Pickup"].map((option) => <button key={option} type="button" className={`choice${checkout.fulfillment === option ? " selected" : ""}`} aria-pressed={checkout.fulfillment === option} data-testid={`button-fulfillment-${option.toLowerCase()}`} onClick={() => updateCheckout("fulfillment", option)}><span className="choice-dot" /><span><b>{option}</b><small>{option === "Delivery" ? "To your Kuwait address" : "Collect it locally"}</small></span></button>)}</div></fieldset>
              <fieldset className="choices"><legend>Payment</legend><div className="choice-grid">{["Card (Stripe)", "Cash on Delivery"].map((option) => <button key={option} type="button" className={`choice${checkout.payment === option ? " selected" : ""}`} aria-pressed={checkout.payment === option} data-testid={`button-payment-${option.toLowerCase().replaceAll(" ", "-").replace(/[()]/g, "")}`} onClick={() => updateCheckout("payment", option)}><span className="choice-dot" /><span><b>{option}</b><small>{option === "Card (Stripe)" ? "Secure card checkout" : "Pay when it arrives"}</small></span></button>)}</div></fieldset>
              <button className="checkout-btn place-order" type="submit" disabled={isStripeRedirecting} data-testid="button-place-order"><span>{isStripeRedirecting ? "Connecting to Stripe..." : checkout.payment === "Card (Stripe)" ? <><Lock size={14} /> Pay securely</> : "Place Order"}</span>{isStripeRedirecting ? <span className="payment-loading" aria-hidden="true" /> : <ArrowRight size={17} />}</button>
              {checkout.payment === "Card (Stripe)" && <small className="payment-note">Charged as ≈ ${(checkoutUsdCents / 100).toFixed(2)} USD on Stripe's secure page. Test mode: no real money.</small>}
              {paymentNotice && <small className="field-error payment-feedback" role="alert">{paymentNotice}</small>}
            </form>
          </section>
          <aside className="order-summary"><div className="summary-head"><h2>Order summary</h2><span>{checkoutCount} {checkoutCount === 1 ? "item" : "items"}</span></div>
            <ul className="summary-list">{checkoutLines.map((line, index) => { const product = products.find((item) => item.id === line.productId); if (!product) return null; return <li key={`${line.productId}-${line.customText}-${index}`} data-testid={`summary-item-${product.id}`}><img src={product.images[0]} alt="" /><span className="summary-product"><b>{product.name}</b>{line.customText && <small>{line.customText} · {line.color}</small>}<small>Qty {line.quantity}</small></span><strong>{money(product.price * line.quantity)}</strong></li>; })}</ul>
            <div className="summary-total"><span>Subtotal</span><strong>{money(checkoutSubtotal)}</strong></div><p className="payment-note">Delivery details will be confirmed with you after placing the order.</p>
          </aside>
        </div>
      </div>
    </main>
  );
  if (stage === "success" && stripeVerification === "loading") return (
    <main className="loot">
      <section className="success">
        <a className="brand" href="/" aria-label="LOOT LAB home"><LogoMark /><span>LOOT <b>LAB</b></span></a>
        <div className="success-mark"><span className="payment-loading large" aria-hidden="true" /></div>
        <span className="kicker">VERIFYING YOUR PAYMENT</span>
        <h1>Checking your <em>quest.</em></h1>
        <p>We're confirming your payment with Stripe. Please keep this page open.</p>
      </section>
    </main>
  );
  if (stage === "success" && stripeVerification === "error") return (
    <main className="loot">
      <section className="success">
        <a className="brand" href="/" aria-label="LOOT LAB home"><LogoMark /><span>LOOT <b>LAB</b></span></a>
        <div className="success-mark"><X size={28} /></div>
        <span className="kicker">PAYMENT NOT CONFIRMED</span>
        <h1>Not quite <em>yet.</em></h1>
        <p>{stripeVerificationMessage || "We couldn't confirm this payment. Your cart is still safe."}</p>
        <a className="primary-cta" href="/checkout">Back to checkout <ArrowRight size={17} /></a>
      </section>
    </main>
  );
  if (stage === "success") return (
    <main className="loot">
      <section className="success">
        <a className="brand" href="/" onClick={(event) => { event.preventDefault(); window.history.replaceState({}, "", "/"); setStage("shop"); }} aria-label="LOOT LAB home"><LogoMark /><span>LOOT <b>LAB</b></span></a>
        <div className="success-mark"><Check size={30} /></div>
        <span className="kicker">QUEST CLEAR / ORDER RECEIVED</span>
        {stripeVerification === "paid" && <span className="stripe-paid-badge">Paid by card ✓</span>}
        <h1>Quest complete!<br /><em>Your loot is on the way.</em></h1>
        <p>Thanks{checkout.name ? `, ${checkout.name}` : ""}. The LOOT LAB team will be in touch about your order.</p>
        <div className="order-ref"><small>ORDER REFERENCE</small><b data-testid="text-order-reference">{orderRef}</b></div>
        {user && orderSaveFailed && <small className="order-history-save-note" role="status">Payment received, but we couldn't save this to your order history yet.</small>}
        {paidCartClearFailed && <small className="order-history-save-note" role="status">Payment received, but your saved cart couldn't be cleared. Please check it before ordering again.</small>}
        {!user && (
          <div className="success-signup" data-testid="prompt-create-account">
            <p>Save this order &amp; check out faster next time?</p>
            <button
              className="small-action"
              type="button"
              data-testid="button-create-account-after-order"
              onClick={() => openAuth("signup", checkout.name)}
            >
              Create account
            </button>
          </div>
        )}
        <button className="primary-cta" type="button" data-testid="button-return-to-shop" onClick={() => { window.history.replaceState({}, "", "/"); setStage("shop"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Back to shop <ArrowRight size={17} /></button>
      </section>
      {authLayer}
    </main>
  );

  return (
    <main className="loot" id="top">
      <header className="loot-header">
        <div className="header-inner">
          <a className="brand" href="#top" aria-label="LOOT LAB home" data-testid="link-home"><LogoMark /><span>LOOT <b>LAB</b></span></a>
          <nav className="nav-links" aria-label="Main navigation"><a href="#products" data-testid="link-shop">Shop</a><a href="#custom" data-testid="link-custom-prints">Custom Prints</a></nav>
          <div className="header-actions">
            <button className="icon-btn" type="button" aria-label={searchOpen ? "Close search" : "Open search"} aria-expanded={searchOpen} data-testid="button-toggle-search" onClick={() => setSearchOpen((open) => !open)}>{searchOpen ? <X size={19} /> : <Search size={19} />}</button>
            <button className="icon-btn" type="button" aria-label={`Favorites, ${favorites.length} items`} aria-expanded={favoritesOpen} data-testid="button-open-favorites" onClick={() => { const opening = !favoritesOpen; setFavoritesOpen(opening); setCartOpen(false); if (opening && user) refreshAccountData(); }}><Heart size={19} /><span className="count">{favorites.length}</span></button>
            <button className="icon-btn" type="button" aria-label={`Open bag, ${count} items`} data-testid="button-open-cart" onClick={() => { setFavoritesOpen(false); setCartOpen(true); }}><ShoppingBag size={19} /><span className="count">{count}</span></button>
            {isAuthReady && user && (
              <div className="account-anchor" ref={accountMenuRef}>
                <button
                  className="account-avatar-trigger"
                  type="button"
                  aria-label={`Account menu for ${accountName}`}
                  aria-expanded={accountMenuOpen}
                  aria-describedby={showLockerHint ? "locker-customization-hint" : undefined}
                  data-testid="button-account-menu"
                  onClick={() => {
                    if (showLockerHint) dismissLockerHint();
                    setAccountMenuOpen((open) => !open);
                  }}
                >
                  <SkellyAvatar settings={profileSettings} customized fallbackInitial={accountInitial} size={40} testId="img-navbar-avatar" />
                  {showLockerHint && <span className="account-hint-dot" aria-hidden="true" />}
                </button>
                {showLockerHint && (
                  <div className="account-hint-tooltip" id="locker-customization-hint" role="tooltip" data-testid="hint-locker-customize">
                    <span>Make it yours: customize your Skelly</span>
                    <button type="button" aria-label="Dismiss customization tip" data-testid="button-dismiss-locker-hint" onClick={dismissLockerHint}><X size={13} /></button>
                  </div>
                )}
                {accountMenuOpen && <div className="account-menu" role="menu" aria-label="Account menu">{renderAccountActions("account-menu-actions")}</div>}
              </div>
            )}
            <div className="desktop-auth">
              {isAuthReady ? user ? null : (
                <button className="auth-nav-button" type="button" data-testid="button-login" onClick={() => openAuth("login")}>Log in</button>
              ) : <span className="auth-nav-placeholder" aria-hidden="true" />}
            </div>
            <button className="icon-btn menu-toggle" type="button" aria-label={mobileMenu ? "Close menu" : "Open menu"} aria-expanded={mobileMenu} data-testid="button-mobile-menu" onClick={() => setMobileMenu((open) => !open)}>{mobileMenu ? <X size={20} /> : <Menu size={20} />}</button>
          </div>
        </div>
        {searchOpen && <form className="search-panel" onSubmit={(event) => { event.preventDefault(); document.getElementById("products")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}><Search size={17} aria-hidden="true" /><input aria-label="Search products" autoFocus placeholder="Search the drop..." type="search" value={query} data-testid="input-product-search" onChange={(event) => { const value = event.target.value; setQuery(value); if (value.trim()) document.getElementById("products")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} />{query && <button type="button" data-testid="button-clear-search" onClick={() => setQuery("")}>Clear</button>}<button type="submit" data-testid="button-view-search-results">View results</button></form>}
        {mobileMenu && (
          <nav className="mobile-nav" aria-label="Mobile navigation">
            <a href="#products" data-testid="link-mobile-shop" onClick={() => setMobileMenu(false)}>Shop <ArrowRight size={16} /></a>
            <a href="#custom" data-testid="link-mobile-custom-prints" onClick={() => setMobileMenu(false)}>Custom Prints <ArrowRight size={16} /></a>
            {isAuthReady && !user && (
              <button className="mobile-auth-button" type="button" data-testid="button-mobile-login" onClick={() => openAuth("login")}>Log in <ArrowRight size={16} /></button>
            )}
          </nav>
        )}
        {favoritesOpen && (
          <aside className="favorites-pop" aria-label="Your favorites">
            <div className="drawer-head">
              <div><span className="kicker">SAVED FOR LATER</span><h2>Your favorites <small>{favoriteProducts.length}</small></h2></div>
              <button className="icon-btn" type="button" aria-label="Close favorites" data-testid="button-close-favorites" onClick={() => setFavoritesOpen(false)}><X size={18} /></button>
            </div>
            {user && favoritesError && (
              <div className="favorites-sync-note" role="status">
                <span>Couldn't sync your favorites.</span>
                <button type="button" onClick={refreshAccountData}>Try again</button>
              </div>
            )}
            {user && favoritesLoading ? (
              <p className="favorites-loading" role="status">Loading your favorites…</p>
            ) : favoriteProducts.length ? favoriteProducts.map((product) => (
              <div className="favorite-row" key={product.id} data-testid={`favorite-item-${product.id}`}>
                <img src={product.images[0]} alt="" />
                <div><b>{product.name}</b><small>{money(product.price)}</small></div>
                <button className="small-action secondary" type="button" data-testid={`button-favorite-add-${product.id}`} onClick={() => { setFavoritesOpen(false); addToCart(product); }}>Add to Cart</button>
                <button className="icon-btn" type="button" aria-label={`Remove ${product.name} from favorites`} data-testid={`button-unfavorite-${product.id}`} disabled={pendingFavoriteIds.has(product.id) || favoritesLoading} onClick={() => void toggleFavorite(product.id)}><Heart size={16} fill="currentColor" /></button>
              </div>
            )) : favoritesError && user ? null : (
              <div className="favorites-empty"><Heart size={24} /><h3>No saved loot yet.</h3><p>Tap a heart to keep a piece close.</p></div>
            )}
          </aside>
        )}
      </header>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="eyebrow" data-testid="text-hero-eyebrow">
              <i />
              <span className="eyebrow-copy">
                {isAuthReady && user ? (
                  <>
                    WELCOME BACK, {accountName} ·{" "}
                    <span style={{ color: profileGlowColors[profileSettings.glowColor] }}>
                      {profileSettings.title}
                    </span>
                  </>
                ) : (
                  "MADE IN KUWAIT, MADE FOR YOUR WORLD"
                )}
              </span>
            </span>
            <h1 id="hero-title">Built Layer by Layer,<br /><em>Loved Level by Level.</em></h1>
            <p>3D-printed decor and merch for gamers and anime fans.</p>
            <div className="hero-actions">
              <a className="primary-cta" href="#products" data-testid="link-hero-shop">Shop the Drop <ArrowRight size={18} /></a>
              <a className="custom-link" href="#custom" data-testid="link-hero-custom">or design your own <span>→</span></a>
            </div>
          </div>
          <div className="hero-art">
            <div className="orbit" />
            <div className="orbit cyan" />
            <img src="/images/loot-lab-hero-chest.png" alt="Magenta and cyan 3D-printed LOOT LAB treasure chest" />
            <span className="stamp">PRINTED<br />IN LAYERS</span>
          </div>
        </div>
      </section>
      <section className="section" id="products" aria-label="Shop the drop">
        <div className="section-heading"><div><span className="kicker">LOOT LAB / THE DROP</span><h2>Find your <em>next favorite.</em></h2><p>Freshly printed pieces for your setup.</p></div><span className="piece-count" data-testid="text-product-count">{String(filtered.length).padStart(2, "0")} PIECES</span></div>
        <div className="toolbar"><div className="tabs" role="tablist" aria-label="Filter products by category">{(["All", "Anime", "Gaming"] as const).map((item) => <button key={item} className={`tab${category === item ? " active" : ""}`} type="button" role="tab" aria-selected={category === item} data-testid={`tab-category-${item.toLowerCase()}`} onClick={() => setCategory(item)}>{item}</button>)}</div><span className="results-note">{query ? `RESULTS FOR “${query}”` : "MADE LOCALLY IN KUWAIT"}</span></div>
        {productsStatus === "loading" ? (showLoading ? <div className="catalog-state catalog-loading" role="status" aria-live="polite"><img className="skelly-loading-image" src="/images/mascot/skelly-loading.png" alt="" /><p>Fetching the loot…</p></div> : null) : <>
          {productsStatus === "error" && <div className="catalog-state catalog-error" role="alert"><img src="/images/mascot/skelly-results.png" alt="" /><p>The loot vault is napping. Give it a nudge.</p><button className="catalog-retry" type="button" onClick={retry}>Try again</button></div>}
          {productsStatus === "error" && <p className="fallback-note">Showing saved items. Live stock will be back soon.</p>}
          {filtered.length ? <div className="product-grid" aria-live="polite">{visible.map((product, index) => <article className="product-card" key={product.id} data-testid={`card-product-${product.id}`} style={{ animationDelay: `${Math.min(index, 7) * 45}ms` }}><div className="product-image"><button className="image-trigger" type="button" aria-label={`Quick view ${product.name}`} data-testid={`button-quick-view-${product.id}`} onClick={() => openProduct(product)}><img className="primary-image" src={product.images[0]} alt={product.name} loading="lazy" /><img className="secondary-image" src={product.images[1]} alt="" loading="lazy" /></button>{product.badge && <span className="badge">{product.badge}</span>}<button className={`favorite${favorites.includes(product.id) ? " active" : ""}`} type="button" aria-label={`${favorites.includes(product.id) ? "Remove" : "Add"} ${product.name} ${favorites.includes(product.id) ? "from" : "to"} favorites`} aria-pressed={favorites.includes(product.id)} data-testid={`button-favorite-${product.id}`} onClick={() => toggleFavorite(product.id)}><Heart size={18} fill={favorites.includes(product.id) ? "currentColor" : "none"} /></button></div><div className="product-copy"><div className="product-title-row"><h3><button className="product-name" type="button" data-testid={`button-name-${product.id}`} onClick={() => openProduct(product)}>{product.name}</button></h3><span className="category">{product.category}</span></div><p>{product.description}</p><div className="purchase"><span className="price" data-testid={`text-price-${product.id}`}>{money(product.price)}</span><button className={`small-action${product.customizable ? " secondary" : ""}`} type="button" data-testid={`button-add-${product.id}`} onClick={() => product.customizable ? openProduct(product) : addToCart(product)}>{product.customizable ? "Customize" : "Add to Cart"}{!product.customizable && <ArrowRight size={15} />}</button></div></div></article>)}</div> : <div className="empty-state"><Search size={22} color="#2EE6D6" /><h3>No loot found. Try another search.</h3><p>Try a different name or clear the search to see the full drop.</p><button type="button" data-testid="button-clear-filters" onClick={() => { setQuery(""); setCategory("All"); }}>Clear filters</button></div>}
        {!showAll && filtered.length > visible.length && <div className="more-wrap"><button className="more-btn" type="button" data-testid="button-show-more" onClick={() => setShowAll(true)}>Show more ({filtered.length - visible.length}) <ArrowRight size={16} /></button></div>}
        </>}
      </section>
      <section className="custom-section" id="custom" aria-labelledby="custom-title"><div className="custom-inner"><div className="custom-heading"><span className="kicker">MAKE IT YOURS / KUWAIT</span><h2 id="custom-title">Design Your Own Nameplate</h2></div><div className="builder"><div className="plate-stage" aria-live="polite"><div className="plate" style={{ borderColor: selectedColor(buildColor).value }}><b style={{ color: selectedColor(buildColor).value, textShadow: `0 2px 0 ${selectedColor(buildColor).shadow},0 4px 0 ${selectedColor(buildColor).shadow},0 6px 0 rgba(0,0,0,.5)` }}>{buildName.trim() || "YOUR NAME"}</b><small>LOOT LAB / CUSTOM PRINT</small></div></div><div className="builder-controls"><label htmlFor="build-name"><span>Your name</span><small>{buildName.length}/14</small></label><input id="build-name" type="text" maxLength={14} autoComplete="off" placeholder="TYPE YOUR NAME" value={buildName} data-testid="input-nameplate-name" onChange={(event) => setBuildName(event.target.value)} /><div className="swatches" role="group" aria-label="Choose a nameplate color">{colors.map((color) => <button className={`swatch${buildColor === color.name ? " active" : ""}`} key={color.name} type="button" aria-label={`${color.name} nameplate color`} aria-pressed={buildColor === color.name} data-testid={`button-nameplate-color-${color.name.toLowerCase()}`} onClick={() => setBuildColor(color.name)}><span style={{ backgroundColor: color.value }} /></button>)}</div><div className="builder-submit"><strong>{nameplateProduct.price.toFixed(3)} KWD</strong><div className="builder-action"><button className="small-action" type="button" disabled={!buildName.trim()} data-testid="button-add-nameplate" onClick={() => addToCart(nameplateProduct, buildName.trim(), 1, buildColor)}>Add to Cart <ArrowRight size={16} /></button>{!buildName.trim() && <small className="field-hint" role="status">Type a name to continue</small>}</div></div></div></div></div></section>
      <section className="proof" aria-label="Why LOOT LAB"><div className="proof-intro"><span className="kicker">THE LOOT LAB DIFFERENCE</span><b>Made with purpose.<br />Kept for the long run.</b></div><div className="proof-content"><ul className="proof-personality" aria-label="Brand personality"><li>Bold</li><li>Playful</li><li>Crafted</li></ul><div className="proof-features"><div className="proof-item"><span className="proof-icon"><Printer size={17} /></span><span><b>Printed in Kuwait</b><small>Local from first layer</small></span></div><div className="proof-item"><span className="proof-icon"><Heart size={17} /></span><span><b>Made for your setup</b><small>Original fan-made pieces</small></span></div><div className="proof-item"><span className="proof-icon"><Check size={17} /></span><span><b>Built to be yours</b><small>Personal touches welcome</small></span></div></div></div></section>
      <footer className="footer"><span>© {new Date().getFullYear()} LOOT LAB / MADE IN KUWAIT</span><span>Built Layer by Layer, <i>Loved Level by Level.</i></span><span>LOCAL PRINTS · PLAYER MADE</span></footer>

      {quickView && <div className="overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setQuickView(null); }} onKeyDown={backdropKey}><div className="quick-view" role="dialog" aria-modal="true" aria-labelledby="quick-title" aria-describedby="quick-description" tabIndex={-1} ref={dialogRef}><button className="close-btn" type="button" aria-label="Close product details" data-testid="button-close-quick-view" onClick={() => setQuickView(null)}><X size={19} /></button><div className="quick-gallery"><div className="quick-image"><img src={quickView.images[quickImage]} alt={`${quickView.name} ${quickImage === 0 ? "front view" : "detail view"}`} data-testid="img-quick-view" /></div><div className="thumbs">{quickView.images.map((image, index) => <button className={`thumb${quickImage === index ? " active" : ""}`} key={image} type="button" aria-label={`Show ${index === 0 ? "front" : "detail"} image`} aria-pressed={quickImage === index} data-testid={`button-quick-image-${index}`} onClick={() => setQuickImage(index)}><img src={image} alt="" /></button>)}</div></div><div className="quick-copy"><span className="kicker">{quickView.category.toUpperCase()} / {quickView.badge ?? "LOOT LAB ORIGINAL"}</span><h2 id="quick-title">{quickView.name}</h2><p id="quick-description">{quickView.description}</p>{quickView.customizable && <><label htmlFor="quick-custom-name">Your name <small>{quickName.length}/14</small></label><input id="quick-custom-name" type="text" maxLength={14} placeholder="TYPE YOUR NAME" value={quickName} data-testid="input-quick-name" onChange={(event) => setQuickName(event.target.value)} /><span className="color-label">Choose a print color</span><div className="swatches" role="group" aria-label="Choose custom nameplate color">{colors.map((color) => <button className={`swatch${quickColor === color.name ? " active" : ""}`} key={color.name} type="button" aria-label={`${color.name} print color`} aria-pressed={quickColor === color.name} data-testid={`button-quick-color-${color.name.toLowerCase()}`} onClick={() => setQuickColor(color.name)}><span style={{ backgroundColor: color.value }} /></button>)}</div><div className="plate" style={{ minHeight:65,width:"100%",marginTop:14,borderColor:selectedColor(quickColor).value }}><b style={{fontSize:17,color:selectedColor(quickColor).value}}>{quickName.trim() || "YOUR NAME"}</b></div></>}<div className="quick-price-row"><strong className="price">{money(quickView.price)}</strong><div className="quantity" aria-label="Quantity"><button type="button" aria-label="Decrease quantity" disabled={quickQuantity <= 1} data-testid="button-quick-quantity-decrease" onClick={() => setQuickQuantity((value) => Math.max(1, value - 1))}><Minus size={14} /></button><span data-testid="text-quick-quantity">{quickQuantity}</span><button type="button" aria-label="Increase quantity" data-testid="button-quick-quantity-increase" onClick={() => setQuickQuantity((value) => value + 1)}><Plus size={14} /></button></div></div><div className="quick-actions-row"><button className="quick-add" type="button" disabled={quickView.customizable && !quickName.trim()} data-testid="button-quick-add-to-cart" onClick={() => addToCart(quickView, quickView.customizable ? quickName : undefined, quickQuantity, quickView.customizable ? quickColor : undefined)}><span>Add to Cart</span><span>{money(quickView.price * quickQuantity)}</span></button><button className="quick-buy-now" type="button" disabled={quickView.customizable && !quickName.trim()} data-testid="button-quick-buy-now" onClick={() => buyNow(quickView, quickView.customizable ? quickName : undefined, quickQuantity, quickView.customizable ? quickColor : undefined)}><span>Buy now</span><ArrowRight size={15} /></button></div>{quickView.customizable && !quickName.trim() && <small className="field-hint quick-name-hint" role="status">Type a name to continue</small>}</div></div></div>}
      {cartOpen && <div className="drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false); }} onKeyDown={backdropKey}><aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title" tabIndex={-1} ref={dialogRef}><div className="drawer-head"><div><span className="kicker">YOUR NEXT FAVORITE</span><h2 id="cart-title">Your bag <small>{count} {count === 1 ? "item" : "items"}</small></h2></div><button className="close-btn" style={{ position:"static" }} type="button" aria-label="Close bag" data-testid="button-close-cart" onClick={() => setCartOpen(false)}><X size={19} /></button></div><div className="drawer-lines">{cart.length ? cart.map((line, index) => { const product = products.find((item) => item.id === line.productId); if (!product) return null; return <div className="cart-line" key={`${line.productId}-${line.customText}-${line.color}-${index}`} data-testid={`cart-item-${product.id}-${index}`}><img src={product.images[0]} alt="" /><div className="line-info"><b>{product.name}</b>{line.customText && <small>{line.customText} · {line.color}</small>}<strong>{money(product.price * line.quantity)}</strong><div className="line-controls"><div className="quantity"><button type="button" aria-label={`Decrease ${product.name} quantity`} data-testid={`button-quantity-decrease-${index}`} onClick={() => updateQuantity(line, -1)}><Minus size={13} /></button><span>{line.quantity}</span><button type="button" aria-label={`Increase ${product.name} quantity`} data-testid={`button-quantity-increase-${index}`} onClick={() => updateQuantity(line, 1)}><Plus size={13} /></button></div><button className="remove" type="button" aria-label={`Remove ${product.name} from bag`} data-testid={`button-remove-cart-${index}`} onClick={() => removeLine(line)}><Trash2 size={13} /> Remove</button></div></div></div>; }) : <div className="cart-empty"><ShoppingBag size={26} /><h3>Your bag is waiting.</h3><p>Add a little loot for your setup.</p></div>}</div><div className="drawer-footer"><div className="subtotal"><span>Subtotal</span><strong data-testid="text-cart-subtotal">{money(subtotal)}</strong></div><button className="checkout-btn" type="button" disabled={!cart.length} data-testid="button-go-checkout" onClick={beginCheckout}><span>Continue to checkout</span><ArrowRight size={17} /></button><button className="continue" type="button" data-testid="button-continue-shopping" onClick={() => setCartOpen(false)}>Continue shopping</button></div></aside></div>}
      {authLayer}
    </main>
  );
}

function LogoMark() {
  return <img className="brand-mark" src="/images/loot-chest.png" alt="" aria-hidden="true" />;
}
