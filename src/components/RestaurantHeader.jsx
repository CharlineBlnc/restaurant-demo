import { formatPoints, rewardCostTenths } from "../utils/loyalty";
import { toCents } from "../utils/pricing";

// Smallest dish you cannot yet afford, to show progress towards the next reward.
function nextReward(dishes, balanceTenths) {
  const costs = dishes.map((d) => ({ dish: d, cost: rewardCostTenths(toCents(d.price)) })).sort((a, b) => a.cost - b.cost);
  const affordable = costs.filter((c) => c.cost <= balanceTenths).length;
  const next = costs.find((c) => c.cost > balanceTenths);
  return { affordable, next };
}

export default function RestaurantHeader({ restaurant, program, programEnabled, user, balanceTenths, availableTenths, dishes, onBack }) {
  let box;
  if (!program) {
    box = <div className="loyalty-box loyalty-box--off"><strong>No loyalty programme</strong><span>This restaurant does not offer points.</span></div>;
  } else if (!programEnabled) {
    box = <div className="loyalty-box loyalty-box--off"><strong>Points paused</strong><span>No points can be earned or spent here for now.</span></div>;
  } else if (!user) {
    box = <div className="loyalty-box"><strong>Earn 10 % back in points</strong><span>Sign in (Demo bar below) to collect and spend points.</span></div>;
  } else {
    const { affordable, next } = nextReward(dishes, availableTenths);
    const pct = next ? Math.min(100, Math.round((Math.max(availableTenths, 0) / next.cost) * 100)) : 100;
    box = (
      <div className="loyalty-box">
        <span className="loyalty-label">{program.type === "chain" ? `${program.name} points` : "Platform points"}</span>
        <span className="loyalty-balance">{formatPoints(balanceTenths)}<small> pts</small></span>
        <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${pct}%` }} /></div>
        <span className="loyalty-next">
          {next
            ? `${formatPoints(next.cost - availableTenths)} pts to unlock ${next.dish.name}`
            : "You can get any dish for free"}
          {affordable > 0 && ` · ${affordable} dish${affordable > 1 ? "es" : ""} available with points`}
        </span>
      </div>
    );
  }

  return (
    <section className="resto-hero" style={{ background: restaurant.gradient }}>
      <div className="resto-hero-main">
        <button className="back-link" onClick={onBack}>← All restaurants</button>
        <div className="resto-hero-title">
          <span className="resto-hero-emoji" aria-hidden="true">{restaurant.emoji}</span>
          <div>
            <h2>{restaurant.name}</h2>
            <p>{restaurant.cuisine} · {restaurant.address}</p>
            <p>{restaurant.chainId ? `Part of the ${restaurant.chainName} chain: points work in every ${restaurant.chainName}` : "Independent restaurant"}</p>
          </div>
        </div>
      </div>
      {box}
    </section>
  );
}
