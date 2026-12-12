/** Money to 2 decimals. Unrounded JS arithmetic (1000.3 - 100.1 = 900.1999...) fails the database's amount checks. */
export const roundMoney = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;
