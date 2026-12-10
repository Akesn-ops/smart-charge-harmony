/** Smallest price step for a currency: 1 for currencies without cents (CLP), 0.01 for USD. */
export function priceStep(currency: string): number {
  try {
    const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
    return 10 ** -digits;
  } catch {
    return 0.01;
  }
}
