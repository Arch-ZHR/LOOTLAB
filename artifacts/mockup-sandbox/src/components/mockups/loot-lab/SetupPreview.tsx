import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Gamepad2, Heart, Instagram, Menu, Minus, Palette, Plus, Printer, Search, ShoppingBag, Trash2, X } from "lucide-react";
import { products, type Product } from "./products.js";
import "./_group.css";
import "./SetupPreview.css";

type Category = Product["category"];
type CartLine = { productId: string; quantity: number; customText?: string; color?: string; unitPrice?: number };
type CheckoutStage = "shop" | "checkout" | "success";

const customNameplateColors = [
  { name: "Magenta", value: "#FF2E88", shadow: "#8E174E" },
  { name: "Cyan", value: "#2EE6D6", shadow: "#116F69" },
  { name: "Lilac", value: "#B89CFF", shadow: "#59419A" },
  { name: "Tangerine", value: "#FFAA54", shadow: "#9A4C18" },
] as const;

function readLocal<T>(key: string, fallback: T): T {
  try {
    if (typeof window === "undefined") return fallback;
    const saved = window.localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function SetupPreview() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<"All" | Category>("All");
  const [showAll, setShowAll] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => readLocal("loot-lab-favorites", []));
  const [cartLines, setCartLines] = useState<CartLine[]>(() => readLocal("loot-lab-cart", []));
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [quickView, setQuickView] = useState<Product | null>(null);
  const [customText, setCustomText] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutStage, setCheckoutStage] = useState<CheckoutStage>("shop");
  const [quickQuantity, setQuickQuantity] = useState(1);
  const [selectedColor, setSelectedColor] = useState("Magenta");
  const [activeImage, setActiveImage] = useState(0);
  const [showAcquiredLine, setShowAcquiredLine] = useState(false);
  const [cartBouncing, setCartBouncing] = useState(false);
  const [orderNumber, setOrderNumber] = useState("");
  const [buildName, setBuildName] = useState("");
  const [buildNameColor, setBuildNameColor] = useState<(typeof customNameplateColors)[number]["name"]>("Magenta");
  const [checkoutForm, setCheckoutForm] = useState({
    name: "",
    phone: "",
    area: "",
    fulfillment: "Delivery",
    payment: "Cash on Delivery",
  });

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory = activeCategory === "All" || product.category === activeCategory;
      const matchesSearch = !query || `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, searchQuery]);

  const visibleProducts = showAll ? filteredProducts : filteredProducts.slice(0, 8);
  const favoriteProducts = products.filter((product) => favoriteIds.includes(product.id));
  const cartCount = cartLines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = cartLines.reduce((sum, line) => {
    const product = products.find((item) => item.id === line.productId);
    return sum + (line.unitPrice ?? product?.price ?? 0) * line.quantity;
  }, 0);

  useEffect(() => {
    try {
      window.localStorage.setItem("loot-lab-favorites", JSON.stringify(favoriteIds));
    } catch {
      setStatusMessage("Favorites stay on this device when local storage is available.");
    }
  }, [favoriteIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem("loot-lab-cart", JSON.stringify(cartLines));
    } catch {
      setStatusMessage("Your bag could not be saved on this device.");
    }
  }, [cartLines]);

  useEffect(() => {
    setShowAll(false);
  }, [activeCategory, searchQuery]);

  useEffect(() => {
    if (!quickView && !cartOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setQuickView(null);
        setCartOpen(false);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [quickView, cartOpen]);

  useEffect(() => {
    if (!showAcquiredLine) return;
    const timer = window.setTimeout(() => setShowAcquiredLine(false), 2000);
    return () => window.clearTimeout(timer);
  }, [showAcquiredLine]);

  useEffect(() => {
    if (!cartBouncing) return;
    const timer = window.setTimeout(() => setCartBouncing(false), 520);
    return () => window.clearTimeout(timer);
  }, [cartBouncing]);

  function closeMobileMenu() {
    setMobileMenuOpen(false);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
  }

  function toggleFavorite(productId: string) {
    setFavoriteIds((current) => current.includes(productId)
      ? current.filter((id) => id !== productId)
      : [...current, productId]);
  }

  function addToCart(product: Product, personalization?: string, quantity = 1, color?: string, unitPrice?: number) {
    const text = personalization?.trim() || undefined;
    const itemColor = product.customizable ? color : undefined;
    setCartLines((current) => {
      const existing = current.find((line) => line.productId === product.id && line.customText === text && line.color === itemColor && line.unitPrice === unitPrice);
      return existing
        ? current.map((line) => line === existing ? { ...line, quantity: line.quantity + quantity } : line)
        : [...current, { productId: product.id, quantity, customText: text, color: itemColor, unitPrice }];
    });
    setShowAcquiredLine(true);
    setCartBouncing(true);
    setCartOpen(true);
    setQuickView(null);
    setCustomText("");
    setQuickQuantity(1);
  }

  function addCustomNameplateToCart() {
    const nameplate = products.find((product) => product.id === "custom-gamer-nameplate");
    if (!nameplate || !buildName.trim()) return;
    addToCart(nameplate, buildName.trim(), 1, buildNameColor, 6);
  }

  function openProduct(product: Product) {
    setCustomText("");
    setQuickQuantity(1);
    setSelectedColor("Magenta");
    setActiveImage(0);
    setQuickView(product);
  }

  function changeCartQuantity(productId: string, customTextValue: string | undefined, color: string | undefined, delta: number, unitPrice: number | undefined) {
    setCartLines((current) => current
      .map((line) => line.productId === productId && line.customText === customTextValue && line.color === color && line.unitPrice === unitPrice
        ? { ...line, quantity: line.quantity + delta }
        : line)
      .filter((line) => line.quantity > 0));
  }

  function removeCartLine(lineToRemove: CartLine) {
    setCartLines((current) => current.filter((line) => !(
      line.productId === lineToRemove.productId &&
      line.customText === lineToRemove.customText &&
      line.color === lineToRemove.color &&
      line.unitPrice === lineToRemove.unitPrice
    )));
  }

  function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOrderNumber(`LL-${Date.now().toString(36).toUpperCase().slice(-6)}`);
    setCartLines([]);
    setCartOpen(false);
    setCheckoutStage("success");
  }

  function updateCheckout(field: keyof typeof checkoutForm, value: string) {
    setCheckoutForm((current) => ({ ...current, [field]: value }));
  }

  if (checkoutStage === "checkout") {
    return (
      <main className="loot-preview">
        <div className="loot-checkout-page">
          <header className="loot-checkout-header">
            <a className="loot-logo" href="#top" onClick={(event) => { event.preventDefault(); setCheckoutStage("shop"); }}>
              <span className="loot-logo-wordmark">LOOT <b>LAB</b></span>
            </a>
            <span className="loot-checkout-step">01 / CHECKOUT</span>
          </header>
          <button className="loot-back-link" type="button" onClick={() => setCheckoutStage("shop")}>
            <ArrowLeft size={16} /> Back to the drop
          </button>
          <div className="loot-checkout-layout">
            <section className="loot-checkout-form-panel">
              <span className="loot-products-kicker">NO ACCOUNT NEEDED</span>
              <h1>Secure your <em>loot.</em></h1>
              <p className="loot-checkout-intro">A few details, then your next favorite is on its way.</p>
              <form onSubmit={placeOrder}>
                <div className="loot-checkout-fields">
                  <label>
                    <span>Your name</span>
                    <input autoComplete="name" required value={checkoutForm.name} onChange={(event) => updateCheckout("name", event.target.value)} placeholder="Name for the order" />
                  </label>
                  <label>
                    <span>Phone number</span>
                    <input autoComplete="tel" inputMode="tel" required value={checkoutForm.phone} onChange={(event) => updateCheckout("phone", event.target.value)} placeholder="+965 5XXX XXXX" />
                  </label>
                  <label>
                    <span>Area in Kuwait</span>
                    <select required value={checkoutForm.area} onChange={(event) => updateCheckout("area", event.target.value)}>
                      <option value="" disabled>Select your area</option>
                      {["Salmiya", "Hawally", "Kuwait City", "Farwaniya", "Jahra", "Ahmadi", "Mubarak Al-Kabeer", "Other"].map((area) => <option key={area} value={area}>{area}</option>)}
                    </select>
                  </label>
                </div>
                <fieldset className="loot-checkout-choice-group">
                  <legend>Get your order</legend>
                  <div className="loot-choice-options">
                    {["Delivery", "Pickup"].map((option) => (
                      <button className={`loot-choice-card${checkoutForm.fulfillment === option ? " is-selected" : ""}`} key={option} type="button" aria-pressed={checkoutForm.fulfillment === option} onClick={() => updateCheckout("fulfillment", option)}>
                        <span className="loot-choice-indicator" />
                        <span><b>{option}</b><small>{option === "Delivery" ? "To your Kuwait address" : "Collect it locally"}</small></span>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="loot-checkout-choice-group">
                  <legend>Payment</legend>
                  <div className="loot-choice-options">
                    {["Cash on Delivery", "KNET"].map((option) => (
                      <button className={`loot-choice-card${checkoutForm.payment === option ? " is-selected" : ""}`} key={option} type="button" aria-pressed={checkoutForm.payment === option} onClick={() => updateCheckout("payment", option)}>
                        <span className="loot-choice-indicator" />
                        <span><b>{option}</b><small>{option === "KNET" ? "Selected at confirmation" : "Pay when it arrives"}</small></span>
                      </button>
                    ))}
                  </div>
                  <small className="loot-payment-note">Payment is confirmed with the LOOT LAB team. No payment is collected here.</small>
                </fieldset>
                <button className="loot-place-order" type="submit">
                  Place Order <ArrowRight size={17} />
                </button>
              </form>
            </section>
            <aside className="loot-order-summary">
              <div className="loot-summary-heading"><h2>Order summary</h2><span>{cartCount} {cartCount === 1 ? "item" : "items"}</span></div>
              <ul>
                {cartLines.map((line, index) => {
                  const product = products.find((item) => item.id === line.productId);
                  if (!product) return null;
                  return (
                    <li key={`${line.productId}-${index}`}>
                      <img src={product.images[0]} alt="" />
                      <span className="loot-summary-product"><b>{product.name}</b>{line.customText && <small>{line.customText} · {line.color}</small>}<small>Qty {line.quantity}</small></span>
                      <strong>KWD {((line.unitPrice ?? product.price) * line.quantity).toFixed(3)}</strong>
                    </li>
                  );
                })}
              </ul>
              <div className="loot-summary-total"><span>Subtotal</span><strong>KWD {subtotal.toFixed(3)}</strong></div>
              <p>Delivery details will be confirmed with you after placing the order.</p>
            </aside>
          </div>
        </div>
      </main>
    );
  }

  if (checkoutStage === "success") {
    return (
      <main className="loot-preview">
        <section className="loot-success-screen">
          <a className="loot-logo loot-success-logo" href="#top" onClick={(event) => { event.preventDefault(); setCheckoutStage("shop"); }}>
            <span className="loot-logo-wordmark">LOOT <b>LAB</b></span>
          </a>
          <div className="loot-success-mark"><Check size={32} strokeWidth={1.6} /></div>
          <span className="loot-products-kicker">QUEST CLEAR / ORDER RECEIVED</span>
          <h1>Quest complete!<br /><em>Your loot is on the way 🎮</em></h1>
          <p>Thanks, {checkoutForm.name}. The LOOT LAB team will be in touch about your order.</p>
          <div className="loot-order-number"><span>ORDER NUMBER</span><b>{orderNumber}</b></div>
          <button className="loot-place-order loot-back-to-shop" type="button" onClick={() => { setCheckoutStage("shop"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
            Back to shop <ArrowRight size={17} />
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="loot-preview">
      <header className="loot-sticky-header">
        <div className="loot-header-inner">
          <a className="loot-logo" href="#top" aria-label="LOOT LAB home">
            <svg className="loot-logo-mark" viewBox="0 0 48 40" role="img" aria-label="Pixel-art loot chest">
              <path d="M9 7h5V4h20v3h5v4h4v19h-4v4H9v-4H5V11h4z" fill="#181A2B" stroke="#FF2E88" strokeWidth="2" strokeLinejoin="miter" />
              <path d="M10 13h28M8 18h32M8 23h32M10 28h28" stroke="#FF2E88" strokeWidth="2" />
              <path d="M21 18v10h6V18M21 22h6" fill="none" stroke="#2EE6D6" strokeWidth="2" />
              <path d="M14 7h20" stroke="#2EE6D6" strokeWidth="2" />
            </svg>
            <span className="loot-logo-wordmark">LOOT <b>LAB</b></span>
          </a>

          <nav className="loot-desktop-nav" aria-label="Main navigation">
            <a href="#products">Shop</a>
            <a href="#custom">Custom Prints</a>
          </nav>

          <div className="loot-header-actions">
            <button
              className={`loot-icon-button${searchOpen ? " is-active" : ""}`}
              type="button"
              aria-label={searchOpen ? "Close search" : "Open search"}
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen((open) => !open)}
            >
              {searchOpen ? <X size={19} strokeWidth={1.8} /> : <Search size={19} strokeWidth={1.8} />}
            </button>
            <button
              className={`loot-icon-button loot-desktop-action${favoritesOpen ? " is-active" : ""}`}
              type="button"
              aria-label={`Favorites, ${favoriteIds.length} items`}
              aria-expanded={favoritesOpen}
              onClick={() => setFavoritesOpen((open) => !open)}
            >
              <Heart size={19} strokeWidth={1.8} />
              <span className="loot-cart-count">{favoriteIds.length}</span>
            </button>
            <button className={`loot-icon-button loot-cart-button${cartBouncing ? " is-bouncing" : ""}`} type="button" aria-label={`Open bag, ${cartCount} items`} onClick={() => { setFavoritesOpen(false); setCartOpen(true); }}>
              <ShoppingBag size={19} strokeWidth={1.8} />
              <span className="loot-cart-count">{cartCount}</span>
            </button>
            <button
              className="loot-icon-button loot-menu-toggle"
              type="button"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X size={21} strokeWidth={1.8} /> : <Menu size={21} strokeWidth={1.8} />}
            </button>
          </div>
        </div>

        {searchOpen && (
          <form className="loot-search-row" onSubmit={handleSearch}>
            <Search size={17} aria-hidden="true" />
            <input
              aria-label="Search products"
              autoFocus
              placeholder="Search the drop…"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery("")}>Clear</button>
            )}
            <button type="submit">View results</button>
          </form>
        )}

        {favoritesOpen && (
          <aside className="loot-favorites-panel" aria-label="Your favorites">
            <div className="loot-panel-heading">
              <div>
                <span className="loot-panel-kicker">SAVED FOR LATER</span>
                <h2>Your favorites <span>{favoriteProducts.length}</span></h2>
              </div>
              <button className="loot-panel-close" type="button" aria-label="Close favorites" onClick={() => setFavoritesOpen(false)}>
                <X size={18} />
              </button>
            </div>
            {favoriteProducts.length ? (
              <ul className="loot-favorite-list">
                {favoriteProducts.map((product) => (
                  <li key={product.id}>
                    <img src={product.images[0]} alt="" />
                    <div className="loot-favorite-details">
                      <span>{product.name}</span>
                      <b>KWD {product.price.toFixed(3)}</b>
                    </div>
                    <button className="loot-mini-add" type="button" onClick={() => addToCart(product)}>Add to Cart</button>
                    <button className="loot-panel-heart is-favorite" type="button" aria-label={`Remove ${product.name} from favorites`} onClick={() => toggleFavorite(product.id)}>
                      <Heart size={17} fill="currentColor" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="loot-favorites-empty">
                <Heart size={22} />
                <p>No saved loot yet.</p>
                <span>Tap a heart to keep a piece close.</span>
              </div>
            )}
          </aside>
        )}

        {mobileMenuOpen && (
          <nav className="loot-mobile-nav" aria-label="Mobile navigation">
            <a href="#products" onClick={closeMobileMenu}>Shop <ArrowRight size={16} /></a>
            <a href="#custom" onClick={closeMobileMenu}>Custom Prints <ArrowRight size={16} /></a>
          </nav>
        )}
      </header>

      <section className="loot-store-hero" id="top">
        <div className="loot-hero-grid" aria-hidden="true" />
        <div className="loot-hero-inner">
          <div className="loot-hero-copy">
            <span className="loot-hero-kicker"><i /> MADE IN KUWAIT, MADE FOR YOUR WORLD</span>
            <h1>Built Layer by Layer,<br /><em>Loved Level by Level.</em></h1>
            <p className="loot-hero-description">3D-printed decor and merch for gamers and anime fans.</p>
            <div className="loot-hero-actions">
              <a className="loot-shop-cta" href="#products">Shop the Drop <ArrowRight size={18} strokeWidth={2} /></a>
              <a className="loot-custom-link" href="#custom">or design your own <span aria-hidden="true">→</span></a>
            </div>
          </div>
          <div className="loot-hero-product">
            <div className="loot-product-orbit loot-orbit-pink" aria-hidden="true" />
            <div className="loot-product-orbit loot-orbit-cyan" aria-hidden="true" />
            <img
              className="loot-product-image"
              src="/__mockup/images/loot-lab-hero-chest.png"
              alt="Original magenta and cyan 3D-printed loot chest desk decoration"
            />
            <span className="loot-product-stamp">PRINTED<br />IN LAYERS</span>
          </div>
        </div>
      </section>

      <section className="loot-products-section" id="products" aria-label="Shop the drop">
        <div className="loot-products-heading">
          <div>
            <span className="loot-products-kicker">LOOT LAB / THE DROP</span>
            <h2>Find your <em>next favorite.</em></h2>
            <p>Freshly printed pieces for your setup.</p>
          </div>
          <span className="loot-products-count">{filteredProducts.length.toString().padStart(2, "0")} PIECES</span>
        </div>

        <div className="loot-shop-toolbar">
          <div className="loot-filter-tabs" role="tablist" aria-label="Filter products by category">
            {(["All", "Anime", "Gaming"] as const).map((category) => (
              <button
                className={`loot-filter-tab${activeCategory === category ? " is-active" : ""}`}
                type="button"
                role="tab"
                aria-selected={activeCategory === category}
                key={category}
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>
          <span className="loot-results-note">{searchQuery ? `RESULTS FOR “${searchQuery}”` : "MADE LOCALLY IN KUWAIT"}</span>
        </div>

        {statusMessage && <p className="loot-action-status" role="status">{statusMessage}</p>}

        {filteredProducts.length ? (
          <div className="loot-product-grid" aria-live="polite">
            {visibleProducts.map((product, index) => (
              <article
                className="loot-product-card"
                key={`${activeCategory}-${searchQuery}-${product.id}`}
                style={{ animationDelay: `${Math.min(index, 7) * 45}ms` }}
              >
                <div className="loot-card-image">
                  <button className="loot-product-image-trigger" type="button" aria-label={`Quick view ${product.name}`} onClick={() => openProduct(product)}>
                    <img className="loot-image-primary" src={product.images[0]} alt={product.name} loading="lazy" />
                    <img className="loot-image-secondary" src={product.images[1]} alt="" loading="lazy" />
                  </button>
                  {product.badge && <span className="loot-product-badge">{product.badge}</span>}
                  <button
                    className={`loot-favorite-button${favoriteIds.includes(product.id) ? " is-favorite" : ""}`}
                    type="button"
                    aria-label={`${favoriteIds.includes(product.id) ? "Remove" : "Add"} ${product.name} ${favoriteIds.includes(product.id) ? "from" : "to"} favorites`}
                    aria-pressed={favoriteIds.includes(product.id)}
                    onClick={() => toggleFavorite(product.id)}
                  >
                    <Heart size={18} strokeWidth={1.8} fill={favoriteIds.includes(product.id) ? "currentColor" : "none"} />
                  </button>
                </div>
                <div className="loot-card-copy">
                  <div className="loot-card-title-row">
                    <h3><button className="loot-product-name" type="button" onClick={() => openProduct(product)}>{product.name}</button></h3>
                    <span className="loot-card-category">{product.category}</span>
                  </div>
                  <p>{product.description}</p>
                  <div className="loot-card-purchase">
                    <span className="loot-card-price">KWD {product.price.toFixed(3)}</span>
                    <button
                      className={product.customizable ? "loot-card-button loot-card-button-secondary" : "loot-card-button"}
                      type="button"
                      onClick={() => product.customizable ? openProduct(product) : addToCart(product)}
                    >
                      {product.customizable ? "Customize" : "Add to Cart"}
                      {!product.customizable && <ArrowRight size={15} strokeWidth={1.8} />}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="loot-no-results">
            <span className="loot-no-results-mark"><Search size={20} /></span>
            <h3>No loot found. Try another search 🎮</h3>
            <p>Try a different name or clear the search to see the full drop.</p>
            <button type="button" onClick={() => { setSearchQuery(""); setActiveCategory("All"); }}>Clear filters</button>
          </div>
        )}

        {!showAll && filteredProducts.length > visibleProducts.length && (
          <div className="loot-show-more-wrap">
            <button className="loot-show-more" type="button" onClick={() => setShowAll(true)}>
              Show more <span>({filteredProducts.length - visibleProducts.length})</span> <ArrowRight size={16} />
            </button>
          </div>
        )}
      </section>

      <section className="loot-nameplate-section" id="custom" aria-labelledby="loot-nameplate-heading">
        <div className="loot-nameplate-inner">
          <div className="loot-nameplate-section-heading">
            <span className="loot-products-kicker">MAKE IT YOURS / KUWAIT</span>
            <h2 id="loot-nameplate-heading">Design Your Own Nameplate</h2>
          </div>
          <div className="loot-nameplate-builder">
            <div className="loot-nameplate-stage" aria-live="polite">
              <div className="loot-nameplate-shadow-layer loot-nameplate-shadow-back" />
              <div className="loot-nameplate-shadow-layer loot-nameplate-shadow-mid" />
              <div className="loot-nameplate-face" style={{ borderColor: customNameplateColors.find((color) => color.name === buildNameColor)?.value }}>
                <span className="loot-nameplate-screw loot-screw-left" />
                <span className="loot-nameplate-screw loot-screw-right" />
                <b
                  className="loot-nameplate-live-text"
                  style={{
                    color: customNameplateColors.find((color) => color.name === buildNameColor)?.value,
                    textShadow: `0 2px 0 ${customNameplateColors.find((color) => color.name === buildNameColor)?.shadow}, 0 4px 0 ${customNameplateColors.find((color) => color.name === buildNameColor)?.shadow}, 0 6px 0 rgba(0,0,0,.5)`,
                  }}
                >
                  {buildName.trim() || "YOUR NAME"}
                </b>
                <span className="loot-nameplate-layer-label">LOOT LAB / CUSTOM PRINT</span>
              </div>
            </div>
            <div className="loot-nameplate-controls">
              <label className="loot-nameplate-input-label" htmlFor="loot-build-name">
                <span>Your name</span>
                <small>{buildName.length}/14</small>
              </label>
              <input
                id="loot-build-name"
                className="loot-nameplate-input"
                type="text"
                maxLength={14}
                autoComplete="off"
                placeholder="TYPE YOUR NAME"
                value={buildName}
                onChange={(event) => setBuildName(event.target.value)}
              />
              <div className="loot-nameplate-swatches" role="group" aria-label="Choose a nameplate color">
                {customNameplateColors.map((color) => (
                  <button
                    className={`loot-nameplate-swatch${buildNameColor === color.name ? " is-selected" : ""}`}
                    key={color.name}
                    type="button"
                    aria-label={`${color.name} nameplate color`}
                    aria-pressed={buildNameColor === color.name}
                    onClick={() => setBuildNameColor(color.name)}
                  >
                    <span style={{ backgroundColor: color.value }} />
                  </button>
                ))}
              </div>
              <div className="loot-nameplate-submit">
                <strong>6.000 KWD</strong>
                <button className="loot-nameplate-add" type="button" disabled={!buildName.trim()} onClick={addCustomNameplateToCart}>
                  Add to Cart <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="loot-why-strip" aria-label="Why LOOT LAB">
        <div className="loot-why-item"><Printer size={19} strokeWidth={1.7} /><span>Printed locally in Kuwait</span></div>
        <div className="loot-why-item"><Palette size={19} strokeWidth={1.7} /><span>Personalize names and colors</span></div>
        <div className="loot-why-item"><Gamepad2 size={19} strokeWidth={1.7} /><span>Made for fans</span></div>
      </section>

      <footer className="loot-footer" id="contact">
        <div className="loot-footer-main">
          <div className="loot-footer-brand">
            <a className="loot-logo" href="#top" aria-label="LOOT LAB home">
              <svg className="loot-logo-mark" viewBox="0 0 48 40" aria-hidden="true">
                <path d="M9 7h5V4h20v3h5v4h4v19h-4v4H9v-4H5V11h4z" fill="#181A2B" stroke="#FF2E88" strokeWidth="2" strokeLinejoin="miter" />
                <path d="M10 13h28M8 18h32M8 23h32M10 28h28" stroke="#FF2E88" strokeWidth="2" />
                <path d="M21 18v10h6V18M21 22h6M14 7h20" fill="none" stroke="#2EE6D6" strokeWidth="2" />
              </svg>
              <span className="loot-logo-wordmark">LOOT <b>LAB</b></span>
            </a>
            <p>Built Layer by Layer,<br />Loved Level by Level.</p>
          </div>
          <nav className="loot-footer-links" aria-label="Footer navigation">
            <a href="#products">Shop</a>
            <a href="#custom">Custom Prints</a>
            <a href="#contact">Contact</a>
          </nav>
          <div className="loot-footer-social" aria-label="Social media">
            <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={18} strokeWidth={1.8} /></a>
            <a href="https://www.tiktok.com/" target="_blank" rel="noreferrer" aria-label="TikTok">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.2 3c.35 2.55 1.8 4.08 4.3 4.25v3.15a8 8 0 0 1-4.25-1.25v6.6a5.95 5.95 0 1 1-5.95-5.95c.38 0 .75.04 1.1.1v3.25a2.8 2.8 0 1 0 1.7 2.6V3h3.1Z" fill="currentColor" /></svg>
            </a>
          </div>
        </div>
        <div className="loot-footer-meta">
          <span>Delivery across Kuwait</span>
          <span>© 2026 LOOT LAB</span>
        </div>
      </footer>

      {quickView && (
        <div
          className="loot-quickview-backdrop"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setQuickView(null); }}
        >
          <section className="loot-quickview" role="dialog" aria-modal="true" aria-labelledby="loot-quickview-title">
            <button className="loot-quickview-close" type="button" aria-label="Close quick view" onClick={() => setQuickView(null)}>
              <X size={19} />
            </button>
            <div className="loot-quickview-gallery">
              <div className="loot-quickview-image">
                <img src={quickView.images[activeImage]} alt={quickView.name} />
                {quickView.badge && <span className="loot-product-badge">{quickView.badge}</span>}
              </div>
              <div className="loot-quickview-thumbnails" aria-label="Product images">
                {[0, 1].map((imageIndex) => (
                  <button className={`loot-quickview-thumbnail${activeImage === imageIndex ? " is-active" : ""}`} key={imageIndex} type="button" aria-label={`Show ${imageIndex === 0 ? "first" : "second"} product image`} aria-pressed={activeImage === imageIndex} onClick={() => setActiveImage(imageIndex)}>
                    <img src={quickView.images[imageIndex]} alt="" />
                  </button>
                ))}
              </div>
            </div>
            <div className="loot-quickview-copy">
              <span className="loot-products-kicker">{quickView.category.toUpperCase()} / MADE IN KUWAIT</span>
              <h2 id="loot-quickview-title">{quickView.name}</h2>
              <p>{quickView.description}</p>
              {quickView.customizable && (
                <div className="loot-customizer">
                  <label htmlFor="loot-personalization">Your name <span>{customText.length}/14</span></label>
                  <input
                    id="loot-personalization"
                    autoFocus
                    maxLength={14}
                    placeholder="TYPE YOUR NAME"
                    value={customText}
                    onChange={(event) => setCustomText(event.target.value)}
                  />
                  <span className="loot-color-label">Pick your color</span>
                  <div className="loot-color-swatches" role="group" aria-label="Nameplate color">
                    {[
                      { name: "Magenta", value: "#FF2E88" },
                      { name: "Cyan", value: "#2EE6D6" },
                      { name: "Lilac", value: "#B89CFF" },
                    ].map((color) => (
                      <button
                        className={`loot-color-swatch${selectedColor === color.name ? " is-selected" : ""}`}
                        key={color.name}
                        type="button"
                        aria-label={`${color.name} color`}
                        aria-pressed={selectedColor === color.name}
                        onClick={() => setSelectedColor(color.name)}
                      >
                        <span style={{ backgroundColor: color.value }} />
                      </button>
                    ))}
                  </div>
                  <div className="loot-nameplate-preview" style={{ borderColor: selectedColor === "Magenta" ? "#FF2E88" : selectedColor === "Cyan" ? "#2EE6D6" : "#B89CFF" }}>
                    <span>LIVE PREVIEW</span>
                    <b style={{ color: selectedColor === "Magenta" ? "#FF2E88" : selectedColor === "Cyan" ? "#2EE6D6" : "#B89CFF" }}>{customText.trim() || "YOUR NAME"}</b>
                  </div>
                </div>
              )}
              <div className="loot-quickview-purchase">
                <span className="loot-quickview-price">KWD {quickView.price.toFixed(3)}</span>
                <div className="loot-quantity-control" aria-label="Quantity">
                  <button type="button" aria-label="Decrease quantity" disabled={quickQuantity <= 1} onClick={() => setQuickQuantity((value) => Math.max(1, value - 1))}><Minus size={15} /></button>
                  <span aria-live="polite">{quickQuantity}</span>
                  <button type="button" aria-label="Increase quantity" onClick={() => setQuickQuantity((value) => value + 1)}><Plus size={15} /></button>
                </div>
              </div>
              <button className="loot-quickview-add" type="button" disabled={quickView.customizable && !customText.trim()} onClick={() => addToCart(quickView, customText, quickQuantity, selectedColor)}>
                Add to Cart <ArrowRight size={16} />
              </button>
              {quickView.customizable && <small>Printed just for you. Up to 14 characters.</small>}
            </div>
          </section>
        </div>
      )}

      {cartOpen && (
        <div className="loot-cart-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false); }}>
          <aside className="loot-cart-drawer" role="dialog" aria-modal="true" aria-labelledby="loot-cart-title">
            <header className="loot-cart-drawer-header">
              <div>
                <span className="loot-products-kicker">YOUR INVENTORY</span>
                <h2 id="loot-cart-title">Loot bag <span>{cartCount}</span></h2>
              </div>
              <button className="loot-quickview-close" type="button" aria-label="Close cart" onClick={() => setCartOpen(false)}><X size={19} /></button>
            </header>
            <div className={`loot-acquired-line${showAcquiredLine ? " is-visible" : ""}`} aria-live="polite">
              ✨ New item acquired!
            </div>
            <div className="loot-cart-lines">
              {cartLines.length ? cartLines.map((line, index) => {
                const product = products.find((item) => item.id === line.productId);
                if (!product) return null;
                return (
                  <article className="loot-cart-line" key={`${line.productId}-${line.customText ?? "default"}-${line.color ?? "default"}-${index}`}>
                    <img src={product.images[0]} alt="" />
                    <div className="loot-cart-line-info">
                      <b>{product.name}</b>
                      {line.customText && <small>{line.customText} · {line.color}</small>}
                      <strong>KWD {(line.unitPrice ?? product.price).toFixed(3)}</strong>
                      <div className="loot-line-controls">
                        <div className="loot-quantity-control loot-line-quantity">
                          <button type="button" aria-label={`Remove one ${product.name}`} onClick={() => changeCartQuantity(line.productId, line.customText, line.color, -1, line.unitPrice)}><Minus size={13} /></button>
                          <span>{line.quantity}</span>
                          <button type="button" aria-label={`Add one ${product.name}`} onClick={() => changeCartQuantity(line.productId, line.customText, line.color, 1, line.unitPrice)}><Plus size={13} /></button>
                        </div>
                        <button className="loot-remove-line" type="button" onClick={() => removeCartLine(line)}><Trash2 size={13} /> Remove</button>
                      </div>
                    </div>
                  </article>
                );
              }) : (
                <div className="loot-cart-empty">
                  <ShoppingBag size={25} />
                  <h3>Your bag is waiting.</h3>
                  <p>Find a little something for your setup.</p>
                </div>
              )}
            </div>
            <footer className="loot-cart-drawer-footer">
              <div className="loot-cart-subtotal"><span>Subtotal</span><strong>KWD {subtotal.toFixed(3)}</strong></div>
              <button className="loot-cart-checkout" type="button" disabled={!cartLines.length} onClick={() => { setCartOpen(false); setCheckoutStage("checkout"); window.scrollTo({ top: 0 }); }}>
                Checkout <ArrowRight size={17} />
              </button>
              <button className="loot-continue-shopping" type="button" onClick={() => { setCartOpen(false); document.getElementById("products")?.scrollIntoView({ behavior: "smooth" }); }}>
                Continue shopping
              </button>
            </footer>
          </aside>
        </div>
      )}
    </main>
  );
}
