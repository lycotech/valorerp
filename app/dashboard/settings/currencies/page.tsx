'use client';

import { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Star, Power, Search, RefreshCw } from 'lucide-react';

interface Currency {
  id: number;
  code: string;
  name: string;
  symbol: string;
  decimalPlaces: number;
  isActive: boolean;
  isBaseCurrency: boolean;
  createdAt: string;
  _count?: {
    salesInvoices: number;
    purchaseInvoices: number;
  };
}

export default function CurrenciesPage() {
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedCurrency, setSelectedCurrency] = useState<Currency | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    symbol: '',
    decimalPlaces: 2,
    isActive: true,
    isBaseCurrency: false
  });

  useEffect(() => {
    fetchCurrencies();
  }, []);

  const fetchCurrencies = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/currencies');
      const data = await response.json();
      setCurrencies(data.currencies || []);
    } catch (error) {
      console.error('Error fetching currencies:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const url = showEditModal ? '/api/currencies' : '/api/currencies';
      const method = showEditModal ? 'PUT' : 'POST';
      
      const payload = showEditModal 
        ? { id: selectedCurrency?.id, ...formData }
        : formData;

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        await fetchCurrencies();
        closeModals();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to save currency');
      }
    } catch (error) {
      console.error('Error saving currency:', error);
      alert('Failed to save currency');
    }
  };

  const handleDelete = async (currency: Currency) => {
    if (!confirm(`Are you sure you want to delete ${currency.code}?`)) return;

    try {
      const response = await fetch(`/api/currencies?id=${currency.id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        await fetchCurrencies();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to delete currency');
      }
    } catch (error) {
      console.error('Error deleting currency:', error);
      alert('Failed to delete currency');
    }
  };

  const handleToggleActive = async (currency: Currency) => {
    try {
      const response = await fetch('/api/currencies', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: currency.id,
          isActive: !currency.isActive
        })
      });

      if (response.ok) {
        await fetchCurrencies();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to toggle currency status');
      }
    } catch (error) {
      console.error('Error toggling currency:', error);
    }
  };

  const openAddModal = () => {
    setFormData({
      code: '',
      name: '',
      symbol: '',
      decimalPlaces: 2,
      isActive: true,
      isBaseCurrency: false
    });
    setShowAddModal(true);
  };

  const openEditModal = (currency: Currency) => {
    setSelectedCurrency(currency);
    setFormData({
      code: currency.code,
      name: currency.name,
      symbol: currency.symbol,
      decimalPlaces: currency.decimalPlaces,
      isActive: currency.isActive,
      isBaseCurrency: currency.isBaseCurrency
    });
    setShowEditModal(true);
  };

  const closeModals = () => {
    setShowAddModal(false);
    setShowEditModal(false);
    setSelectedCurrency(null);
  };

  const filteredCurrencies = currencies.filter(currency =>
    currency.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    currency.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">Currency Management</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Manage currencies and exchange rates for international transactions
        </p>
      </div>

      {/* Actions Bar */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Search currencies..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700"
          />
        </div>
        <button
          onClick={fetchCurrencies}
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
          Add Currency
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border dark:border-gray-700">
          <div className="text-sm text-gray-600 dark:text-gray-400">Total Currencies</div>
          <div className="text-2xl font-bold">{currencies.length}</div>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border dark:border-gray-700">
          <div className="text-sm text-gray-600 dark:text-gray-400">Active</div>
          <div className="text-2xl font-bold text-green-600">
            {currencies.filter(c => c.isActive).length}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border dark:border-gray-700">
          <div className="text-sm text-gray-600 dark:text-gray-400">Base Currency</div>
          <div className="text-2xl font-bold">
            {currencies.find(c => c.isBaseCurrency)?.code || 'None'}
          </div>
        </div>
      </div>

      {/* Currencies Table */}
      <div className="bg-white dark:bg-gray-800 rounded-lg border dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">Loading currencies...</div>
        ) : filteredCurrencies.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No currencies found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Code</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Symbol</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Decimals</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Usage</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {filteredCurrencies.map((currency) => (
                  <tr key={currency.id} className="hover:bg-gray-50 dark:hover:bg-gray-900">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{currency.code}</span>
                        {currency.isBaseCurrency && (
                          <span title="Base Currency">
                            <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">{currency.name}</td>
                    <td className="px-6 py-4">
                      <span className="text-lg">{currency.symbol}</span>
                    </td>
                    <td className="px-6 py-4">{currency.decimalPlaces}</td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() => handleToggleActive(currency)}
                        className={`px-2 py-1 text-xs rounded-full ${
                          currency.isActive
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                        }`}
                      >
                        {currency.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm">
                        {(currency._count?.salesInvoices || 0) + (currency._count?.purchaseInvoices || 0)} transactions
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEditModal(currency)}
                          className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleToggleActive(currency)}
                          className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                          title={currency.isActive ? 'Deactivate' : 'Activate'}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        {!currency.isBaseCurrency && (
                          <button
                            onClick={() => handleDelete(currency)}
                            className="p-2 hover:bg-red-100 dark:hover:bg-red-900 rounded text-red-600"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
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
              {showEditModal ? 'Edit Currency' : 'Add New Currency'}
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Currency Code *</label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  maxLength={3}
                  required
                  disabled={showEditModal}
                  className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 disabled:opacity-50"
                  placeholder="USD"
                />
                <p className="text-xs text-gray-500 mt-1">ISO 4217 code (3 letters)</p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Currency Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                  placeholder="US Dollar"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Symbol *</label>
                <input
                  type="text"
                  value={formData.symbol}
                  onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                  required
                  className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                  placeholder="$"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Decimal Places</label>
                <input
                  type="number"
                  value={formData.decimalPlaces}
                  onChange={(e) => setFormData({ ...formData, decimalPlaces: parseInt(e.target.value) })}
                  min={0}
                  max={8}
                  required
                  className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="w-4 h-4"
                />
                <label htmlFor="isActive" className="text-sm">Active</label>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isBaseCurrency"
                  checked={formData.isBaseCurrency}
                  onChange={(e) => setFormData({ ...formData, isBaseCurrency: e.target.checked })}
                  className="w-4 h-4"
                />
                <label htmlFor="isBaseCurrency" className="text-sm">Set as Base Currency</label>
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
