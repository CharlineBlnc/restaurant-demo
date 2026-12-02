import { formatPoints } from "../utils/loyalty";

const CATEGORIES = ["All", "Starters", "Mains", "Desserts"];

// `redeem(dish)` tells whether the dish can be paid with points: { status, message, costTenths }.
export default function Menu({ dishes, selectedCategory, onCategoryChange, onAddToCart, redeem }) {
  const filteredDishes = selectedCategory === "All" ? dishes : dishes.filter((d) => d.category === selectedCategory);

  return (
    <section className="menu">
      <h2>Menu</h2>

      <div className="category-filters">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            className={`filter-btn ${selectedCategory === cat ? "active" : ""}`}
            onClick={() => onCategoryChange(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="dish-grid">
        {filteredDishes.map((dish) => {
          const r = redeem(dish);
          return (
            <div key={dish.id} className="dish-card">
              <span className="dish-emoji">{dish.emoji}</span>
              <div className="dish-info">
                <h3>{dish.name}</h3>
                <p>{dish.description}</p>
                <div className="dish-footer">
                  <span className="dish-price">€{dish.price.toFixed(2)}</span>
                  <div className="dish-actions">
                    {r.status !== "hidden" && (
                      <button
                        className="points-btn"
                        disabled={r.status !== "available"}
                        onClick={() => onAddToCart(dish, { withPoints: true })}
                      >
                        ⭐ {formatPoints(r.costTenths)} pts
                      </button>
                    )}
                    <button className="add-btn" onClick={() => onAddToCart(dish)}>
                      Add to cart
                    </button>
                  </div>
                </div>
                {r.status !== "hidden" && r.status !== "available" && <p className="points-hint">{r.message}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
