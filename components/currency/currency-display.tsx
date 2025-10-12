'use client';

import { useState, useEffect } from 'react';

interface Currency {
  code: string;
  symbol: string;
  decimalPlaces: number;
}

interface CurrencyDisplayProps {
  amount: number | string;
  currencyId?: number;
  currencyCode?: string;
  showSymbol?: boolean;
  showCode?: boolean;
  className?: string;
}

export default function CurrencyDisplay({
  amount,
  currencyId,
  currencyCode,
  showSymbol = true,
  showCode = false,
  className = ''
}: CurrencyDisplayProps) {
  const [currency, setCurrency] = useState<Currency | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (currencyId) {
      fetchCurrency(currencyId);
    } else if (currencyCode) {
      fetchCurrencyByCode(currencyCode);
    } else {
      // Use default currency (USD)
      setCurrency({ code: 'USD', symbol: '$', decimalPlaces: 2 });
      setLoading(false);
    }
  }, [currencyId, currencyCode]);

  const fetchCurrency = async (id: number) => {
    try {
      const response = await fetch(`/api/currencies?id=${id}`);
      const data = await response.json();
      if (data.currencies && data.currencies.length > 0) {
        setCurrency(data.currencies[0]);
      }
    } catch (error) {
      console.error('Error fetching currency:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCurrencyByCode = async (code: string) => {
    try {
      const response = await fetch(`/api/currencies?code=${code}`);
      const data = await response.json();
      if (data.currencies && data.currencies.length > 0) {
        setCurrency(data.currencies[0]);
      }
    } catch (error) {
      console.error('Error fetching currency:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <span className={className}>Loading...</span>;
  }

  if (!currency) {
    return <span className={className}>{amount}</span>;
  }

  const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  const formattedAmount = numericAmount.toLocaleString('en-US', {
    minimumFractionDigits: currency.decimalPlaces,
    maximumFractionDigits: currency.decimalPlaces
  });

  return (
    <span className={`font-mono ${className}`}>
      {showSymbol && <span className="mr-1">{currency.symbol}</span>}
      {formattedAmount}
      {showCode && <span className="ml-1 text-sm text-gray-500">{currency.code}</span>}
    </span>
  );
}
