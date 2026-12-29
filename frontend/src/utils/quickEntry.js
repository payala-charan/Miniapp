const CATEGORY_HINTS = [
  ["Groceries", /grocer|vegetable|milk|supermarket|kirana/],
  ["Food & Dining", /coffee|tea|chai|lunch|dinner|breakfast|food|snack|swiggy|zomato|restaurant/],
  ["Transport", /uber|ola|rapido|auto|cab|taxi|bus|metro|petrol|diesel|fuel|parking/],
  ["Housing & Rent", /rent|maintenance/],
  ["Utilities", /electric|water|gas|wifi|internet|recharge|mobile bill/],
  ["Healthcare", /doctor|medicine|pharmacy|hospital/],
  ["Entertainment", /movie|cinema|game|concert/],
  ["Subscriptions", /netflix|spotify|prime|hotstar|subscription/],
  ["Investments", /\bsip\b|mutual fund|stocks/],
  ["Travel", /flight|hotel|train|trip/],
  ["Shopping", /amazon|flipkart|clothes|shoes|shopping/],
];

// Turns "250 coffee", "coffee 250" or "+50000 salary" into form values.
export function parseQuickEntry(text) {
  const cleaned = text.trim().replace(/₹\s*/g, "").replace(/(\d),(?=\d)/g, "$1");
  const match =
    cleaned.match(/^(\+?)(\d+(?:\.\d{1,2})?)\s+(\S.*)$/) ||
    cleaned.match(/^(\+?)(.*\S)\s+(\d+(?:\.\d{1,2})?)$/);
  if (!match) return null;

  const amountFirst = /^\d/.test(match[2]) && !Number.isNaN(Number(match[2]));
  const amount = amountFirst ? match[2] : match[3];
  const title = amountFirst ? match[3] : match[2];
  if (!Number(amount)) return null;

  const isIncome = match[1] === "+" || /\bsalary\b/i.test(title);
  const hint = CATEGORY_HINTS.find(([, pattern]) => pattern.test(title.toLowerCase()));
  return {
    title: title.charAt(0).toUpperCase() + title.slice(1),
    amount,
    transaction_type: isIncome ? "income" : "expense",
    category: isIncome ? "Salary" : hint?.[0] || "General",
  };
}
