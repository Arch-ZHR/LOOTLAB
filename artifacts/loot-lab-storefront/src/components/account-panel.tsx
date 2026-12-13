import { X } from "lucide-react";

type AccountPanelProps = {
  view: "profile" | "orders";
  displayName: string;
  email: string;
  onClose: () => void;
};

export function AccountPanel({ view, displayName, email, onClose }: AccountPanelProps) {
  const isProfile = view === "profile";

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
        data-testid={`dialog-account-${view}`}
      >
        <button
          className="close-btn"
          type="button"
          aria-label={`Close ${isProfile ? "profile" : "orders"}`}
          data-testid="button-close-account-panel"
          onClick={onClose}
        >
          <X size={19} />
        </button>
        <span className="kicker">LOOT LAB / {isProfile ? "PLAYER PROFILE" : "ORDER LOG"}</span>
        <h2 id="account-panel-title">{isProfile ? "My profile" : "My orders"}</h2>
        {isProfile ? (
          <div className="account-profile-details">
            <span className="account-avatar account-profile-avatar">
              {displayName.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <strong data-testid="text-account-name">{displayName}</strong>
              <p data-testid="text-account-email">{email}</p>
            </div>
          </div>
        ) : (
          <div className="account-orders-empty">
            <p>Order history will appear here when orders are saved to accounts.</p>
            <small>Shopping and checkout are still available without logging in.</small>
          </div>
        )}
      </section>
    </div>
  );
}
