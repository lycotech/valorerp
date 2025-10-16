"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Download } from "lucide-react";

interface LedgerEntry {
  id: number;
  entryDate: string;
  description: string;
  referenceNumber?: string;
  debitAmount: number;
  creditAmount: number;
  runningBalance: number;
  journalEntry?: {
    id: number;
    entryNumber: string;
    description: string;
    status: string;
  };
}

interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

export default function GeneralLedgerPage() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(
    null
  );
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [baseCurrency, setBaseCurrency] = useState<BaseCurrency>({
    code: 'USD',
    symbol: '$',
    name: 'US Dollar'
  });

  useEffect(() => {
    fetchAccounts();
    fetchBaseCurrency();
  }, []);

  useEffect(() => {
    if (selectedAccountId) {
      fetchLedgerEntries();
    }
  }, [selectedAccountId, startDate, endDate]);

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
        const accountsList = Array.isArray(data) ? data : data.accounts || [];
        setAccounts(accountsList);
        if (accountsList.length > 0) {
          setSelectedAccountId(accountsList[0].id);
        }
      }
    } catch (error) {
      console.error("Error fetching accounts:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchLedgerEntries = async () => {
    if (!selectedAccountId) return;

    try {
      const params = new URLSearchParams({
        accountId: selectedAccountId.toString(),
      });
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);

      const response = await fetch(
        `/api/financial/general-ledger?${params.toString()}`
      );
      if (response.ok) {
        const data = await response.json();
        // API returns { entries: [], totals: {}, pagination: {} }
        setLedgerEntries(Array.isArray(data) ? data : data.entries || []);
      }
    } catch (error) {
      console.error("Error fetching ledger entries:", error);
    }
  };

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);
  const totalDebit = ledgerEntries.reduce((sum, e) => sum + (Number(e.debitAmount) || 0), 0);
  const totalCredit = ledgerEntries.reduce((sum, e) => sum + (Number(e.creditAmount) || 0), 0);
  const closingBalance =
    ledgerEntries.length > 0
      ? Number(ledgerEntries[ledgerEntries.length - 1].runningBalance) || 0
      : 0;

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Loading general ledger...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">General Ledger</h1>
          <p className="text-gray-600 mt-1">
            View account transactions and running balances
          </p>
        </div>
        <Button className="flex items-center gap-2">
          <Download className="w-4 h-4" />
          Export to Excel
        </Button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg border shadow-sm p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Account</label>
            <select
              value={selectedAccountId || ""}
              onChange={(e) => setSelectedAccountId(Number(e.target.value))}
              className="w-full border rounded-md px-3 py-2 text-sm"
            >
              <option value="">Select an account</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.code} - {account.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Start Date</label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">End Date</label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Account Summary */}
      {selectedAccount && (
        <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg p-6 text-white">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <div className="text-sm opacity-90">Account</div>
              <div className="text-xl font-bold mt-1">
                {selectedAccount.code}
              </div>
              <div className="text-sm opacity-90">{selectedAccount.name}</div>
            </div>
            <div>
              <div className="text-sm opacity-90">Total Debit</div>
              <div className="text-xl font-bold mt-1">
                {baseCurrency.symbol}{totalDebit.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </div>
            </div>
            <div>
              <div className="text-sm opacity-90">Total Credit</div>
              <div className="text-xl font-bold mt-1">
                {baseCurrency.symbol}{totalCredit.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </div>
            </div>
            <div>
              <div className="text-sm opacity-90">Closing Balance</div>
              <div className="text-xl font-bold mt-1">
                {baseCurrency.symbol}{closingBalance.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Ledger Entries Table */}
      <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Entry Number
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Description
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Debit
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Credit
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Balance
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {ledgerEntries.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-gray-500"
                  >
                    {selectedAccountId
                      ? "No transactions found for this account in the selected period"
                      : "Please select an account to view ledger entries"}
                  </td>
                </tr>
              ) : (
                ledgerEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(entry.entryDate).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-blue-600">
                      {entry.journalEntry?.entryNumber || entry.referenceNumber || '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 max-w-md truncate">
                      {entry.description}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900 font-mono">
                      {Number(entry.debitAmount) > 0
                        ? `$${Number(entry.debitAmount).toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                          })}`
                        : "-"}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900 font-mono">
                      {Number(entry.creditAmount) > 0
                        ? `$${Number(entry.creditAmount).toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                          })}`
                        : "-"}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900 font-mono font-semibold">
                      ${Number(entry.runningBalance).toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {ledgerEntries.length > 0 && (
              <tfoot className="bg-gray-50 border-t-2 border-gray-300">
                <tr>
                  <td colSpan={3} className="px-6 py-4 text-sm font-bold">
                    TOTALS
                  </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-mono font-bold">
                    {baseCurrency.symbol}{totalDebit.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-mono font-bold">
                    {baseCurrency.symbol}{totalCredit.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-mono font-bold">
                    {baseCurrency.symbol}{closingBalance.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-blue-900 mb-1">
          📊 General Ledger
        </h3>
        <p className="text-sm text-blue-800">
          The General Ledger shows all transactions for a selected account with
          running balances. Each entry comes from a posted journal entry. The
          balance shows the cumulative effect of all debits and credits up to
          that point.
        </p>
      </div>
    </div>
  );
}
