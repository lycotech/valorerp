"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Search, Edit, Trash2 } from "lucide-react";

interface Account {
  id: number;
  accountCode: string;
  accountName: string;
  accountType: string;
  accountSubType: string;
  openingBalance?: number;
  currentBalance?: number;
  isActive: boolean;
  parentAccountId: number | null;
  description?: string;
}

interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

export default function ChartOfAccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [baseCurrency, setBaseCurrency] = useState<BaseCurrency>({
    code: 'USD',
    symbol: '$',
    name: 'US Dollar'
  });

  useEffect(() => {
    fetchAccounts();
    fetchBaseCurrency();
  }, []);

  const fetchBaseCurrency = async () => {
    try {
      const response = await fetch('/api/currencies?isBaseCurrency=true');
      if (response.ok) {
        const data = await response.json();
        if (data.currencies && data.currencies.length > 0) {
          const base = data.currencies[0];
          setBaseCurrency({
            code: base.code,
            symbol: base.symbol,
            name: base.name
          });
        }
      }
    } catch (error) {
      console.error('Error fetching base currency:', error);
    }
  };

  const fetchAccounts = async () => {
    try {
      const response = await fetch("/api/financial/accounts");
      if (response.ok) {
        const data = await response.json();
        // API returns { accounts: [], pagination: {} }
        setAccounts(Array.isArray(data) ? data : data.accounts || []);
      }
    } catch (error) {
      console.error("Error fetching accounts:", error);
    } finally {
      setLoading(false);
    }
  };

  const filteredAccounts = accounts.filter(
    (account) =>
      account.accountName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      account.accountCode.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAccountSave = async (accountData: any) => {
    try {
      const url = selectedAccount 
        ? `/api/financial/accounts/${selectedAccount.id}`
        : '/api/financial/accounts';
      
      const method = selectedAccount ? 'PATCH' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(accountData),
      });

      if (response.ok) {
        const result = await response.json();
        
        if (selectedAccount) {
          // Update existing account
          setAccounts(accounts.map(acc => 
            acc.id === selectedAccount.id 
              ? { ...acc, ...accountData, id: selectedAccount.id }
              : acc
          ));
        } else {
          // Add new account
          setAccounts([...accounts, result.account]);
        }
        
        setShowForm(false);
        setSelectedAccount(null);
        
        // Show success message (you can implement a toast notification here)
        console.log(selectedAccount ? 'Account updated successfully' : 'Account created successfully');
      } else {
        const error = await response.json();
        console.error('Error saving account:', error.error);
        // Handle error (show toast notification)
        alert(error.error || 'Failed to save account');
      }
    } catch (error) {
      console.error('Error saving account:', error);
      alert('Failed to save account. Please try again.');
    }
  };

  const handleAccountDelete = async (account: Account) => {
    if (!confirm(`Are you sure you want to delete the account "${account.accountName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const response = await fetch(`/api/financial/accounts/${account.id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setAccounts(accounts.filter(acc => acc.id !== account.id));
        console.log('Account deleted successfully');
      } else {
        const error = await response.json();
        console.error('Error deleting account:', error.error);
        alert(error.error || 'Failed to delete account');
      }
    } catch (error) {
      console.error('Error deleting account:', error);
      alert('Failed to delete account. Please try again.');
    }
  };

  const getAccountTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      ASSET: "bg-blue-100 text-blue-800",
      LIABILITY: "bg-red-100 text-red-800",
      EQUITY: "bg-purple-100 text-purple-800",
      REVENUE: "bg-green-100 text-green-800",
      EXPENSE: "bg-orange-100 text-orange-800",
      COGS: "bg-yellow-100 text-yellow-800",
    };
    return colors[type.toUpperCase()] || "bg-gray-100 text-gray-800";
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Loading accounts...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav className="flex text-sm text-gray-500">
        <a href="/dashboard" className="hover:text-gray-700">ValorERP</a>
        <span className="mx-2">›</span>
        <a href="/dashboard/financial" className="hover:text-gray-700">Financial</a>
        <span className="mx-2">›</span>
        <span className="text-gray-900 font-medium">Chart of Accounts</span>
      </nav>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Chart of Accounts</h1>
          <p className="text-gray-600 mt-1">Manage your account hierarchy</p>
        </div>
        <Button
          onClick={() => {
            setSelectedAccount(null);
            setShowForm(true);
          }}
          className="flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Add Account
        </Button>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <Input
            type="text"
            placeholder="Search accounts by name or code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Account Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { type: "ASSET", color: "bg-gradient-to-br from-blue-400 to-blue-600" },
          { type: "LIABILITY", color: "bg-gradient-to-br from-red-400 to-red-600" },
          { type: "EQUITY", color: "bg-gradient-to-br from-purple-400 to-purple-600" },
          { type: "REVENUE", color: "bg-gradient-to-br from-green-400 to-green-600" },
          { type: "EXPENSE", color: "bg-gradient-to-br from-orange-400 to-orange-600" },
          { type: "COGS", color: "bg-gradient-to-br from-yellow-400 to-yellow-600" }
        ].map(({ type, color }) => {
          const count = accounts.filter(
            (a) => a.accountType.toUpperCase() === type
          ).length;
          return (
            <div key={type} className={`${color} rounded-lg p-4 text-white shadow-sm`}>
              <div className="text-sm opacity-90 capitalize">{type.toLowerCase()}</div>
              <div className="text-2xl font-bold mt-1">{count}</div>
            </div>
          );
        })}
      </div>

      {/* Accounts Table */}
      <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Code
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Account Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Balance
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                    {searchTerm
                      ? "No accounts found matching your search"
                      : "No accounts found. Click 'Add Account' to create your first account."}
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((account) => (
                  <tr key={account.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-900">
                      {account.accountCode}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {account.accountName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getAccountTypeColor(
                          account.accountType
                        )}`}
                      >
                        {account.accountType.toLowerCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900 font-mono">
                      {baseCurrency.symbol}{(parseFloat(account.currentBalance?.toString() || '0')).toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          account.isActive
                            ? "bg-green-100 text-green-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {account.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedAccount(account);
                            setShowForm(true);
                          }}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700"
                          onClick={() => handleAccountDelete(account)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Summary */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm text-blue-800 font-medium">
              Total Accounts
            </div>
            <div className="text-2xl font-bold text-blue-900">
              {accounts.length}
            </div>
          </div>
          <div>
            <div className="text-sm text-blue-800 font-medium">
              Active Accounts
            </div>
            <div className="text-2xl font-bold text-blue-900">
              {accounts.filter((a) => a.isActive).length}
            </div>
          </div>
          <div>
            <div className="text-sm text-blue-800 font-medium">
              Total Balance
            </div>
            <div className="text-2xl font-bold text-blue-900">
              {baseCurrency.symbol}
              {accounts
                .reduce((sum, a) => sum + parseFloat(a.currentBalance?.toString() || '0'), 0)
                .toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
            </div>
          </div>
        </div>
      </div>

      {/* Note */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-yellow-900 mb-1">
          📝 Chart of Accounts
        </h3>
        <p className="text-sm text-yellow-800">
          The Chart of Accounts is the foundation of your accounting system.
          Each account represents a category for tracking financial
          transactions. Accounts are automatically updated when you create
          sales invoices, purchase invoices, and journal entries.
        </p>
      </div>

      {/* Account Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">
                  {selectedAccount ? "Edit Account" : "Add New Account"}
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-gray-400 hover:text-gray-600 h-8 w-8 p-0"
                  onClick={() => {
                    setShowForm(false);
                    setSelectedAccount(null);
                  }}
                >
                  ×
                </Button>
              </div>
              <AccountForm
                account={selectedAccount}
                accounts={accounts}
                baseCurrency={baseCurrency}
                onSave={handleAccountSave}
                onCancel={() => {
                  setShowForm(false);
                  setSelectedAccount(null);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Account Form Component
interface AccountFormProps {
  account: Account | null;
  accounts: Account[];
  baseCurrency: BaseCurrency;
  onSave: (accountData: any) => void;
  onCancel: () => void;
}

function AccountForm({ account, accounts, baseCurrency, onSave, onCancel }: AccountFormProps) {
  const [formData, setFormData] = useState({
    accountCode: account?.accountCode || "",
    accountName: account?.accountName || "",
    accountType: account?.accountType || "ASSET",
    accountSubType: account?.accountSubType || "",
    parentAccountId: account?.parentAccountId?.toString() || "",
    description: account?.description || "",
    openingBalance: account?.openingBalance?.toString() || "0",
    isActive: account?.isActive ?? true,
  });
  
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const accountTypes = [
    { value: "ASSET", label: "Asset" },
    { value: "LIABILITY", label: "Liability" },
    { value: "EQUITY", label: "Equity" },
    { value: "REVENUE", label: "Revenue" },
    { value: "EXPENSE", label: "Expense" },
    { value: "COGS", label: "Cost of Goods Sold" },
  ];

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.accountCode.trim()) {
      newErrors.accountCode = "Account code is required";
    }

    if (!formData.accountName.trim()) {
      newErrors.accountName = "Account name is required";
    }

    if (!formData.accountType) {
      newErrors.accountType = "Account type is required";
    }

    // Check for duplicate account code (excluding current account if editing)
    const existingAccount = accounts.find(
      (acc) => 
        acc.accountCode.toLowerCase() === formData.accountCode.toLowerCase() &&
        acc.id !== account?.id
    );
    if (existingAccount) {
      newErrors.accountCode = "Account code already exists";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setSaving(true);
    
    try {
      const accountData = {
        accountCode: formData.accountCode.trim(),
        accountName: formData.accountName.trim(),
        accountType: formData.accountType,
        accountSubType: formData.accountSubType.trim() || null,
        parentAccountId: formData.parentAccountId ? parseInt(formData.parentAccountId) : null,
        description: formData.description.trim() || null,
        openingBalance: parseFloat(formData.openingBalance) || 0,
        isActive: formData.isActive,
      };

      await onSave(accountData);
    } catch (error) {
      console.error("Error saving account:", error);
    } finally {
      setSaving(false);
    }
  };

  // Filter parent accounts - only same type, excluding current account and its children
  const availableParentAccounts = accounts.filter((acc) => {
    if (acc.accountType !== formData.accountType) return false;
    if (account && acc.id === account.id) return false;
    // TODO: Add logic to exclude children of current account
    return true;
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Account Code */}
      <div>
        <Label htmlFor="accountCode">Account Code *</Label>
        <Input
          id="accountCode"
          type="text"
          value={formData.accountCode}
          onChange={(e) => setFormData({ ...formData, accountCode: e.target.value })}
          placeholder="e.g., 1000, 2000, 3000"
          className={errors.accountCode ? "border-red-500" : ""}
        />
        {errors.accountCode && (
          <p className="text-sm text-red-500 mt-1">{errors.accountCode}</p>
        )}
      </div>

      {/* Account Name */}
      <div>
        <Label htmlFor="accountName">Account Name *</Label>
        <Input
          id="accountName"
          type="text"
          value={formData.accountName}
          onChange={(e) => setFormData({ ...formData, accountName: e.target.value })}
          placeholder="e.g., Cash, Accounts Receivable"
          className={errors.accountName ? "border-red-500" : ""}
        />
        {errors.accountName && (
          <p className="text-sm text-red-500 mt-1">{errors.accountName}</p>
        )}
      </div>

      {/* Account Type */}
      <div>
        <Label htmlFor="accountType">Account Type *</Label>
        <select
          id="accountType"
          value={formData.accountType}
          onChange={(e) => setFormData({ ...formData, accountType: e.target.value, parentAccountId: "" })}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          {accountTypes.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>
      </div>

      {/* Parent Account */}
      <div>
        <Label htmlFor="parentAccountId">Parent Account (Optional)</Label>
        <select
          id="parentAccountId"
          value={formData.parentAccountId}
          onChange={(e) => setFormData({ ...formData, parentAccountId: e.target.value })}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="">-- No Parent (Root Account) --</option>
          {availableParentAccounts.map((acc) => (
            <option key={acc.id} value={acc.id.toString()}>
              {acc.accountCode} - {acc.accountName}
            </option>
          ))}
        </select>
      </div>

      {/* Account Sub Type */}
      <div>
        <Label htmlFor="accountSubType">Account Sub Type (Optional)</Label>
        <Input
          id="accountSubType"
          type="text"
          value={formData.accountSubType}
          onChange={(e) => setFormData({ ...formData, accountSubType: e.target.value })}
          placeholder="e.g., Current Asset, Fixed Asset"
        />
      </div>

      {/* Opening Balance */}
      <div>
        <Label htmlFor="openingBalance">Opening Balance ({baseCurrency.symbol})</Label>
        <Input
          id="openingBalance"
          type="number"
          step="0.01"
          value={formData.openingBalance}
          onChange={(e) => setFormData({ ...formData, openingBalance: e.target.value })}
          placeholder="0.00"
        />
      </div>

      {/* Description */}
      <div>
        <Label htmlFor="description">Description (Optional)</Label>
        <textarea
          id="description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Additional notes about this account"
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      {/* Active Status */}
      <div className="flex items-center space-x-2">
        <input
          id="isActive"
          type="checkbox"
          checked={formData.isActive}
          onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
        />
        <Label htmlFor="isActive">Account is active</Label>
      </div>

      {/* Form Actions */}
      <div className="flex items-center justify-end space-x-3 pt-4 border-t">
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={saving}
          className="px-6"
        >
          {saving ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
              Saving...
            </>
          ) : (
            <>
              {account ? "Update Account" : "Create Account"}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
