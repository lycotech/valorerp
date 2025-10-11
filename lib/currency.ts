/**
 * Currency Utility Functions
 * Supports multiple currencies with proper formatting
 */

export type CurrencyCode = 'USD' | 'NGN' | 'EUR' | 'GBP';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  decimals: number;
  locale: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  USD: {
    code: 'USD',
    symbol: '$',
    name: 'US Dollar',
    decimals: 2,
    locale: 'en-US',
  },
  NGN: {
    code: 'NGN',
    symbol: '₦',
    name: 'Nigerian Naira',
    decimals: 2,
    locale: 'en-NG',
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    name: 'Euro',
    decimals: 2,
    locale: 'en-EU',
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    name: 'British Pound',
    decimals: 2,
    locale: 'en-GB',
  },
};

/**
 * Format amount with currency symbol
 */
export function formatCurrency(
  amount: number | string,
  currencyCode: CurrencyCode = 'NGN'
): string {
  const currency = CURRENCIES[currencyCode];
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;

  if (isNaN(numAmount)) {
    return `${currency.symbol}0.00`;
  }

  return new Intl.NumberFormat(currency.locale, {
    style: 'currency',
    currency: currency.code,
    minimumFractionDigits: currency.decimals,
    maximumFractionDigits: currency.decimals,
  }).format(numAmount);
}

/**
 * Format amount without currency symbol (for input fields)
 */
export function formatAmount(
  amount: number | string,
  decimals: number = 2
): string {
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;

  if (isNaN(numAmount)) {
    return '0.00';
  }

  return numAmount.toFixed(decimals);
}

/**
 * Parse currency string to number
 */
export function parseCurrency(value: string): number {
  // Remove currency symbols, commas, and spaces
  const cleaned = value.replace(/[₦$€£,\s]/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Get default currency from settings or environment
 */
export function getDefaultCurrency(): CurrencyCode {
  // This can be extended to read from user settings or environment
  return (process.env.NEXT_PUBLIC_DEFAULT_CURRENCY as CurrencyCode) || 'NGN';
}

/**
 * Get currency symbol only
 */
export function getCurrencySymbol(currencyCode: CurrencyCode = 'NGN'): string {
  return CURRENCIES[currencyCode]?.symbol || '₦';
}

/**
 * Validate currency code
 */
export function isValidCurrency(code: string): code is CurrencyCode {
  return code in CURRENCIES;
}
