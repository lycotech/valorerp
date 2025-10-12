'use client';

import { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, TrendingUp, Search, RefreshCw, ArrowRight } from 'lucide-react';

interface Currency {
  id: number;
  code: string;
  name: string;
  symbol: string;
}

interface ExchangeRate {
  id: number;
  fromCurrencyId: number;
  toCurrencyId: number;
  rate: number;
  effectiveDate: string;
  source?: string;
  notes?: string;
  fromCurrency: Currency;
  toCurrency: Currency;
  isLatest?: boolean;
}

export default function ExchangeRatesPage() {
  const [rates, setRates] = useState<ExchangeRate[]>([]);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedRate, setSelectedRate] = useState<ExchangeRate | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    fromCurrencyId: 0,
    toCurrencyId: 0,
    rate: '',
    effectiveDate: new Date().toISOString().split('T')[0],
    source: 'Manual',
    notes: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [ratesRes, currenciesRes] = await Promise.all([
        fetch('/api/exchange-rates'),
        fetch('/api/currencies?isActive=true')
      ]);
      
      const ratesData = await ratesRes.json();
      const currenciesData = await currenciesRes.json();
      
      setRates(ratesData.exchangeRates || []);
      setCurrencies(currenciesData.currencies || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.fromCurrencyId === formData.toCurrencyId) {
      alert('From and To currencies must be different');
      return;
    }

    try {
      const url = '/api/exchange-rates';
      const method = showEditModal ? 'PUT' : 'POST';
      
      const payload = {
        ...(showEditModal && { id: selectedRate?.id }),
        fromCurrencyId: Number(formData.fromCurrencyId),
        toCurrencyId: Number(formData.toCurrencyId),
        rate: parseFloat(formData.rate),
        effectiveDate: formData.effectiveDate,
        source: formData.source,
        notes: formData.notes || undefined
      };

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        await fetchData();
        closeModals();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to save exchange rate');
      }
    } catch (error) {
      console.error('Error saving exchange rate:', error);
      alert('Failed to save exchange rate');
    }
  };

  const handleDelete = async (rate: ExchangeRate) => {
    if (!confirm(`Delete exchange rate ${rate.fromCurrency.code} → ${rate.toCurrency.code}?`)) return;

    try {
      const response = await fetch(`/api/exchange-rates?id=${rate.id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        await fetchData();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to delete exchange rate');
      }
    } catch (error) {
      console.error('Error deleting exchange rate:', error);
      alert('Failed to delete exchange rate');
    }
  };

  const openAddModal = () => {
    setFormData({
      fromCurrencyId: 0,
      toCurrencyId: 0,
      rate: '',
      effectiveDate: new Date().toISOString().split('T')[0],
      source: 'Manual',
      notes: ''
    });
    setShowAddModal(true);
  };

  const openEditModal = (rate: ExchangeRate) => {
    setSelectedRate(rate);
    setFormData({
      fromCurrencyId: rate.fromCurrencyId,
      toCurrencyId: rate.toCurrencyId,
      rate: rate.rate.toString(),
      effectiveDate: new Date(rate.effectiveDate).toISOString().split('T')[0],
      source: rate.source || 'Manual',
      notes: rate.notes || ''
    });
    setShowEditModal(true);
  };

  const closeModals = () => {
    setShowAddModal(false);
    setShowEditModal(false);
    setSelectedRate(null);
  };

  const filteredRates = rates.filter(rate =>
    rate.fromCurrency.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    rate.toCurrency.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Group rates by currency pair
  const ratesByCurrencyPair = filteredRates.reduce((acc, rate) => {
    const key = `${rate.fromCurrency.code}-${rate.toCurrency.code}`;
    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(rate);
    return acc;
  }, {} as Record<string, ExchangeRate[]>);

  // Get latest rate for each pair
  const latestRates = Object.values(ratesByCurrencyPair).map(pairRates => {
    return pairRates.sort((a, b) => 
      new Date(b.effectiveDate).getTime() - new Date(a.effectiveDate).getTime()
    )[0];
  });

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">Exchange Rates</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Manage currency exchange rates with historical tracking
        </p>
      </div>

      {/* Actions Bar */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Search by currency code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700"
          />
        </div>
        <button
          onClick={fetchData}
          className="px-4 py-2 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
        <button
          onClick={openAddModal}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Add Rate
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border dark:border-gray-700">
          <div className="text-sm text-gray-600 dark:text-gray-400">Total Rates</div>
          <div className="text-2xl font-bold">{rates.length}</div>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border dark:border-gray-700">
          <div className="text-sm text-gray-600 dark:text-gray-400">Currency Pairs</div>
          <div className="text-2xl font-bold">{Object.keys(ratesByCurrencyPair).length}</div>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border dark:border-gray-700">
          <div className="text-sm text-gray-600 dark:text-gray-400">Last Updated</div>
          <div className="text-sm font-medium">
            {rates.length > 0
              ? new Date(Math.max(...rates.map(r => new Date(r.effectiveDate).getTime()))).toLocaleDateString()
              : 'N/A'}
          </div>
        </div>
      </div>

      {/* Latest Rates Grid */}
      <div className="mb-6">
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <TrendingUp className="w-5 h-5" />
          Latest Exchange Rates
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {latestRates.map((rate) => (
            <div
              key={rate.id}
              className="bg-white dark:bg-gray-800 p-4 rounded-lg border dark:border-gray-700 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-lg">{rate.fromCurrency.code}</span>
                  <ArrowRight className="w-4 h-4 text-gray-400" />
                  <span className="font-bold text-lg">{rate.toCurrency.code}</span>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEditModal(rate)}
                    className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(rate)}
                    className="p-1 hover:bg-red-100 dark:hover:bg-red-900 rounded text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 mb-1">
                {rate.rate.toFixed(6)}
              </div>
              <div className="text-xs text-gray-500">
                {new Date(rate.effectiveDate).toLocaleDateString()} • {rate.source}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* All Rates Table */}
      <div className="bg-white dark:bg-gray-800 rounded-lg border dark:border-gray-700 overflow-hidden">
        <div className="px-6 py-4 border-b dark:border-gray-700">
          <h2 className="text-lg font-semibold">All Exchange Rates</h2>
        </div>
        
        {loading ? (
          <div className="p-8 text-center">Loading exchange rates...</div>
        ) : filteredRates.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No exchange rates found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">From</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">To</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Rate</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Effective Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Source</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Notes</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {filteredRates
                  .sort((a, b) => new Date(b.effectiveDate).getTime() - new Date(a.effectiveDate).getTime())
                  .map((rate) => (
                    <tr key={rate.id} className="hover:bg-gray-50 dark:hover:bg-gray-900">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{rate.fromCurrency.code}</span>
                          <span className="text-xs text-gray-500">{rate.fromCurrency.symbol}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{rate.toCurrency.code}</span>
                          <span className="text-xs text-gray-500">{rate.toCurrency.symbol}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="font-mono font-semibold">{rate.rate.toFixed(6)}</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {new Date(rate.effectiveDate).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 text-xs rounded bg-gray-100 dark:bg-gray-700">
                          {rate.source || 'Manual'}
                        </span>
                      </td>
                      <td className="px-6 py-4 max-w-xs truncate">
                        {rate.notes || '-'}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openEditModal(rate)}
                            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                            title="Edit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(rate)}
                            className="p-2 hover:bg-red-100 dark:hover:bg-red-900 rounded text-red-600"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {(showAddModal || showEditModal) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-md w-full p-6">
            <h2 className="text-xl font-bold mb-4">
              {showEditModal ? 'Edit Exchange Rate' : 'Add New Exchange Rate'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">From Currency *</label>
                <select
                  value={formData.fromCurrencyId}
                  onChange={(e) => setFormData({ ...formData, fromCurrencyId: Number(e.target.value) })}
                  required
                  disabled={showEditModal}
                  className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 disabled:opacity-50"
                >
                  <option value={0}>Select currency</option>
                  {currencies.map((currency) => (
                    <option key={currency.id} value={currency.id}>
                      {currency.code} - {currency.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">To Currency *</label>
                <select
                  value={formData.toCurrencyId}
                  onChange={(e) => setFormData({ ...formData, toCurrencyId: Number(e.target.value) })}
                  required
                  disabled={showEditModal}
                  className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 disabled:opacity-50"
                >
                  <option value={0}>Select currency</option>
                  {currencies.map((currency) => (
                    <option key={currency.id} value={currency.id}>
                      {currency.code} - {currency.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Exchange Rate *</label>
                <input
                  type="number"
                  step="0.000001"
                  value={formData.rate}
                  onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
                  required
                  className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                  placeholder="1.234567"
                />
                <p className="text-xs text-gray-500 mt-1">
                  How many {currencies.find(c => c.id === formData.toCurrencyId)?.code || 'TO'} = 1 {currencies.find(c => c.id === formData.fromCurrencyId)?.code || 'FROM'}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Effective Date *</label>
                <input
                  type="date"
                  value={formData.effectiveDate}
                  onChange={(e) => setFormData({ ...formData, effectiveDate: e.target.value })}
                  required
                  className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Source</label>
                <select
                  value={formData.source}
                  onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                >
                  <option value="Manual">Manual</option>
                  <option value="API">API</option>
                  <option value="Bank">Bank</option>
                  <option value="Market">Market</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                  rows={3}
                  placeholder="Optional notes..."
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={closeModals}
                  className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  {showEditModal ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
