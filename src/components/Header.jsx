import { deliveryInfo } from "../data";

const NAV = [
  ["/", "Restaurants"],
  ["/profile", "My points"],
  ["/share", "Share"],
  ["/orders", "Orders"],
];

export default function Header({ route, user, cartCount, cartOpen, onToggleCart }) {
  return (
    <header className="app-header">
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <img src={`${import.meta.env.BASE_URL}deliveroo-logo.png`} alt="Deliveroo" height="36" />
        <h1>roo<span style={{ color: "#1a271f" }}>food</span></h1>
        <span className="delivery-eta">
          <span className="eta-dot" />
          <span className="eta-icon">🛵</span>
          Delivery in {deliveryInfo.etaMin}–{deliveryInfo.etaMax} min
        </span>
      </div>
      <nav className="app-nav" aria-label="Main">
        {NAV.map(([path, label]) => {
          const active = path === "/" ? route === "/" || route.startsWith("/r/") : route === path;
          return (
            <a key={path} href={`#${path}`} className={active ? "nav-link nav-link--active" : "nav-link"} aria-current={active ? "page" : undefined}>
              {label}
            </a>
          );
        })}
      </nav>
      <div className="header-right">
        <span className="user-chip">{user ? `👤 ${user.name}` : "Guest"}</span>
        <button
          type="button"
          className="cart-badge-wrapper"
          aria-label="Your order"
          aria-expanded={cartOpen}
          aria-controls="cart-panel"
          onClick={onToggleCart}
        >
          <span className="cart-icon">🛒</span>
          {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
        </button>
      </div>
    </header>
  );
}
