import { X } from "lucide-react";

type AccountPanelProps = {
  onClose: () => void;
};

export function AccountPanel({ onClose }: AccountPanelProps) {
  return (
    <div
      className="overlay account-panel-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="account-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-panel-title"
        data-testid="dialog-account-orders"
      >
        <button
          className="close-btn"
          type="button"
          aria-label="Close orders"
          data-testid="button-close-account-panel"
          onClick={onClose}
        >
          <X size={19} />
        </button>
        <span className="kicker">LOOT LAB / ORDER LOG</span>
        <h2 id="account-panel-title">My orders</h2>
        <div className="account-orders-empty">
          <p>Order history will appear here when orders are saved to accounts.</p>
          <small>Shopping and checkout are still available without logging in.</small>
        </div>
      </section>
    </div>
  );
}
