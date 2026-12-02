import { useState, useEffect } from "react";
import { dishes, restaurants, promoCodes } from "./data";
import Menu from "./components/Menu";
import Cart from "./components/Cart";
import PaymentModal from "./components/PaymentModal";
import Header from "./components/Header";
import HomePage from "./components/HomePage";
import RestaurantHeader from "./components/RestaurantHeader";
import ExpiryBanner from "./components/ExpiryBanner";
import ProfilePage from "./components/ProfilePage";
import GivePage from "./components/GivePage";
import OrdersPage from "./components/OrdersPage";
import MerchantPage from "./components/MerchantPage";
import SupportPage from "./components/SupportPage";
import DemoBar from "./components/DemoBar";
import { useLoyalty } from "./hooks/useLoyalty";
import { useHashRoute } from "./hooks/useHashRoute";
import { addToCart as addItem, removeFromCart as removeItem, changeQuantity, setPointsQty, clearPoints, cartItemCount } from "./utils/cartQuantity";
import { computeTotals, toCents } from "./utils/pricing";
import { programFor, canPayWithPoints, rewardCostTenths, earnTenths } from "./utils/loyalty";
import { availableTenths, balanceOf, isProgramEnabled } from "./utils/loyaltyStore";
import { track } from "./utils/analytics";
import "./App.css";

export default function App() {
  const route = useHashRoute();
  const loyalty = useLoyalty();
  const { state, user } = loyalty;

  const [carts, setCarts] = useState({}); // one cart per restaurant, so nothing is lost when browsing
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [showPayment, setShowPayment] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [lastRestaurantId, setLastRestaurantId] = useState(restaurants[0].id);
  const [promoCode, setPromoCode] = useState("");

  useEffect(() => {
    if (!cartOpen) return;
    const onKeyDown = (e) => { if (e.key === "Escape") setCartOpen(false); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cartOpen]);

  const routeMatch = route.match(/^\/r\/(.+)$/);
  const routeRestaurantId = routeMatch && restaurants.some((r) => r.id === routeMatch[1]) ? routeMatch[1] : null;
  const restaurantId = routeRestaurantId ?? lastRestaurantId;
  const restaurant = restaurants.find((r) => r.id === restaurantId);
  const cart = carts[restaurantId] ?? [];
  const setCart = (items) => setCarts((c) => ({ ...c, [restaurantId]: items }));
  const program = programFor(restaurant);
  const programEnabled = isProgramEnabled(state, restaurant);
  const promoPercent = promoCodes[promoCode] ?? 0;
  const totals = computeTotals(cart, promoPercent);

  // Points already committed in this cart are reserved (MR-12); placed orders are reserved by the store.
  const cartTenths = cart.reduce((sum, i) => sum + rewardCostTenths(toCents(i.price)) * (i.pointsQty ?? 0), 0);
  const loyaltyOn = Boolean(user) && programEnabled;
  const balance = user && program ? balanceOf(state, user.id, program.id) : 0;
  const available = user && program ? availableTenths(state, user.id, program.id) - cartTenths : 0;

  function redeem(dish) {
    const costTenths = rewardCostTenths(toCents(dish.price));
    const result = canPayWithPoints({
      loggedIn: Boolean(user), programEnabled: Boolean(program) && programEnabled,
      hasPromo: promoPercent > 0, availableTenths: available, costTenths,
    });
    return { ...result, costTenths };
  }

  function addToCart(dish, { withPoints = false } = {}) {
    if (withPoints) {
      track("loyalty_reward_added_to_cart", {
        program_id: program.id, item_id: dish.id, points_cost: redeem(dish).costTenths / 10, balance_before: available / 10,
      });
    }
    setCart(addItem(cart, dish, { withPoints }));
  }

  function openRestaurant(id) {
    setLastRestaurantId(id);
    setPromoCode("");
    window.location.hash = `#/r/${id}`;
  }

  function applyPromo(raw) {
    const code = raw.trim().toUpperCase();
    if (!promoCodes[code]) return "Unknown promo code.";
    // MR-13: a promo code wins; points items go back to euros.
    setCart(clearPoints(cart));
    setPromoCode(code);
    return null;
  }

  function placeOrder(orderNumber) {
    const result = loyalty.placeOrder({ orderNumber, userId: user?.id ?? null, restaurantId, cart, promoPercent });
    if (result.order) {
      setCart([]);
      setPromoCode("");
    }
    return result;
  }

  const cartCount = cartItemCount(cart);
  const pointsInfo = {
    enabled: loyaltyOn,
    availableTenths: available,
    cartTenths,
    earnTenths: loyaltyOn ? earnTenths(totals.eligibleCents) : 0,
  };

  let page;
  if (route === "/profile") page = <ProfilePage />;
  else if (route === "/share") page = <GivePage />;
  else if (route === "/orders") page = <OrdersPage />;
  else if (route === "/merchant") page = <MerchantPage />;
  else if (route === "/support") page = <SupportPage />;
  else if (routeRestaurantId) {
    page = (
      <>
        <RestaurantHeader
          restaurant={restaurant} program={program} programEnabled={programEnabled} user={user}
          balanceTenths={balance} availableTenths={available} dishes={dishes}
          onBack={() => { window.location.hash = "#/"; }}
        />
        <Menu
          dishes={dishes}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          onAddToCart={addToCart}
          redeem={redeem}
        />
      </>
    );
  } else page = <HomePage onOpen={openRestaurant} />;

  return (
    <div className="app">
      <Header route={route} user={user} cartCount={cartCount} cartOpen={cartOpen} onToggleCart={() => setCartOpen((open) => !open)} />
      <ExpiryBanner />
      <main className="app-main"><div className="main-col">{page}</div></main>
      <div
        className={`cart-backdrop ${cartOpen ? "cart-backdrop--visible" : ""}`}
        aria-hidden="true"
        onClick={() => setCartOpen(false)}
      />
      <Cart
        restaurantName={restaurant.name}
        cart={cart}
        totals={totals}
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        onRemove={(id) => setCart(removeItem(cart, id))}
        onCheckout={() => { setCartOpen(false); setShowPayment(true); }}
        redeem={redeem}
        pointsInfo={pointsInfo}
        promoCode={promoCode}
        promoPercent={promoPercent}
        onApplyPromo={applyPromo}
        onClearPromo={() => setPromoCode("")}
        onPointsChange={(id, qty) => setCart(setPointsQty(cart, id, qty))}
        onQuantityChange={(id, delta) => setCart(changeQuantity(cart, id, delta))}
      />
      {showPayment && (
        <PaymentModal
          cart={cart}
          totals={totals}
          onPlaceOrder={placeOrder}
          onClose={() => setShowPayment(false)}
          onSuccess={() => setShowPayment(false)}
        />
      )}
      <DemoBar />
    </div>
  );
}
