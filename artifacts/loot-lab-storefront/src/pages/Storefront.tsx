import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Heart, LogOut, Menu, Minus, Package, Plus, Printer, Search, ShoppingBag, Trash2, UserRound, X } from "lucide-react";
import type { Product } from "../products.js";
import { useProducts } from "../hooks/use-products";
import { useAuthSession } from "../hooks/use-auth-session";
import { AccountPanel } from "../components/account-panel";
import { AuthDialog, type AuthMode, type AuthSuccess } from "../components/auth-dialog";
import { supabase } from "../lib/supabase";

type CartLine = { productId: string; quantity: number; customText?: string; color?: string };
type Stage = "shop" | "checkout" | "success";
type ColorOption = { name: string; value: string; shadow: string };
type AccountAction = "profile" | "favorites" | "orders" | "logout";
type AuthToast = { mode: "signup" | "login" | "error"; message: string; detail?: string };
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
const getSaved = <T,>(key: string, fallback: T): T => {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback; } catch { return fallback; }
};
const money = (amount: number) => `KWD ${amount.toFixed(3)}`;

export default function Storefront() {
  const { products, nameplateProduct, status: productsStatus, showLoading, retry } = useProducts();
  const { user, isAuthReady } = useAuthSession();
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [category, setCategory] = useState<"All" | Product["category"]>("All");
  const [favorites, setFavorites] = useState<string[]>(() => getSaved("loot-lab-favorites", []));
  const [cart, setCart] = useState<CartLine[]>(() => getSaved("loot-lab-cart", []));
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [quickView, setQuickView] = useState<Product | null>(null);
  const [quickImage, setQuickImage] = useState(0);
  const [quickName, setQuickName] = useState("");
  const [quickColor, setQuickColor] = useState(colors[0].name);
  const [quickQuantity, setQuickQuantity] = useState(1);
  const [buildName, setBuildName] = useState("");
  const [buildColor, setBuildColor] = useState(colors[0].name);
  const [stage, setStage] = useState<Stage>("shop");
  const [showAll, setShowAll] = useState(false);
  const [orderRef, setOrderRef] = useState("");
  const [checkoutFieldErrors, setCheckoutFieldErrors] = useState<Partial<Record<"name" | "phone" | "area", string>>>({});
  const [checkout, setCheckout] = useState({ name: "", phone: "", area: "", fulfillment: "Delivery", payment: "Cash on Delivery" });
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authInitialName, setAuthInitialName] = useState("");
  const [authToast, setAuthToast] = useState<AuthToast | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [accountPanel, setAccountPanel] = useState<"profile" | "orders" | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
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
  const accountName = user
    ? String(user.user_metadata?.display_name ?? "").trim() || user.email || "Loot Hunter"
    : "";
  const accountInitial = accountName.slice(0, 1).toUpperCase();

  useEffect(() => { try { localStorage.setItem("loot-lab-favorites", JSON.stringify(favorites)); } catch { /* local-only preference */ } }, [favorites]);
  useEffect(() => { try { localStorage.setItem("loot-lab-cart", JSON.stringify(cart)); } catch { /* cart remains in memory */ } }, [cart]);
  useEffect(() => {
    if (!authToast) return;
    const timer = window.setTimeout(() => setAuthToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [authToast]);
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

  function toggleFavorite(id: string) {
    setFavorites((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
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
  function openAuth(mode: AuthMode, initialName = "") {
    setAuthInitialName(initialName);
    setAuthMode(mode);
    setAuthOpen(true);
    setAccountMenuOpen(false);
    setMobileMenu(false);
  }
  function handleAuthSuccess(result: AuthSuccess) {
    setAuthOpen(false);
    // Auth updates the account display only; cart and favorites stay in local storage.
    setAuthToast({
      mode: result.mode,
      message:
        result.mode === "signup"
          ? `Welcome to the guild, ${result.displayName}! 🗝️`
          : `Welcome back, ${result.displayName}!`,
      detail: result.needsEmailConfirmation ? "Check your inbox to confirm your account." : undefined,
    });
  }
  async function handleAccountAction(action: AccountAction) {
    setAccountMenuOpen(false);
    setMobileMenu(false);
    if (action === "profile" || action === "orders") {
      setAccountPanel(action);
      return;
    }
    if (action === "favorites") {
      setFavoritesOpen(true);
      return;
    }
    if (!supabase) {
      setAuthToast({ mode: "error", message: "Connection problem. Please try again." });
      return;
    }
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch {
      setAuthToast({ mode: "error", message: "We couldn't log out. Please try again." });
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
          view={accountPanel}
          displayName={accountName}
          email={user.email ?? ""}
          onClose={() => setAccountPanel(null)}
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
    if (key === "name" || key === "phone" || key === "area") {
      setCheckoutFieldErrors((current) => current[key] ? { ...current, [key]: undefined } : current);
    }
  }
  function placeOrder(event: FormEvent<HTMLFormElement>) {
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
      requestAnimationFrame(() => {
        const field = checkoutFieldRefs.current[firstInvalid];
        field?.scrollIntoView({ behavior: "smooth", block: "center" });
        field?.focus({ preventScroll: true });
      });
      return;
    }
    setOrderRef(`LL-${Date.now().toString(36).toUpperCase().slice(-6)}`);
    setCart([]); setStage("success"); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function backdropKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") { setQuickView(null); setCartOpen(false); }
  }
  const selectedColor = (name: string) => colors.find((color) => color.name === name) ?? colors[0];

  if (stage === "checkout") return (
    <main className="loot">
      <div className="checkout-page">
        <header className="checkout-header">
          <a className="brand" href="#top" onClick={(event) => { event.preventDefault(); setStage("shop"); }} aria-label="LOOT LAB home" data-testid="link-home-checkout"><LogoMark /><span>LOOT <b>LAB</b></span></a>
          <span className="step">01 / CHECKOUT</span>
        </header>
        <button className="back-link" type="button" data-testid="button-back-to-shop" onClick={() => setStage("shop")}><ArrowLeft size={16} /> Back to the drop</button>
        <div className="checkout-layout">
          <section className="checkout-form">
            <span className="kicker">NO ACCOUNT NEEDED</span><h1>Secure your <em>loot.</em></h1>
            <p>A few details, then your next favorite is on its way.</p>
            <form onSubmit={placeOrder} noValidate>
              <div className="checkout-fields">
                <label><span>Your name</span><input ref={(element) => { checkoutFieldRefs.current.name = element; }} id="checkout-name" data-testid="input-checkout-name" autoComplete="name" required aria-invalid={Boolean(checkoutFieldErrors.name)} aria-describedby={checkoutFieldErrors.name ? "checkout-name-error" : undefined} value={checkout.name} onChange={(e) => updateCheckout("name", e.target.value)} placeholder="Name for the order" />{checkoutFieldErrors.name && <small className="field-error" id="checkout-name-error" role="alert">{checkoutFieldErrors.name}</small>}</label>
                <label><span>Phone number</span><input ref={(element) => { checkoutFieldRefs.current.phone = element; }} id="checkout-phone" data-testid="input-checkout-phone" autoComplete="tel" inputMode="tel" required aria-invalid={Boolean(checkoutFieldErrors.phone)} aria-describedby={checkoutFieldErrors.phone ? "checkout-phone-error" : undefined} value={checkout.phone} onChange={(e) => updateCheckout("phone", e.target.value)} placeholder="+965 5XXX XXXX" />{checkoutFieldErrors.phone && <small className="field-error" id="checkout-phone-error" role="alert">{checkoutFieldErrors.phone}</small>}</label>
                <label><span>Area in Kuwait</span><select ref={(element) => { checkoutFieldRefs.current.area = element; }} id="checkout-area" data-testid="select-checkout-area" required aria-invalid={Boolean(checkoutFieldErrors.area)} aria-describedby={checkoutFieldErrors.area ? "checkout-area-error" : undefined} value={checkout.area} onChange={(e) => updateCheckout("area", e.target.value)}><option value="" disabled>Select your area</option>{["Salmiya", "Hawally", "Kuwait City", "Farwaniya", "Jahra", "Ahmadi", "Mubarak Al-Kabeer", "Other"].map((area) => <option key={area}>{area}</option>)}</select>{checkoutFieldErrors.area && <small className="field-error" id="checkout-area-error" role="alert">{checkoutFieldErrors.area}</small>}</label>
              </div>
              <fieldset className="choices"><legend>Get your order</legend><div className="choice-grid">{["Delivery", "Pickup"].map((option) => <button key={option} type="button" className={`choice${checkout.fulfillment === option ? " selected" : ""}`} aria-pressed={checkout.fulfillment === option} data-testid={`button-fulfillment-${option.toLowerCase()}`} onClick={() => updateCheckout("fulfillment", option)}><span className="choice-dot" /><span><b>{option}</b><small>{option === "Delivery" ? "To your Kuwait address" : "Collect it locally"}</small></span></button>)}</div></fieldset>
              <fieldset className="choices"><legend>Payment</legend><div className="choice-grid">{["Cash on Delivery", "KNET"].map((option) => <button key={option} type="button" className={`choice${checkout.payment === option ? " selected" : ""}`} aria-pressed={checkout.payment === option} data-testid={`button-payment-${option.toLowerCase().replaceAll(" ", "-")}`} onClick={() => updateCheckout("payment", option)}><span className="choice-dot" /><span><b>{option}</b><small>{option === "KNET" ? "Selected at confirmation" : "Pay when it arrives"}</small></span></button>)}</div><small className="payment-note">Demo only — no payment is collected or processed here. Payment choice is visual only.</small></fieldset>
              <button className="checkout-btn place-order" type="submit" data-testid="button-place-order"><span>Place Order</span><ArrowRight size={17} /></button>
            </form>
          </section>
          <aside className="order-summary"><div className="summary-head"><h2>Order summary</h2><span>{count} {count === 1 ? "item" : "items"}</span></div>
            <ul className="summary-list">{cart.map((line, index) => { const product = products.find((item) => item.id === line.productId); if (!product) return null; return <li key={`${line.productId}-${line.customText}-${index}`} data-testid={`summary-item-${product.id}`}><img src={product.images[0]} alt="" /><span className="summary-product"><b>{product.name}</b>{line.customText && <small>{line.customText} · {line.color}</small>}<small>Qty {line.quantity}</small></span><strong>{money(product.price * line.quantity)}</strong></li>; })}</ul>
            <div className="summary-total"><span>Subtotal</span><strong>{money(subtotal)}</strong></div><p className="payment-note">Delivery details will be confirmed with you after placing the order.</p>
          </aside>
        </div>
      </div>
    </main>
  );
  if (stage === "success") return (
    <main className="loot">
      <section className="success">
        <a className="brand" href="#top" onClick={(event) => { event.preventDefault(); setStage("shop"); }} aria-label="LOOT LAB home"><LogoMark /><span>LOOT <b>LAB</b></span></a>
        <div className="success-mark"><Check size={30} /></div>
        <span className="kicker">QUEST CLEAR / ORDER RECEIVED</span>
        <h1>Quest complete!<br /><em>Your loot is on the way.</em></h1>
        <p>Thanks, {checkout.name}. The LOOT LAB team will be in touch about your order.</p>
        <div className="order-ref"><small>ORDER REFERENCE</small><b data-testid="text-order-reference">{orderRef}</b></div>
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
        <button className="primary-cta" type="button" data-testid="button-return-to-shop" onClick={() => { setStage("shop"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Back to shop <ArrowRight size={17} /></button>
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
            <button className="icon-btn" type="button" aria-label={`Favorites, ${favorites.length} items`} aria-expanded={favoritesOpen} data-testid="button-open-favorites" onClick={() => { setFavoritesOpen((open) => !open); setCartOpen(false); }}><Heart size={19} /><span className="count">{favorites.length}</span></button>
            <button className="icon-btn" type="button" aria-label={`Open bag, ${count} items`} data-testid="button-open-cart" onClick={() => { setFavoritesOpen(false); setCartOpen(true); }}><ShoppingBag size={19} /><span className="count">{count}</span></button>
            <div className="desktop-auth" ref={accountMenuRef}>
              {isAuthReady ? user ? (
                <>
                  <button
                    className="account-trigger"
                    type="button"
                    aria-label={`Account menu for ${accountName}`}
                    aria-expanded={accountMenuOpen}
                    data-testid="button-account-menu"
                    onClick={() => setAccountMenuOpen((open) => !open)}
                  >
                    <span className="account-avatar">{accountInitial}</span>
                    <span className="account-trigger-name">{accountName}</span>
                    <ChevronDown size={14} />
                  </button>
                  {accountMenuOpen && <div className="account-menu" role="menu" aria-label="Account menu">{renderAccountActions("account-menu-actions")}</div>}
                </>
              ) : (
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
            {isAuthReady && (user ? (
              <>
                <div className="mobile-account-summary"><span className="account-avatar">{accountInitial}</span><span>{accountName}</span></div>
                {renderAccountActions("mobile-account-actions")}
              </>
            ) : (
              <button className="mobile-auth-button" type="button" data-testid="button-mobile-login" onClick={() => openAuth("login")}>Log in <ArrowRight size={16} /></button>
            ))}
          </nav>
        )}
        {favoritesOpen && <aside className="favorites-pop" aria-label="Your favorites"><div className="drawer-head"><div><span className="kicker">SAVED FOR LATER</span><h2>Your favorites <small>{favoriteProducts.length}</small></h2></div><button className="icon-btn" type="button" aria-label="Close favorites" data-testid="button-close-favorites" onClick={() => setFavoritesOpen(false)}><X size={18} /></button></div>{favoriteProducts.length ? favoriteProducts.map((product) => <div className="favorite-row" key={product.id} data-testid={`favorite-item-${product.id}`}><img src={product.images[0]} alt="" /><div><b>{product.name}</b><small>{money(product.price)}</small></div><button className="small-action secondary" type="button" data-testid={`button-favorite-add-${product.id}`} onClick={() => addToCart(product)}>Add</button><button className="icon-btn" type="button" aria-label={`Remove ${product.name} from favorites`} data-testid={`button-unfavorite-${product.id}`} onClick={() => toggleFavorite(product.id)}><Heart size={16} fill="currentColor" /></button></div>) : <div className="favorites-empty"><Heart size={24} /><h3>No saved loot yet.</h3><p>Tap a heart to keep a piece close.</p></div>}</aside>}
      </header>
      <section className="hero" aria-labelledby="hero-title"><div className="hero-grid" aria-hidden="true" /><div className="hero-inner"><div className="hero-copy"><span className="eyebrow"><i /> MADE IN KUWAIT, MADE FOR YOUR WORLD</span><h1 id="hero-title">Built Layer by Layer,<br /><em>Loved Level by Level.</em></h1><p>3D-printed decor and merch for gamers and anime fans.</p><div className="hero-actions"><a className="primary-cta" href="#products" data-testid="link-hero-shop">Shop the Drop <ArrowRight size={18} /></a><a className="custom-link" href="#custom" data-testid="link-hero-custom">or design your own <span>→</span></a></div></div><div className="hero-art"><div className="orbit" /><div className="orbit cyan" /><img src="/images/loot-lab-hero-chest.png" alt="Magenta and cyan 3D-printed LOOT LAB treasure chest" /><span className="stamp">PRINTED<br />IN LAYERS</span></div></div></section>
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

      {quickView && <div className="overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setQuickView(null); }} onKeyDown={backdropKey}><div className="quick-view" role="dialog" aria-modal="true" aria-labelledby="quick-title" aria-describedby="quick-description" tabIndex={-1} ref={dialogRef}><button className="close-btn" type="button" aria-label="Close product details" data-testid="button-close-quick-view" onClick={() => setQuickView(null)}><X size={19} /></button><div className="quick-gallery"><div className="quick-image"><img src={quickView.images[quickImage]} alt={`${quickView.name} ${quickImage === 0 ? "front view" : "detail view"}`} data-testid="img-quick-view" /></div><div className="thumbs">{quickView.images.map((image, index) => <button className={`thumb${quickImage === index ? " active" : ""}`} key={image} type="button" aria-label={`Show ${index === 0 ? "front" : "detail"} image`} aria-pressed={quickImage === index} data-testid={`button-quick-image-${index}`} onClick={() => setQuickImage(index)}><img src={image} alt="" /></button>)}</div></div><div className="quick-copy"><span className="kicker">{quickView.category.toUpperCase()} / {quickView.badge ?? "LOOT LAB ORIGINAL"}</span><h2 id="quick-title">{quickView.name}</h2><p id="quick-description">{quickView.description}</p>{quickView.customizable && <><label htmlFor="quick-custom-name">Your name <small>{quickName.length}/14</small></label><input id="quick-custom-name" type="text" maxLength={14} placeholder="TYPE YOUR NAME" value={quickName} data-testid="input-quick-name" onChange={(event) => setQuickName(event.target.value)} /><span className="color-label">Choose a print color</span><div className="swatches" role="group" aria-label="Choose custom nameplate color">{colors.map((color) => <button className={`swatch${quickColor === color.name ? " active" : ""}`} key={color.name} type="button" aria-label={`${color.name} print color`} aria-pressed={quickColor === color.name} data-testid={`button-quick-color-${color.name.toLowerCase()}`} onClick={() => setQuickColor(color.name)}><span style={{ backgroundColor: color.value }} /></button>)}</div><div className="plate" style={{ minHeight:65,width:"100%",marginTop:14,borderColor:selectedColor(quickColor).value }}><b style={{fontSize:17,color:selectedColor(quickColor).value}}>{quickName.trim() || "YOUR NAME"}</b></div></>}<div className="quick-price-row"><strong className="price">{money(quickView.price)}</strong><div className="quantity" aria-label="Quantity"><button type="button" aria-label="Decrease quantity" disabled={quickQuantity <= 1} data-testid="button-quick-quantity-decrease" onClick={() => setQuickQuantity((value) => Math.max(1, value - 1))}><Minus size={14} /></button><span data-testid="text-quick-quantity">{quickQuantity}</span><button type="button" aria-label="Increase quantity" data-testid="button-quick-quantity-increase" onClick={() => setQuickQuantity((value) => value + 1)}><Plus size={14} /></button></div></div><button className="quick-add" type="button" disabled={quickView.customizable && !quickName.trim()} data-testid="button-quick-add-to-cart" onClick={() => addToCart(quickView, quickView.customizable ? quickName : undefined, quickQuantity, quickView.customizable ? quickColor : undefined)}><span>Add to Cart</span><span>{money(quickView.price * quickQuantity)}</span></button>{quickView.customizable && !quickName.trim() && <small className="field-hint quick-name-hint" role="status">Type a name to continue</small>}</div></div></div>}
      {cartOpen && <div className="drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false); }} onKeyDown={backdropKey}><aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title" tabIndex={-1} ref={dialogRef}><div className="drawer-head"><div><span className="kicker">YOUR NEXT FAVORITE</span><h2 id="cart-title">Your bag <small>{count} {count === 1 ? "item" : "items"}</small></h2></div><button className="close-btn" style={{ position:"static" }} type="button" aria-label="Close bag" data-testid="button-close-cart" onClick={() => setCartOpen(false)}><X size={19} /></button></div><div className="drawer-lines">{cart.length ? cart.map((line, index) => { const product = products.find((item) => item.id === line.productId); if (!product) return null; return <div className="cart-line" key={`${line.productId}-${line.customText}-${line.color}-${index}`} data-testid={`cart-item-${product.id}-${index}`}><img src={product.images[0]} alt="" /><div className="line-info"><b>{product.name}</b>{line.customText && <small>{line.customText} · {line.color}</small>}<strong>{money(product.price * line.quantity)}</strong><div className="line-controls"><div className="quantity"><button type="button" aria-label={`Decrease ${product.name} quantity`} data-testid={`button-quantity-decrease-${index}`} onClick={() => updateQuantity(line, -1)}><Minus size={13} /></button><span>{line.quantity}</span><button type="button" aria-label={`Increase ${product.name} quantity`} data-testid={`button-quantity-increase-${index}`} onClick={() => updateQuantity(line, 1)}><Plus size={13} /></button></div><button className="remove" type="button" aria-label={`Remove ${product.name} from bag`} data-testid={`button-remove-cart-${index}`} onClick={() => removeLine(line)}><Trash2 size={13} /> Remove</button></div></div></div>; }) : <div className="cart-empty"><ShoppingBag size={26} /><h3>Your bag is waiting.</h3><p>Add a little loot for your setup.</p></div>}</div><div className="drawer-footer"><div className="subtotal"><span>Subtotal</span><strong data-testid="text-cart-subtotal">{money(subtotal)}</strong></div><button className="checkout-btn" type="button" disabled={!cart.length} data-testid="button-go-checkout" onClick={() => { setCartOpen(false); setStage("checkout"); window.scrollTo({ top:0, behavior:"smooth" }); }}><span>Continue to checkout</span><ArrowRight size={17} /></button><button className="continue" type="button" data-testid="button-continue-shopping" onClick={() => setCartOpen(false)}>Continue shopping</button></div></aside></div>}
      {authLayer}
    </main>
  );
}

function LogoMark() {
  return <svg className="brand-mark" viewBox="0 0 48 40" role="img" aria-label="Pixel-art loot chest"><path d="M9 7h5V4h20v3h5v4h4v19h-4v4H9v-4H5V11h4z" fill="#181A2B" stroke="#FF2E88" strokeWidth="2" strokeLinejoin="miter" /><path d="M10 13h28M8 18h32M8 23h32M10 28h28" stroke="#FF2E88" strokeWidth="2" /><path d="M21 18v10h6V18M21 22h6" fill="none" stroke="#2EE6D6" strokeWidth="2" /><path d="M14 7h20" stroke="#2EE6D6" strokeWidth="2" /></svg>;
}
