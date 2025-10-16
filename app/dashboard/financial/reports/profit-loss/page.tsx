"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Download, Printer } from "lucide-react";

interface IncomeStatementData {
  period: {
    startDate: string;
    endDate: string;
  };
  revenue: {
    items: { accountCode: string; accountName: string; amount: number }[];
    total: number;
  };
  costOfGoodsSold: {
    items: { accountCode: string; accountName: string; amount: number }[];
    total: number;
  };
  grossProfit: {
    amount: number;
    margin: number;
  };
  expenses: {
    operating: {
      items: { accountCode: string; accountName: string; amount: number }[];
      total: number;
    };
    administrative: {
      items: { accountCode: string; accountName: string; amount: number }[];
      total: number;
    };
    financial: {
      items: { accountCode: string; accountName: string; amount: number }[];
      total: number;
    };
    total: number;
  };
  operatingProfit: {
    amount: number;
    margin: number;
  };
  netProfitBeforeTax: {
    amount: number;
    margin: number;
  };
  netProfit: {
    amount: number;
    margin: number;
  };
}

interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

export default function IncomeStatementPage() {
  const [data, setData] = useState<IncomeStatementData | null>(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(
    new Date(new Date().getFullYear(), 0, 1).toISOString().split("T")[0]
  );
  const [endDate, setEndDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [baseCurrency, setBaseCurrency] = useState<BaseCurrency>({
    code: 'USD',
    symbol: '$',
    name: 'US Dollar'
  });

  useEffect(() => {
    fetchIncomeStatement();
    fetchBaseCurrency();
  }, [startDate, endDate]);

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

  const fetchIncomeStatement = async () => {
    try {
      const response = await fetch(
        `/api/financial/reports/profit-loss?startDate=${startDate}&endDate=${endDate}`
      );
      if (response.ok) {
        const result = await response.json();
        setData(result);
      }
    } catch (error) {
      console.error("Error fetching income statement:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Loading income statement...</div>
        </div>
      </div>
    );
  }

  // Use totals from API response
  const totalRevenue = data?.revenue.total || 0;
  const totalCOGS = data?.costOfGoodsSold.total || 0;
  const grossProfit = data?.grossProfit.amount || 0;
  const grossProfitMargin = data?.grossProfit.margin || 0;

  const totalExpenses = data?.expenses.total || 0;
  const operatingProfit = data?.operatingProfit.amount || 0;
  const operatingMargin = data?.operatingProfit.margin || 0;

  const netIncome = data?.netProfit.amount || 0;
  const netMargin = data?.netProfit.margin || 0;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Income Statement</h1>
          <p className="text-gray-600 mt-1">
            Profit & Loss statement showing revenues, expenses, and net income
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
          <label className="text-sm font-medium">Period:</label>
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-48"
          />
          <span>to</span>
          <Input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-48"
          />
          <Button onClick={fetchIncomeStatement} size="sm">
            Refresh
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <div className="text-sm text-gray-600">Total Revenue</div>
          <div className="text-2xl font-bold mt-1">
            {baseCurrency.symbol}{totalRevenue.toLocaleString("en-US", {
              minimumFractionDigits: 0,
            })}
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <div className="text-sm text-gray-600">Gross Profit</div>
          <div className="text-2xl font-bold mt-1">
            {baseCurrency.symbol}{grossProfit.toLocaleString("en-US", {
              minimumFractionDigits: 0,
            })}
          </div>
          <div className="text-xs text-gray-500 mt-1">
            {grossProfitMargin.toFixed(1)}% margin
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <div className="text-sm text-gray-600">Operating Profit</div>
          <div className="text-2xl font-bold mt-1">
            {baseCurrency.symbol}{operatingProfit.toLocaleString("en-US", {
              minimumFractionDigits: 0,
            })}
          </div>
          <div className="text-xs text-gray-500 mt-1">
            {operatingMargin.toFixed(1)}% margin
          </div>
        </div>
        <div className={`bg-white p-4 rounded-lg border shadow-sm ${netIncome >= 0 ? 'border-l-4 border-l-green-500' : 'border-l-4 border-l-red-500'}`}>
          <div className="text-sm text-gray-600">Net Income</div>
          <div className={`text-2xl font-bold mt-1 ${netIncome >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {baseCurrency.symbol}{netIncome.toLocaleString("en-US", {
              minimumFractionDigits: 0,
            })}
          </div>
          <div className="text-xs text-gray-500 mt-1">
            {netMargin.toFixed(1)}% margin
          </div>
        </div>
      </div>

      {/* Income Statement Report */}
      <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
        <div className="p-6 border-b bg-gray-50">
          <h2 className="text-xl font-bold text-center">
            Income Statement (Profit & Loss)
          </h2>
          <p className="text-center text-sm text-gray-600 mt-1">
            For the period{" "}
            {new Date(startDate).toLocaleDateString("en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
            })}{" "}
            to{" "}
            {new Date(endDate).toLocaleDateString("en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
            })}
          </p>
        </div>

        <div className="p-6 space-y-4">
          {/* REVENUE */}
          <div>
            <h3 className="font-bold text-gray-900 mb-2">REVENUE</h3>
            {data?.revenue.items?.map((item, index) => (
              <div
                key={index}
                className="flex justify-between py-1 text-sm ml-4"
              >
                <span>{item.accountName}</span>
                <span className="font-mono">
                  {baseCurrency.symbol}{item.amount.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            ))}
            <div className="flex justify-between py-2 border-t font-bold mt-2">
              <span>Total Revenue</span>
              <span className="font-mono">
                {baseCurrency.symbol}{totalRevenue.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>

          {/* COST OF GOODS SOLD */}
          <div>
            <h3 className="font-bold text-gray-900 mb-2">
              COST OF GOODS SOLD
            </h3>
            {data?.costOfGoodsSold.items?.map((item, index) => (
              <div
                key={index}
                className="flex justify-between py-1 text-sm ml-4"
              >
                <span>{item.accountName}</span>
                <span className="font-mono">
                  {baseCurrency.symbol}{item.amount.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            ))}
            <div className="flex justify-between py-2 border-t font-bold mt-2">
              <span>Total Cost of Goods Sold</span>
              <span className="font-mono">
                {baseCurrency.symbol}{totalCOGS.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>

          {/* GROSS PROFIT */}
          <div className="flex justify-between py-3 border-t-2 border-gray-900 font-bold text-lg bg-green-50 px-4 -mx-6">
            <span>GROSS PROFIT</span>
            <span className="font-mono">
              {baseCurrency.symbol}{grossProfit.toLocaleString("en-US", {
                minimumFractionDigits: 2,
              })}
            </span>
          </div>

          {/* OPERATING EXPENSES */}
          <div>
            <h3 className="font-bold text-gray-900 mb-2">
              OPERATING EXPENSES
            </h3>
            
            {/* Operating Expenses */}
            {data?.expenses.operating.items?.map((item, index) => (
              <div
                key={`op-${index}`}
                className="flex justify-between py-1 text-sm ml-4"
              >
                <span>{item.accountName}</span>
                <span className="font-mono">
                  {baseCurrency.symbol}{item.amount.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            ))}
            
            {/* Administrative Expenses */}
            {data?.expenses.administrative.items?.map((item, index) => (
              <div
                key={`admin-${index}`}
                className="flex justify-between py-1 text-sm ml-4"
              >
                <span>{item.accountName}</span>
                <span className="font-mono">
                  {baseCurrency.symbol}{item.amount.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            ))}
            
            {/* Financial Expenses */}
            {data?.expenses.financial.items?.map((item, index) => (
              <div
                key={`fin-${index}`}
                className="flex justify-between py-1 text-sm ml-4"
              >
                <span>{item.accountName}</span>
                <span className="font-mono">
                  {baseCurrency.symbol}{item.amount.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            ))}
            
            <div className="flex justify-between py-2 border-t font-bold mt-2">
              <span>Total Operating Expenses</span>
              <span className="font-mono">
                {baseCurrency.symbol}{totalExpenses.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>

          {/* OPERATING PROFIT */}
          <div className="flex justify-between py-3 border-t-2 font-bold text-lg bg-blue-50 px-4 -mx-6">
            <span>OPERATING PROFIT</span>
            <span className="font-mono">
              {baseCurrency.symbol}{operatingProfit.toLocaleString("en-US", {
                minimumFractionDigits: 2,
              })}
            </span>
          </div>

          {/* NET INCOME */}
          <div className={`flex justify-between py-4 border-t-4 border-gray-900 font-bold text-xl px-4 -mx-6 ${netIncome >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
            <span>NET INCOME</span>
            <span className={`font-mono ${netIncome >= 0 ? 'text-green-700' : 'text-red-700'}`}>
              ${netIncome.toLocaleString("en-US", {
                minimumFractionDigits: 2,
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-blue-900 mb-1">
          📊 About Income Statement
        </h3>
        <p className="text-sm text-blue-800">
          The Income Statement (also called Profit & Loss) shows your company's
          financial performance over a period. It calculates: Gross Profit =
          Revenue - COGS, Operating Profit = Gross Profit - Expenses, and Net
          Income = Operating Profit - Other Income/Expenses.
        </p>
      </div>
    </div>
  );
}
