'use client';

import { useState, useEffect } from 'react';

interface Currency {
  id: number;
  code: string;
  symbol: string;
  decimalPlaces: number;
}

interface CurrencyInputProps {
  label?: string;
  value: string | number;
  currencyId?: number;
  onChange: (value: string) => void;
  onCurrencyChange?: (currencyId: number) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  showCurrencySelector?: boolean;
  placeholder?: string;
}

export default function CurrencyInput({
  label,
  value,
  currencyId,
  onChange,
  onCurrencyChange,
  required = false,
  disabled = false,
  className = '',
  showCurrencySelector = true,
  placeholder = '0.00'
}: CurrencyInputProps) {
  const [currency, setCurrency] = useState<Currency | null>(null);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCurrencies();
  }, []);

  useEffect(() => {
    if (currencyId && currencies.length > 0) {
      const selectedCurrency = currencies.find(c => c.id === currencyId);
      setCurrency(selectedCurrency || null);
    }
  }, [currencyId, currencies]);

  const fetchCurrencies = async () => {
    try {
      const response = await fetch('/api/currencies?isActive=true');
      const data = await response.json();
      setCurrencies(data.currencies || []);
      
      // Set default currency if not provided
      if (!currencyId && data.currencies.length > 0) {
        const baseCurrency = data.currencies.find((c: Currency) => c.code === 'USD');
        if (baseCurrency) {
          setCurrency(baseCurrency);
          onCurrencyChange?.(baseCurrency.id);
        }
      }
    } catch (error) {
      console.error('Error fetching currencies:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value;
    
    // Allow empty, numbers, and one decimal point
    if (inputValue === '' || /^\d*\.?\d*$/.test(inputValue)) {
      onChange(inputValue);
    }
  };

  const handleBlur = () => {
    // Format to correct decimal places on blur
    if (value && currency) {
      const numValue = parseFloat(value.toString());
      if (!isNaN(numValue)) {
        onChange(numValue.toFixed(currency.decimalPlaces));
      }
    }
  };

  const handleCurrencyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newCurrencyId = Number(e.target.value);
    const newCurrency = currencies.find(c => c.id === newCurrencyId);
    if (newCurrency) {
      setCurrency(newCurrency);
      onCurrencyChange?.(newCurrencyId);
      
      // Reformat value with new decimal places
      if (value) {
        const numValue = parseFloat(value.toString());
        if (!isNaN(numValue)) {
          onChange(numValue.toFixed(newCurrency.decimalPlaces));
        }
      }
    }
  };

  return (
    <div className={className}>
      {label && (
        <label className="block text-sm font-medium mb-1">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      
      <div className="flex gap-2">
        <div className="flex-1 relative">
          {currency && (
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none">
              {currency.symbol}
            </span>
          )}
          <input
            type="text"
            inputMode="decimal"
            value={value}
            onChange={handleValueChange}
            onBlur={handleBlur}
            disabled={disabled}
            required={required}
            placeholder={placeholder}
            className={`w-full ${currency ? 'pl-8' : 'pl-3'} pr-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 font-mono disabled:opacity-50 disabled:cursor-not-allowed`}
          />
        </div>
        
        {showCurrencySelector && (
          <select
            value={currencyId || ''}
            onChange={handleCurrencyChange}
            disabled={disabled || loading}
            className="px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 disabled:opacity-50"
          >
            {loading ? (
              <option>Loading...</option>
            ) : (
              currencies.map((curr) => (
                <option key={curr.id} value={curr.id}>
                  {curr.code}
                </option>
              ))
            )}
          </select>
        )}
      </div>
      
      {currency && (
        <div className="mt-1 text-xs text-gray-500">
          {currency.code} • {currency.decimalPlaces} decimal places
        </div>
      )}
    </div>
  );
}
