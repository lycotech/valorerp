'use client';

import { useState, useEffect } from 'react';
import { ChevronDown, Search } from 'lucide-react';

interface Currency {
  id: number;
  code: string;
  name: string;
  symbol: string;
  isActive: boolean;
}

interface CurrencySelectorProps {
  value: number | null;
  onChange: (currencyId: number) => void;
  label?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  onlyActive?: boolean;
}

export default function CurrencySelector({
  value,
  onChange,
  label,
  required = false,
  disabled = false,
  className = '',
  onlyActive = true
}: CurrencySelectorProps) {
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    fetchCurrencies();
  }, [onlyActive]);

  const fetchCurrencies = async () => {
    try {
      const url = onlyActive ? '/api/currencies?isActive=true' : '/api/currencies';
      const response = await fetch(url);
      const data = await response.json();
      setCurrencies(data.currencies || []);
    } catch (error) {
      console.error('Error fetching currencies:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectedCurrency = currencies.find(c => c.id === value);

  const filteredCurrencies = currencies.filter(currency =>
    currency.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    currency.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className={`relative ${className}`}>
      {label && (
        <label className="block text-sm font-medium mb-1">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}
      
      <div className="relative">
        <button
          type="button"
          onClick={() => !disabled && setIsOpen(!isOpen)}
          disabled={disabled}
          className={`w-full px-3 py-2 border rounded-lg text-left flex items-center justify-between dark:bg-gray-700 dark:border-gray-600 ${
            disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-blue-500'
          }`}
        >
          {loading ? (
            <span className="text-gray-500">Loading...</span>
          ) : selectedCurrency ? (
            <div className="flex items-center gap-2">
              <span className="font-medium">{selectedCurrency.code}</span>
              <span className="text-sm text-gray-500">
                {selectedCurrency.symbol} • {selectedCurrency.name}
              </span>
            </div>
          ) : (
            <span className="text-gray-500">Select currency...</span>
          )}
          <ChevronDown className="w-4 h-4 text-gray-400" />
        </button>

        {isOpen && !disabled && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setIsOpen(false)}
            />
            <div className="absolute z-20 w-full mt-1 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg shadow-lg max-h-60 overflow-hidden">
              <div className="p-2 border-b dark:border-gray-700">
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-8 pr-3 py-1 text-sm border rounded dark:bg-gray-700 dark:border-gray-600"
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
              </div>
              <div className="overflow-y-auto max-h-48">
                {filteredCurrencies.length === 0 ? (
                  <div className="p-3 text-sm text-gray-500 text-center">
                    No currencies found
                  </div>
                ) : (
                  filteredCurrencies.map((currency) => (
                    <button
                      key={currency.id}
                      type="button"
                      onClick={() => {
                        onChange(currency.id);
                        setIsOpen(false);
                        setSearchTerm('');
                      }}
                      className={`w-full px-3 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center justify-between ${
                        value === currency.id ? 'bg-blue-50 dark:bg-blue-900' : ''
                      }`}
                    >
                      <div>
                        <div className="font-medium">{currency.code}</div>
                        <div className="text-xs text-gray-500">{currency.name}</div>
                      </div>
                      <span className="text-lg">{currency.symbol}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
