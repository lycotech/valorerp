'use client';

import { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, Minus, RefreshCw } from 'lucide-react';

interface ExchangeRate {
  rate: number;
  effectiveDate: string;
  source?: string;
}

interface ExchangeRateWidgetProps {
  fromCurrencyId: number;
  toCurrencyId: number;
  date?: string;
  showHistory?: boolean;
  className?: string;
}

export default function ExchangeRateWidget({
  fromCurrencyId,
  toCurrencyId,
  date,
  showHistory = false,
  className = ''
}: ExchangeRateWidgetProps) {
  const [rate, setRate] = useState<ExchangeRate | null>(null);
  const [previousRate, setPreviousRate] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRate();
  }, [fromCurrencyId, toCurrencyId, date]);

  const fetchRate = async () => {
    if (!fromCurrencyId || !toCurrencyId) return;

    try {
      setLoading(true);
      let url = `/api/exchange-rates?fromCurrencyId=${fromCurrencyId}&toCurrencyId=${toCurrencyId}&latest=true`;
      if (date) {
        url = `/api/exchange-rates?fromCurrencyId=${fromCurrencyId}&toCurrencyId=${toCurrencyId}&date=${date}`;
      }

      const response = await fetch(url);
      const data = await response.json();
      
      if (data.exchangeRates && data.exchangeRates.length > 0) {
        const latestRate = data.exchangeRates[0];
        setRate(latestRate);

        // Fetch previous rate for comparison if showing history
        if (showHistory && data.exchangeRates.length > 1) {
          setPreviousRate(data.exchangeRates[1].rate);
        }
      }
    } catch (error) {
      console.error('Error fetching exchange rate:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <RefreshCw className="w-4 h-4 animate-spin" />
        <span className="text-sm text-gray-500">Loading rate...</span>
      </div>
    );
  }

  if (!rate) {
    return (
      <div className={`text-sm text-amber-600 ${className}`}>
        ⚠️ No exchange rate available
      </div>
    );
  }

  const percentageChange = previousRate
    ? ((rate.rate - previousRate) / previousRate) * 100
    : null;

  const getTrendIcon = () => {
    if (!percentageChange) return <Minus className="w-4 h-4 text-gray-400" />;
    if (percentageChange > 0) return <TrendingUp className="w-4 h-4 text-green-500" />;
    if (percentageChange < 0) return <TrendingDown className="w-4 h-4 text-red-500" />;
    return <Minus className="w-4 h-4 text-gray-400" />;
  };

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold font-mono">{rate.rate.toFixed(6)}</span>
          {showHistory && getTrendIcon()}
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span>{new Date(rate.effectiveDate).toLocaleDateString()}</span>
          {rate.source && (
            <>
              <span>•</span>
              <span>{rate.source}</span>
            </>
          )}
        </div>
        {showHistory && percentageChange !== null && (
          <div className={`text-xs font-medium ${
            percentageChange > 0 ? 'text-green-600' : 
            percentageChange < 0 ? 'text-red-600' : 
            'text-gray-600'
          }`}>
            {percentageChange > 0 ? '+' : ''}{percentageChange.toFixed(2)}% from previous
          </div>
        )}
      </div>
      <button
        onClick={fetchRate}
        className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
        title="Refresh rate"
      >
        <RefreshCw className="w-4 h-4" />
      </button>
    </div>
  );
}
