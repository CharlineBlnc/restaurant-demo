// Read-only figures for the restaurant back-office (MR-28), computed from delivered orders.
// Bonuses are funded by the platform (MR-17) and are not counted here.
export function merchantStats(orders, restaurantIds, sinceTs = 0) {
  return restaurantIds.map((restaurantId) => {
    const rows = orders.filter((o) => o.restaurantId === restaurantId && o.userId && o.completedAt !== null && o.completedAt >= sinceTs);
    let distributedTenths = 0;
    let usedTenths = 0;
    let costCents = 0;
    for (const o of rows) {
      distributedTenths += o.earnedTenths - o.withdrawnTenths;
      const net = o.spentTenths - o.restitutedTenths;
      usedTenths += net;
      if (o.spentTenths > 0) costCents += Math.round((o.funding.restaurantCents * net) / o.spentTenths);
    }
    return { restaurantId, orders: rows.length, distributedTenths, usedTenths, costCents };
  });
}
