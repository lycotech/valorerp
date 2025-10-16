"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Download, Printer } from "lucide-react";

interface BalanceSheetData {
  asOfDate: string;
  assets: {
    current: {
      items: { accountCode: string; accountName: string; balance: number }[];
      total: number;
    };
    fixed: {
      items: { accountCode: string; accountName: string; balance: number }[];
      total: number;
    };
    other: {
      items: { accountCode: string; accountName: string; balance: number }[];
      total: number;
    };
    total: number;
  };
  liabilities: {
    current: {
      items: { accountCode: string; accountName: string; balance: number }[];
      total: number;
    };
    longTerm: {
      items: { accountCode: string; accountName: string; balance: number }[];
      total: number;
    };
    total: number;
  };
  equity: {
    ownersEquity: {
      items: { accountCode: string; accountName: string; balance: number }[];
      total: number;
    };
    retainedEarnings: {
      items: { accountCode: string; accountName: string; balance: number }[];
      total: number;
    };
    netIncome: {
      amount: number;
      description: string;
    };
    total: number;
  };
  totals: {
    totalAssets: number;
    totalLiabilitiesAndEquity: number;
    difference: number;
    isBalanced: boolean;
  };
  ratios: {
    workingCapital: number;
    currentRatio: number;
    debtToEquityRatio: number;
  };
}

interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

export default function BalanceSheetPage() {
  const [data, setData] = useState<BalanceSheetData | null>(null);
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
    fetchBalanceSheet();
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

  const fetchBalanceSheet = async () => {
    try {
      const response = await fetch(
        `/api/financial/reports/balance-sheet?asOfDate=${asOfDate}`
      );
      if (response.ok) {
        const result = await response.json();
        setData(result);
      }
    } catch (error) {
      console.error("Error fetching balance sheet:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Loading balance sheet...</div>
        </div>
      </div>
    );
  }

  // Use totals from API response
  const totalCurrentAssets = data?.assets.current.total || 0;
  const totalFixedAssets = data?.assets.fixed.total || 0;
  const totalOtherAssets = data?.assets.other.total || 0;
  const totalAssets = data?.assets.total || 0;

  const totalCurrentLiabilities = data?.liabilities.current.total || 0;
  const totalLongTermLiabilities = data?.liabilities.longTerm.total || 0;
  const totalLiabilities = data?.liabilities.total || 0;

  const totalEquity = data?.equity.total || 0;

  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;
  const isBalanced = Math.abs(totalAssets - totalLiabilitiesAndEquity) < 0.01;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Balance Sheet</h1>
          <p className="text-gray-600 mt-1">
            Statement of financial position showing assets, liabilities, and
            equity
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
          <Button onClick={fetchBalanceSheet} size="sm">
            Refresh
          </Button>
        </div>
      </div>

      {/* Balance Sheet Report */}
      <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
        <div className="p-6 border-b bg-gray-50">
          <h2 className="text-xl font-bold text-center">Balance Sheet</h2>
          <p className="text-center text-sm text-gray-600 mt-1">
            As of {new Date(asOfDate).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>

        <div className="p-6 space-y-6">
          {/* ASSETS */}
          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-3">ASSETS</h3>

            {/* Current Assets */}
            <div className="ml-4 mb-4">
              <h4 className="font-semibold text-gray-800 mb-2">
                Current Assets
              </h4>
              {data?.assets.current.items.map((item, index) => (
                <div
                  key={index}
                  className="flex justify-between py-1 text-sm ml-4"
                >
                  <span>{item.accountName}</span>
                  <span className="font-mono">
                    {baseCurrency.symbol}{item.balance.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              ))}
              <div className="flex justify-between py-2 border-t font-medium ml-4 mt-2">
                <span>Total Current Assets</span>
                <span className="font-mono">
                  {baseCurrency.symbol}{totalCurrentAssets.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>

            {/* Fixed Assets */}
            <div className="ml-4 mb-4">
              <h4 className="font-semibold text-gray-800 mb-2">
                Fixed Assets
              </h4>
              {data?.assets.fixed.items.map((item, index) => (
                <div
                  key={index}
                  className="flex justify-between py-1 text-sm ml-4"
                >
                  <span>{item.accountName}</span>
                  <span className="font-mono">
                    {baseCurrency.symbol}{item.balance.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              ))}
              <div className="flex justify-between py-2 border-t font-medium ml-4 mt-2">
                <span>Total Fixed Assets</span>
                <span className="font-mono">
                  {baseCurrency.symbol}{totalFixedAssets.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>

            <div className="flex justify-between py-3 border-t-2 border-gray-900 font-bold text-lg">
              <span>TOTAL ASSETS</span>
              <span className="font-mono">
                {baseCurrency.symbol}{totalAssets.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>

          {/* LIABILITIES & EQUITY */}
          <div className="pt-4 border-t-2">
            <h3 className="text-lg font-bold text-gray-900 mb-3">
              LIABILITIES AND EQUITY
            </h3>

            {/* Current Liabilities */}
            <div className="ml-4 mb-4">
              <h4 className="font-semibold text-gray-800 mb-2">
                Current Liabilities
              </h4>
              {data?.liabilities.current.items.map((item, index) => (
                <div
                  key={index}
                  className="flex justify-between py-1 text-sm ml-4"
                >
                  <span>{item.accountName}</span>
                  <span className="font-mono">
                    {baseCurrency.symbol}{item.balance.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              ))}
              <div className="flex justify-between py-2 border-t font-medium ml-4 mt-2">
                <span>Total Current Liabilities</span>
                <span className="font-mono">
                  {baseCurrency.symbol}{totalCurrentLiabilities.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>

            {/* Long-Term Liabilities */}
            <div className="ml-4 mb-4">
              <h4 className="font-semibold text-gray-800 mb-2">
                Long-Term Liabilities
              </h4>
              {data?.liabilities.longTerm.items.map((item, index) => (
                <div
                  key={index}
                  className="flex justify-between py-1 text-sm ml-4"
                >
                  <span>{item.accountName}</span>
                  <span className="font-mono">
                    {baseCurrency.symbol}{item.balance.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              ))}
              <div className="flex justify-between py-2 border-t font-medium ml-4 mt-2">
                <span>Total Long-Term Liabilities</span>
                <span className="font-mono">
                  {baseCurrency.symbol}{totalLongTermLiabilities.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>

            <div className="flex justify-between py-2 border-t font-bold ml-4">
              <span>TOTAL LIABILITIES</span>
              <span className="font-mono">
                {baseCurrency.symbol}{totalLiabilities.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>

            {/* Equity */}
            <div className="ml-4 mb-4 mt-6">
              <h4 className="font-semibold text-gray-800 mb-2">
                Shareholders' Equity
              </h4>
              
              {/* Owner's Equity */}
              {data?.equity.ownersEquity.items.map((item, index) => (
                <div
                  key={`owner-${index}`}
                  className="flex justify-between py-1 text-sm ml-4"
                >
                  <span>{item.accountName}</span>
                  <span className="font-mono">
                    {baseCurrency.symbol}{item.balance.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              ))}
              
              {/* Retained Earnings */}
              {data?.equity.retainedEarnings.items.map((item, index) => (
                <div
                  key={`retained-${index}`}
                  className="flex justify-between py-1 text-sm ml-4"
                >
                  <span>{item.accountName}</span>
                  <span className="font-mono">
                    {baseCurrency.symbol}{item.balance.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              ))}
              
              {/* Net Income */}
              {data?.equity.netIncome && (
                <div className="flex justify-between py-1 text-sm ml-4">
                  <span>{data.equity.netIncome.description}</span>
                  <span className="font-mono">
                    {baseCurrency.symbol}{data.equity.netIncome.amount.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              )}
              
              <div className="flex justify-between py-2 border-t font-bold ml-4 mt-2">
                <span>TOTAL EQUITY</span>
                <span className="font-mono">
                  {baseCurrency.symbol}{totalEquity.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>

            <div className="flex justify-between py-3 border-t-2 border-gray-900 font-bold text-lg">
              <span>TOTAL LIABILITIES AND EQUITY</span>
              <span className="font-mono">
                {baseCurrency.symbol}{totalLiabilitiesAndEquity.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>

            {!isBalanced && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-800">
                ⚠️ Assets do not equal Liabilities + Equity
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-blue-900 mb-1">
          📊 About Balance Sheet
        </h3>
        <p className="text-sm text-blue-800">
          The Balance Sheet shows the financial position of your company at a
          specific date. It follows the accounting equation: Assets =
          Liabilities + Equity. This statement helps understand what the company
          owns (assets), what it owes (liabilities), and the owners' stake
          (equity).
        </p>
      </div>
    </div>
  );
}
