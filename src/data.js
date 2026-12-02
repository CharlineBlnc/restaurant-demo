export const deliveryInfo = {
  etaMin: 25,
  etaMax: 35, // average delivery estimate, in minutes
};

export const dishes = [
  { id: 1, name: "Bruschetta", description: "Toasted bread with tomatoes, garlic and fresh basil", price: 6.5, category: "Starters", emoji: "🍞" },
  { id: 2, name: "Soup of the Day", description: "Ask your waiter for today's homemade soup", price: 5.0, category: "Starters", emoji: "🍲" },
  { id: 3, name: "Garlic Prawns", description: "Sautéed king prawns in garlic butter and white wine", price: 9.5, category: "Starters", emoji: "🦐" },
  { id: 4, name: "Caesar Salad", description: "Romaine lettuce, parmesan, croutons and Caesar dressing", price: 7.0, category: "Starters", emoji: "🥗" },
  { id: 5, name: "Classic Burger", description: "Beef patty, cheddar, lettuce, tomato and pickles", price: 14.0, category: "Mains", emoji: "🍔" },
  { id: 6, name: "Grilled Salmon", description: "Atlantic salmon with lemon butter sauce and seasonal vegetables", price: 18.5, category: "Mains", emoji: "🐟" },
  { id: 7, name: "Margherita Pizza", description: "San Marzano tomato sauce, fresh mozzarella and basil", price: 13.0, category: "Mains", emoji: "🍕" },
  { id: 8, name: "Mushroom Risotto", description: "Arborio rice with wild mushrooms, white wine and parmesan", price: 15.0, category: "Mains", emoji: "🍚" },
  { id: 9, name: "Chicken Tikka Masala", description: "Tender chicken in a rich tomato and cream sauce with rice", price: 16.0, category: "Mains", emoji: "🍛" },
  { id: 10, name: "Chocolate Lava Cake", description: "Warm chocolate cake with a molten centre and vanilla ice cream", price: 7.5, category: "Desserts", emoji: "🍫" },
  { id: 11, name: "Crème Brûlée", description: "Classic French vanilla custard with a caramelised sugar crust", price: 6.5, category: "Desserts", emoji: "🍮" },
  { id: 12, name: "Tiramisu", description: "Italian coffee-soaked ladyfingers with mascarpone cream", price: 7.0, category: "Desserts", emoji: "☕" },
];

// ─── Loyalty programme ────────────────────────────────────
// Points are stored in tenths of a point (1 point = 1 € of menu price = 10 tenths)
// and money in integer cents, to avoid floating-point rounding errors.
export const loyaltyConfig = {
  earnPercent: 10, // MR-3: 10 % of the eligible amount
  dailyCapTenths: 1000, // MR-7: 100 points per day and per programme (raised from the spec's 10)
  expiryMonths: 12, // MR-22: expiry after 12 months without earning or spending
  reminderDays: [30, 7], // MR-23: reminders 30 then 7 days before expiry
  firstOrderBonusTenths: 20, // D17: 2 points, to be validated with finance
  platformSharePercent: 50, // MR-16: share of a reward funded by the platform
  timeZone: "Europe/Paris", // MR-7: a "day" is a calendar day in this time zone
};

// Independent restaurants join the platform programme only if they opt in (D16).
export const restaurants = [
  { id: "mama-centre", name: "Mama Centre", address: "12 rue de Rivoli", cuisine: "Italian · Pizza & pasta", emoji: "🍕", gradient: "linear-gradient(135deg, #ff8a5c, #ff5e62)", chainId: "mama", chainName: "Mama" },
  { id: "mama-gare", name: "Mama Gare", address: "Gare de Lyon", cuisine: "Italian · Pizza & pasta", emoji: "🍝", gradient: "linear-gradient(135deg, #ffb347, #ff8a5c)", chainId: "mama", chainName: "Mama" },
  { id: "chez-paulette", name: "Chez Paulette", address: "5 rue Oberkampf", cuisine: "French bistro", emoji: "🥐", gradient: "linear-gradient(135deg, #7f7fd5, #86a8e7)", chainId: null, chainName: null, loyaltyOptIn: true },
  { id: "petit-zinc", name: "Le Petit Zinc", address: "3 rue des Martyrs", cuisine: "Brasserie", emoji: "🍷", gradient: "linear-gradient(135deg, #8e9eab, #6b7b8c)", chainId: null, chainName: null, loyaltyOptIn: false },
];

// Promo codes: percentage off the items paid in euros. A promo disables "pay with points" (MR-13).
export const promoCodes = { WELCOME10: 10 };

// Demo accounts with different point profiles (see utils/demoSeed.js).
export const demoUsers = [
  { id: "alex", name: "Alex Demo", phone: "+33600000001", phoneVerified: false },
  { id: "sam", name: "Sam Demo", phone: "+33600000002", phoneVerified: false },
  { id: "lea", name: "Léa Demo", phone: "+33600000003", phoneVerified: false },
  { id: "noa", name: "Noa Demo", phone: "+33600000004", phoneVerified: false },
  { id: "max", name: "Max Demo", phone: "+33600000005", phoneVerified: false },
];

// ─── Social: gifts between friends and donations to charities ─────────
export const socialConfig = {
  giftMinTenths: 10, // minimum 1 point per gift or donation
  giftDailyCapTenths: 500, // a user can send at most 50 points per day and per programme
  receivedHoldDays: 7, // points received from a friend can only be given away after 7 days (they can be spent on orders at once)
  windowDays: 7, // rolling window for the weekly limits below
  perFriendWindowCapTenths: 200, // at most 20 points sent to the same friend per week
  receiveWindowCapTenths: 1000, // at most 100 points received per week
  mealCostTenths: 50, // every 5 points donated fund one meal
  donationRewardPercent: 10, // thank-you: platform points worth 10 % of the points donated, funded by the platform
};

// Fictional charities for the demo. `baselineTenths` is what the community already gave.
export const associations = [
  { id: "table-ouverte", name: "Table Ouverte", emoji: "🍲", description: "Hot meals served every evening to people in need.", baselineTenths: 61450 },
  { id: "petits-dej", name: "Petits Déj' Solidaires", emoji: "🥣", description: "Breakfasts for children in schools of priority areas.", baselineTenths: 38200 },
  { id: "cuisine-partagee", name: "Cuisine Partagée", emoji: "🧑‍🍳", description: "Community kitchens that cook with and for neighbours.", baselineTenths: 12750 },
];
