export function normalizeNigerianPhone(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  const local = digits.startsWith("234") ? `0${digits.slice(3)}` : digits;
  return /^0[789]\d{9}$/.test(local) ? local : null;
}

export function isValidAccountNumber(value: string): boolean {
  return /^\d{10}$/.test(value);
}

export function parsePositiveAmount(value: string, maximum = 5_000_000): number | null {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 && amount <= maximum
    ? amount
    : null;
}
