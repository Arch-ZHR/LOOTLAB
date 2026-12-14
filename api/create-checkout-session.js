const Stripe = require("stripe");

// Fixed test-mode conversion for USD-only Stripe accounts.
const KWD_TO_USD = 3.25;
const allowedColors = new Set(["Magenta", "Cyan", "Lilac", "Tangerine"]);

function requestOrigin(req) {
  const firstHeader = (value) =>
    (Array.isArray(value) ? value[0] : value)?.split(",")[0]?.trim();
  const host = firstHeader(req.headers["x-forwarded-host"] || req.headers.host);
  const originHeader = firstHeader(req.headers.origin);

  if (!host) return null;

  if (originHeader) {
    try {
      const parsedOrigin = new URL(originHeader);
      if (
        !["https:", "http:"].includes(parsedOrigin.protocol) ||
        parsedOrigin.host.toLowerCase() !== host.toLowerCase()
      ) {
        return null;
      }
      return parsedOrigin.origin;
    } catch {
      return null;
    }
  }

  const protocol =
    firstHeader(req.headers["x-forwarded-proto"]) ||
    (host.startsWith("localhost:") ? "http" : "https");
  if (!["https", "http"].includes(protocol)) return null;
  return `${protocol}://${host}`;
}

function parseItems(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 50) {
    throw new Error("Add at least one item to checkout.");
  }

  return value.map((item) => {
    if (
      !item ||
      typeof item.productId !== "string" ||
      !/^[a-z0-9-]{1,100}$/.test(item.productId) ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 99
    ) {
      throw new Error("One of the cart items is invalid.");
    }

    const customText =
      typeof item.customText === "string" ? item.customText.trim() : "";
    if (customText.length > 14) {
      throw new Error("Custom names must be 14 characters or fewer.");
    }
    const color =
      typeof item.color === "string" && allowedColors.has(item.color)
        ? item.color
        : "";

    return {
      productId: item.productId,
      quantity: item.quantity,
      customText,
      color,
    };
  });
}

function createHandler({
  StripeClient = Stripe,
  fetchImpl = globalThis.fetch,
  env = process.env,
} = {}) {
  return async function createCheckoutSession(req, res) {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return res.status(405).json({ error: "Method not allowed." });
    }

    const secretKey = env.STRIPE_SECRET_KEY;
    const supabaseUrl = env.VITE_SUPABASE_URL;
    const publishableKey = env.VITE_SUPABASE_ANON_KEY;
    if (
      !secretKey?.startsWith("sk_test_") ||
      !supabaseUrl ||
      !publishableKey
    ) {
      return res.status(500).json({ error: "Card checkout is not configured." });
    }

    const origin = requestOrigin(req);
    if (!origin) {
      return res.status(400).json({ error: "The checkout origin is not valid." });
    }

    try {
      const body =
        typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      const items = parseItems(body?.items);
      const customer = body?.customer;
      const customerName =
        typeof customer?.name === "string" ? customer.name.trim() : "";
      const phone =
        typeof customer?.phone === "string" ? customer.phone.trim() : "";
      const area = typeof customer?.area === "string" ? customer.area.trim() : "";
      const fulfillment = customer?.fulfillment;
      const phoneDigits = phone.replace(/\D/g, "");

      if (
        !customerName ||
        customerName.length > 100 ||
        !(phoneDigits.length === 8 ||
          (phoneDigits.startsWith("965") && phoneDigits.length === 11)) ||
        !area ||
        area.length > 80 ||
        !["Delivery", "Pickup"].includes(fulfillment)
      ) {
        return res.status(400).json({ error: "Check your checkout details." });
      }

      const productSlugs = [...new Set(items.map((item) => item.productId))];
      const productsUrl = new URL("/rest/v1/products", supabaseUrl);
      productsUrl.searchParams.set("select", "slug,name,price,customizable");
      productsUrl.searchParams.set("slug", `in.(${productSlugs.join(",")})`);
      const productsResponse = await fetchImpl(productsUrl, {
        headers: {
          apikey: publishableKey,
        },
      });
      if (!productsResponse.ok) {
        throw new Error("The product catalog could not be checked.");
      }

      const products = await productsResponse.json();
      const productsBySlug = new Map(
        products.map((product) => [product.slug, product]),
      );
      if (productsBySlug.size !== productSlugs.length) {
        return res.status(400).json({ error: "A cart item is no longer available." });
      }

      const lineItems = items.map((item) => {
        const product = productsBySlug.get(item.productId);
        const priceKWD = Number(product.price);
        if (!product.name || !Number.isFinite(priceKWD) || priceKWD <= 0) {
          throw new Error("A product has an invalid price.");
        }
        if (item.customText && !product.customizable) {
          throw new Error("This product cannot be customized.");
        }
        if (product.customizable && !item.customText) {
          throw new Error("Add a name for your custom nameplate.");
        }

        const amountInCents = Math.round(priceKWD * KWD_TO_USD * 100);
        return {
          quantity: item.quantity,
          price_data: {
            currency: "usd",
            unit_amount: amountInCents,
            product_data: {
              name: `${product.name} (KD ${priceKWD.toFixed(3)})`,
              description: item.customText
                ? `Name: ${item.customText}${item.color ? ` · Color: ${item.color}` : ""}`
                : undefined,
              metadata: {
                product_id: item.productId,
                product_name: product.name,
                price_kwd: priceKWD.toFixed(3),
                custom_text: item.customText,
                color: item.color,
              },
            },
          },
        };
      });

      const stripe = new StripeClient(secretKey);
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        allowed_payment_method_types: ["card"],
        line_items: lineItems,
        success_url: `${origin}/order-success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/checkout?payment=cancelled`,
        metadata: { checkout_type: "loot_lab_card", area, fulfillment },
      });

      return res.status(200).json({ url: session.url, sessionId: session.id });
    } catch (error) {
      console.error("[Stripe checkout session creation failed]", error);
      return res.status(500).json({
        error: "Payment couldn't start. Please try again, or choose Cash on Delivery.",
      });
    }
  };
}

const handler = createHandler();
handler.createHandler = createHandler;
module.exports = handler;
