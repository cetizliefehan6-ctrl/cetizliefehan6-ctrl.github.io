// The money of the game. Balances are kept in the game's own unit; everything on screen is Turkish lira. Change the rate or a price here and it holds everywhere.
export const MONEY = { sign: '₺', rate: 35, step: 5 };
export const lira = (tl) => tl / MONEY.rate; // lira to game units
export const fromTyped = (v) => Number(v) / MONEY.rate;
