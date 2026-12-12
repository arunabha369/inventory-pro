/** Quotes a value for a PostgREST or() filter, so commas, dots and brackets in a search are taken literally. */
export const quoteFilterValue = (value: string) => `"${value.replace(/["\\]/g, '\\$&')}"`;
