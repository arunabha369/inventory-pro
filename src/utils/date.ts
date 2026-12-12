/** Calendar date (YYYY-MM-DD) in the user's own timezone. toISOString() gives the UTC date, which is wrong in India before 5:30 AM and at month ends. */
export const localDateStr = (d: Date = new Date()): string => {
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
};
