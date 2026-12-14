const Stripe = require("stripe");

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
      const paid =
        session.payment_status === "paid" &&
        session.currency === "kwd" &&
        session.metadata?.checkout_type === "loot_lab_card";
      const items = paid
        ? (session.line_items?.data ?? []).map((line) => {
            const product = line.price?.product;
            const productMetadata =
              product && typeof product === "object" ? product.metadata ?? {} : {};
            const unitAmount = line.price?.unit_amount ?? 0;
            return {
              productId: productMetadata.product_id ?? "",
              name:
                product && typeof product === "object"
                  ? product.name
                  : "LOOT LAB item",
              price: unitAmount / 1000,
              quantity: line.quantity ?? 1,
              customization: productMetadata.custom_text
                ? {
                    text: productMetadata.custom_text,
                    color: productMetadata.color ?? "",
                  }
                : null,
            };
          })
        : [];

      return res.status(200).json({
        paid,
        amountTotal: session.amount_total,
        currency: session.currency,
        area: paid ? session.metadata?.area ?? null : null,
        fulfillment: paid ? session.metadata?.fulfillment ?? null : null,
        items,
      });
    } catch {
      return res.status(400).json({ error: "We couldn't verify this payment." });
    }
  };
}

const handler = createHandler();
handler.createHandler = createHandler;
module.exports = handler;
