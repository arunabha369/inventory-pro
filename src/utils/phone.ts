/** The last 10 digits, so +91 98765 43210 and 9876543210 count as the same phone number. */
export const phoneKey = (phone?: string | null) => (phone || '').replace(/\D/g, '').slice(-10);
