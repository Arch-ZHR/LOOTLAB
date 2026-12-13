import { X } from "lucide-react";
import type { SavedOrder } from "../hooks/use-store-account-data";

type AccountPanelProps = {
  orders: SavedOrder[];
  loading: boolean;
  hasError: boolean;
  onClose: () => void;
  onRetry: () => void;
  onShop: () => void;
};

function formatOrderDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-KW", { dateStyle: "medium" }).format(date);
}

function orderItemCount(order: SavedOrder) {
  return order.items.reduce((total, item) => total + item.quantity, 0);
}

export function AccountPanel({ orders, loading, hasError, onClose, onRetry, onShop }: AccountPanelProps) {
  return (
    <div
      className="overlay account-panel-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="account-panel quest-log"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-panel-title"
        data-testid="dialog-account-orders"
      >
        <button
          className="close-btn"
          type="button"
          aria-label="Close Quest Log"
          data-testid="button-close-account-panel"
          onClick={onClose}
        >
          <X size={19} />
        </button>
        <span className="kicker">LOOT LAB / ORDER LOG</span>
        <h2 id="account-panel-title">Quest Log</h2>

        {loading ? (
          <p className="quest-log-loading" role="status">Checking your completed quests…</p>
        ) : hasError ? (
          <div className="quest-log-error" role="alert">
            <p>Couldn't load your quest log.</p>
            <button className="small-action secondary" type="button" data-testid="button-retry-orders" onClick={onRetry}>Try again</button>
          </div>
        ) : orders.length ? (
          <div className="quest-order-list" data-testid="list-orders">
            {orders.map((order) => {
              const itemCount = orderItemCount(order);
              return (
                <article className="quest-order-card" key={order.id} data-testid={`card-order-${order.id}`}>
                  <div className="quest-order-heading">
                    <div>
                      <time dateTime={order.createdAt}>{formatOrderDate(order.createdAt)}</time>
                      <b data-testid={`text-order-ref-${order.id}`}>{order.orderRef}</b>
                    </div>
                    <span className="quest-order-status">{order.status || "Received"}</span>
                  </div>
                  <div className="quest-order-summary">
                    <div className="quest-order-thumbnails" aria-label={`${itemCount} order items`}>
                      {order.items.slice(0, 3).map((item, index) => (
                        <img key={`${item.name}-${index}`} src={item.image} alt="" title={item.name} />
                      ))}
                      {order.items.length > 3 && <span>+{order.items.length - 3}</span>}
                    </div>
                    <div className="quest-order-total">
                      <small>{itemCount} {itemCount === 1 ? "item" : "items"}</small>
                      <strong>{`KWD ${order.subtotal.toFixed(3)}`}</strong>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="quest-log-empty" data-testid="empty-orders">
            <img src="/images/mascot/skelly-thinking.png" alt="" />
            <p>No quests completed yet. Your first loot awaits!</p>
            <button className="small-action" type="button" data-testid="button-shop-from-orders" onClick={onShop}>Shop the Drop</button>
          </div>
        )}
      </section>
    </div>
  );
}
