import { prisma } from './prisma';
import { Decimal } from '@prisma/client/runtime/library';

/**
 * Currency utility functions for multi-currency support
 */

interface ConversionResult {
  originalAmount: number;
  convertedAmount: number;
  fromCurrency: string;
  toCurrency: string;
  exchangeRate: number;
  effectiveDate: Date;
}

/**
 * Get the base currency (system default)
 */
export async function getBaseCurrency() {
  const baseCurrency = await prisma.currency.findFirst({
    where: { isBaseCurrency: true, isActive: true }
  });

  if (!baseCurrency) {
    throw new Error('No base currency configured in system');
  }

  return baseCurrency;
}

/**
 * Get currency by code
 */
export async function getCurrencyByCode(code: string) {
  const currency = await prisma.currency.findUnique({
    where: { code: code.toUpperCase() }
  });

  if (!currency) {
    throw new Error(`Currency ${code} not found`);
  }

  return currency;
}

/**
 * Get the latest exchange rate between two currencies
 */
export async function getExchangeRate(
  fromCurrencyId: number,
  toCurrencyId: number,
  date?: Date
): Promise<number> {
  // If same currency, rate is 1
  if (fromCurrencyId === toCurrencyId) {
    return 1;
  }

  const effectiveDate = date || new Date();
  effectiveDate.setHours(0, 0, 0, 0);

  // Try to find exact rate for the date
  let rate = await prisma.exchangeRate.findFirst({
    where: {
      fromCurrencyId,
      toCurrencyId,
      effectiveDate: { lte: effectiveDate }
    },
    orderBy: {
      effectiveDate: 'desc'
    }
  });

  if (rate) {
    return Number(rate.rate);
  }

  // Try reverse rate (1 / rate)
  const reverseRate = await prisma.exchangeRate.findFirst({
    where: {
      fromCurrencyId: toCurrencyId,
      toCurrencyId: fromCurrencyId,
      effectiveDate: { lte: effectiveDate }
    },
    orderBy: {
      effectiveDate: 'desc'
    }
  });

  if (reverseRate) {
    return 1 / Number(reverseRate.rate);
  }

  // Try via base currency (cross rate)
  const baseCurrency = await getBaseCurrency();

  if (fromCurrencyId !== baseCurrency.id && toCurrencyId !== baseCurrency.id) {
    const fromToBase = await prisma.exchangeRate.findFirst({
      where: {
        fromCurrencyId,
        toCurrencyId: baseCurrency.id,
        effectiveDate: { lte: effectiveDate }
      },
      orderBy: { effectiveDate: 'desc' }
    });

    const baseToTo = await prisma.exchangeRate.findFirst({
      where: {
        fromCurrencyId: baseCurrency.id,
        toCurrencyId,
        effectiveDate: { lte: effectiveDate }
      },
      orderBy: { effectiveDate: 'desc' }
    });

    if (fromToBase && baseToTo) {
      // Cross rate: (from/base) * (base/to) = from/to
      return Number(fromToBase.rate) * Number(baseToTo.rate);
    }
  }

  throw new Error(
    `No exchange rate found between currencies ${fromCurrencyId} and ${toCurrencyId} for date ${effectiveDate.toISOString()}`
  );
}

/**
 * Convert amount from one currency to another
 */
export async function convertCurrency(
  amount: number | Decimal,
  fromCurrencyId: number,
  toCurrencyId: number,
  date?: Date
): Promise<ConversionResult> {
  const numAmount = typeof amount === 'number' ? amount : Number(amount);

  // Get currencies
  const [fromCurrency, toCurrency] = await Promise.all([
    prisma.currency.findUnique({ where: { id: fromCurrencyId } }),
    prisma.currency.findUnique({ where: { id: toCurrencyId } })
  ]);

  if (!fromCurrency || !toCurrency) {
    throw new Error('One or both currencies not found');
  }

  // Get exchange rate
  const rate = await getExchangeRate(fromCurrencyId, toCurrencyId, date);

  // Convert
  const convertedAmount = numAmount * rate;

  // Round to target currency decimal places
  const rounded = Number(convertedAmount.toFixed(toCurrency.decimalPlaces));

  return {
    originalAmount: numAmount,
    convertedAmount: rounded,
    fromCurrency: fromCurrency.code,
    toCurrency: toCurrency.code,
    exchangeRate: rate,
    effectiveDate: date || new Date()
  };
}

/**
 * Convert amount to base currency
 */
export async function convertToBaseCurrency(
  amount: number | Decimal,
  fromCurrencyId: number,
  date?: Date
): Promise<number> {
  const baseCurrency = await getBaseCurrency();

  if (fromCurrencyId === baseCurrency.id) {
    return typeof amount === 'number' ? amount : Number(amount);
  }

  const result = await convertCurrency(amount, fromCurrencyId, baseCurrency.id, date);
  return result.convertedAmount;
}

/**
 * Convert amount from base currency to target currency
 */
export async function convertFromBaseCurrency(
  amount: number | Decimal,
  toCurrencyId: number,
  date?: Date
): Promise<number> {
  const baseCurrency = await getBaseCurrency();

  if (toCurrencyId === baseCurrency.id) {
    return typeof amount === 'number' ? amount : Number(amount);
  }

  const result = await convertCurrency(amount, baseCurrency.id, toCurrencyId, date);
  return result.convertedAmount;
}

/**
 * Format currency amount with symbol
 */
export function formatCurrency(
  amount: number | Decimal,
  currencyCode: string,
  currencySymbol?: string,
  decimalPlaces: number = 2
): string {
  const numAmount = typeof amount === 'number' ? amount : Number(amount);
  
  const formatted = numAmount.toLocaleString('en-US', {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces
  });

  return currencySymbol 
    ? `${currencySymbol}${formatted}`
    : `${currencyCode} ${formatted}`;
}

/**
 * Get all active currencies
 */
export async function getActiveCurrencies() {
  return await prisma.currency.findMany({
    where: { isActive: true },
    orderBy: [
      { isBaseCurrency: 'desc' },
      { code: 'asc' }
    ]
  });
}

/**
 * Validate if currency exists and is active
 */
export async function validateCurrency(currencyId: number): Promise<boolean> {
  const currency = await prisma.currency.findFirst({
    where: {
      id: currencyId,
      isActive: true
    }
  });

  return !!currency;
}

/**
 * Get exchange rate history for a currency pair
 */
export async function getExchangeRateHistory(
  fromCurrencyId: number,
  toCurrencyId: number,
  fromDate?: Date,
  toDate?: Date
) {
  const where: any = {
    fromCurrencyId,
    toCurrencyId
  };

  if (fromDate || toDate) {
    where.effectiveDate = {};
    if (fromDate) {
      where.effectiveDate.gte = fromDate;
    }
    if (toDate) {
      where.effectiveDate.lte = toDate;
    }
  }

  return await prisma.exchangeRate.findMany({
    where,
    include: {
      fromCurrency: true,
      toCurrency: true
    },
    orderBy: {
      effectiveDate: 'desc'
    }
  });
}

/**
 * Calculate exchange gain/loss
 * Used when payment is in different currency than invoice
 */
export function calculateExchangeGainLoss(
  invoiceAmount: number,
  invoiceRate: number,
  paymentAmount: number,
  paymentRate: number
): {
  gainLoss: number;
  type: 'gain' | 'loss' | 'none';
} {
  // Convert both to base currency
  const invoiceInBase = invoiceAmount * invoiceRate;
  const paymentInBase = paymentAmount * paymentRate;

  const difference = paymentInBase - invoiceInBase;

  return {
    gainLoss: Math.abs(difference),
    type: difference > 0.01 ? 'gain' : difference < -0.01 ? 'loss' : 'none'
  };
}
