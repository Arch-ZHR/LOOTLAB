const Stripe = require("stripe");

// Fixed test-mode conversion used to validate Stripe's USD total against KWD prices.
const KWD_TO_USD = 3.25;

function createHandler({ StripeClient = Stripe, env = process.env } = {}) {
  return async function verifySession(req, res) {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      return res.status(405).json({ error: "Method not allowed." });
    }

    const sessionId =
      typeof req.query?.session_id === "string"
        ? req.query.session_id
        : new URL(req.url, "https://vercel.invalid").searchParams.get("session_id");
    if (!sessionId || !/^cs_test_[A-Za-z0-9_]+$/.test(sessionId)) {
      return res.status(400).json({ error: "A valid payment session is required." });
    }

    const secretKey = env.STRIPE_SECRET_KEY;
    if (!secretKey?.startsWith("sk_test_")) {
      return res.status(500).json({ error: "Card checkout is not configured." });
    }

    try {
      const stripe = new StripeClient(secretKey);
      const session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ["line_items.data.price.product"],
      });
      let paid =
        session.payment_status === "paid" &&
        session.currency === "usd" &&
        session.metadata?.checkout_type === "loot_lab_card";
      const lines = paid ? session.line_items?.data ?? [] : [];
      const items = [];
      let subtotalKwd = 0;
      let expectedAmountTotal = 0;

      if (paid && lines.length > 0) {
        for (const line of lines) {
          const product = line.price?.product;
          const productMetadata =
            product && typeof product === "object" ? product.metadata ?? {} : {};
          const priceKwd = Number(productMetadata.price_kwd);
          const quantity = line.quantity ?? 0;
          const expectedUnitAmount = Math.round(priceKwd * KWD_TO_USD * 100);
          if (
            typeof productMetadata.product_id !== "string" ||
            !productMetadata.product_id ||
            !Number.isFinite(priceKwd) ||
            priceKwd <= 0 ||
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            line.price?.unit_amount !== expectedUnitAmount
          ) {
            throw new Error("Invalid Stripe line item.");
          }

          subtotalKwd += priceKwd * quantity;
          expectedAmountTotal += expectedUnitAmount * quantity;
          items.push({
            productId: productMetadata.product_id,
            name: productMetadata.product_name ?? "LOOT LAB item",
            price: priceKwd,
            quantity,
            customization: productMetadata.custom_text
              ? {
                  text: productMetadata.custom_text,
                  color: productMetadata.color ?? "",
                }
              : null,
          });
        }
        paid = session.amount_total === expectedAmountTotal;
      } else if (paid) {
        paid = false;
      }

      if (!paid) {
        items.length = 0;
        subtotalKwd = 0;
      }

      return res.status(200).json({
        paid,
        amountTotal: session.amount_total,
        amountTotalKwd: paid ? subtotalKwd : null,
        currency: session.currency,
        area: paid ? session.metadata?.area ?? null : null,
        fulfillment: paid ? session.metadata?.fulfillment ?? null : null,
        items,
      });
    } catch (error) {
      console.error("[Stripe payment verification failed]", error);
      return res.status(400).json({ error: "We couldn't verify this payment." });
    }
  };
}

const handler = createHandler();
handler.createHandler = createHandler;
module.exports = handler;
