"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Download, Printer } from "lucide-react";

interface TrialBalanceItem {
  accountCode: string;
  accountName: string;
  accountType: string;
  debit: number;
  credit: number;
}

interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

export default function TrialBalancePage() {
  const [data, setData] = useState<TrialBalanceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [asOfDate, setAsOfDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [baseCurrency, setBaseCurrency] = useState<BaseCurrency>({
    code: 'USD',
    symbol: '$',
    name: 'US Dollar'
  });

  useEffect(() => {
    fetchTrialBalance();
    fetchBaseCurrency();
  }, [asOfDate]);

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

  const fetchTrialBalance = async () => {
    try {
      const response = await fetch(
        `/api/financial/reports/trial-balance?asOfDate=${asOfDate}`
      );
      if (response.ok) {
        const result = await response.json();
        setData(result);
      }
    } catch (error) {
      console.error("Error fetching trial balance:", error);
    } finally {
      setLoading(false);
    }
  };

  const totalDebit = data.reduce((sum, item) => sum + item.debit, 0);
  const totalCredit = data.reduce((sum, item) => sum + item.credit, 0);
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01;

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Loading trial balance...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Trial Balance</h1>
          <p className="text-gray-600 mt-1">
            Summary of all account balances to verify debits equal credits
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="flex items-center gap-2">
            <Printer className="w-4 h-4" />
            Print
          </Button>
          <Button className="flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export to Excel
          </Button>
        </div>
      </div>

      {/* Date Filter */}
      <div className="bg-white rounded-lg border shadow-sm p-4">
        <div className="flex items-center gap-4">
          <label className="text-sm font-medium">As of Date:</label>
          <Input
            type="date"
            value={asOfDate}
            onChange={(e) => setAsOfDate(e.target.value)}
            className="w-48"
          />
          <Button onClick={fetchTrialBalance} size="sm">
            Refresh
          </Button>
        </div>
      </div>

      {/* Balance Status */}
      {!isBalanced && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-red-900">
            ⚠️ Trial Balance Not Balanced
          </h3>
          <p className="text-sm text-red-800 mt-1">
            Total debits and credits do not match. Difference: {baseCurrency.symbol}
            {Math.abs(totalDebit - totalCredit).toLocaleString("en-US", {
              minimumFractionDigits: 2,
            })}
          </p>
        </div>
      )}

      {/* Trial Balance Table */}
      <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
        <div className="p-6 border-b bg-gray-50">
          <h2 className="text-xl font-bold text-center">
            Trial Balance Report
          </h2>
          <p className="text-center text-sm text-gray-600 mt-1">
            As of {new Date(asOfDate).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b-2 border-gray-300">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Account Code
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Account Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Debit
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Credit
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {data.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-8 text-center text-gray-500"
                  >
                    No data available for the selected date
                  </td>
                </tr>
              ) : (
                data.map((item, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-900">
                      {item.accountCode}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {item.accountName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 capitalize">
                      {item.accountType}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900 font-mono">
                      {item.debit > 0
                        ? `${baseCurrency.symbol}${item.debit.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                          })}`
                        : "-"}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900 font-mono">
                      {item.credit > 0
                        ? `${baseCurrency.symbol}${item.credit.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                          })}`
                        : "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="bg-gray-100 border-t-2 border-gray-300">
              <tr className="font-bold">
                <td colSpan={3} className="px-6 py-4 text-sm">
                  TOTAL
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-mono">
                  {baseCurrency.symbol}{totalDebit.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-mono">
                  {baseCurrency.symbol}{totalCredit.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </td>
              </tr>
              <tr className={isBalanced ? "bg-green-50" : "bg-red-50"}>
                <td colSpan={3} className="px-6 py-3 text-sm font-medium">
                  Status
                </td>
                <td colSpan={2} className="px-6 py-3 text-sm text-right font-medium">
                  {isBalanced ? (
                    <span className="text-green-700">✓ Balanced</span>
                  ) : (
                    <span className="text-red-700">
                      ✗ Out of Balance by {baseCurrency.symbol}
                      {Math.abs(totalDebit - totalCredit).toLocaleString(
                        "en-US",
                        { minimumFractionDigits: 2 }
                      )}
                    </span>
                  )}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-blue-900 mb-1">
          📊 About Trial Balance
        </h3>
        <p className="text-sm text-blue-800">
          The Trial Balance lists all accounts with their debit and credit
          balances. Total debits must equal total credits. This report helps
          verify that all journal entries have been recorded correctly and the
          accounting equation (Assets = Liabilities + Equity) is maintained.
        </p>
      </div>
    </div>
  );
}
