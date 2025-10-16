"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Download, Printer } from "lucide-react";

interface CashFlowData {
  period: {
    startDate: string;
    endDate: string;
  };
  operatingActivities: {
    netIncome: number;
    adjustments: {
      currentAssets: {
        items: { accountCode: string; accountName: string; change: number }[];
        total: number;
      };
      currentLiabilities: {
        items: { accountCode: string; accountName: string; change: number }[];
        total: number;
      };
    };
    netCashFromOperations: number;
  };
  investingActivities: {
    items: { accountCode: string; accountName: string; change: number }[];
    netCashFromInvesting: number;
  };
  financingActivities: {
    liabilities: {
      items: { accountCode: string; accountName: string; change: number }[];
      total: number;
    };
    equity: {
      items: { accountCode: string; accountName: string; change: number }[];
      total: number;
    };
    netCashFromFinancing: number;
  };
  summary: {
    openingCash: number;
    netCashChange: number;
    closingCash: number;
    cashAccounts: { accountCode: string; accountName: string }[];
  };
}

interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

export default function CashFlowPage() {
  const [data, setData] = useState<CashFlowData | null>(null);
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
    fetchCashFlow();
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

  const fetchCashFlow = async () => {
    try {
      const response = await fetch(
        `/api/financial/reports/cash-flow?startDate=${startDate}&endDate=${endDate}`
      );
      if (response.ok) {
        const result = await response.json();
        setData(result);
      }
    } catch (error) {
      console.error("Error fetching cash flow:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Loading cash flow statement...</div>
        </div>
      </div>
    );
  }

  // Use values from API response
  const netOperatingCash = data?.operatingActivities.netCashFromOperations || 0;
  const netInvestingCash = data?.investingActivities.netCashFromInvesting || 0;
  const netFinancingCash = data?.financingActivities.netCashFromFinancing || 0;

  const netCashChange = data?.summary.netCashChange || 0;
  const openingBalance = data?.summary.openingCash || 0;
  const closingBalance = data?.summary.closingCash || 0;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Cash Flow Statement</h1>
          <p className="text-gray-600 mt-1">
            Statement showing cash inflows and outflows from operating,
            investing, and financing activities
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
          <Button onClick={fetchCashFlow} size="sm">
            Refresh
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <div className="text-sm text-gray-600">Operating Cash</div>
          <div className={`text-2xl font-bold mt-1 ${netOperatingCash >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {baseCurrency.symbol}{netOperatingCash.toLocaleString("en-US", {
              minimumFractionDigits: 0,
            })}
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <div className="text-sm text-gray-600">Investing Cash</div>
          <div className={`text-2xl font-bold mt-1 ${netInvestingCash >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {baseCurrency.symbol}{netInvestingCash.toLocaleString("en-US", {
              minimumFractionDigits: 0,
            })}
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <div className="text-sm text-gray-600">Financing Cash</div>
          <div className={`text-2xl font-bold mt-1 ${netFinancingCash >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {baseCurrency.symbol}{netFinancingCash.toLocaleString("en-US", {
              minimumFractionDigits: 0,
            })}
          </div>
        </div>
        <div className={`bg-white p-4 rounded-lg border shadow-sm ${netCashChange >= 0 ? 'border-l-4 border-l-green-500' : 'border-l-4 border-l-red-500'}`}>
          <div className="text-sm text-gray-600">Net Cash Change</div>
          <div className={`text-2xl font-bold mt-1 ${netCashChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {baseCurrency.symbol}{netCashChange.toLocaleString("en-US", {
              minimumFractionDigits: 0,
            })}
          </div>
        </div>
      </div>

      {/* Cash Flow Statement Report */}
      <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
        <div className="p-6 border-b bg-gray-50">
          <h2 className="text-xl font-bold text-center">
            Cash Flow Statement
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
          {/* Opening Balance */}
          <div className="flex justify-between py-3 bg-gray-50 px-4 -mx-6 font-semibold">
            <span>Cash Balance at Beginning of Period</span>
            <span className="font-mono">
              {baseCurrency.symbol}{openingBalance.toLocaleString("en-US", {
                minimumFractionDigits: 2,
              })}
            </span>
          </div>

          {/* OPERATING ACTIVITIES */}
          <div>
            <h3 className="font-bold text-gray-900 mb-3 text-lg">
              CASH FLOWS FROM OPERATING ACTIVITIES
            </h3>
            
            {/* Net Income */}
            <div className="flex justify-between py-1 text-sm ml-4">
              <span>Net Income</span>
              <span className="font-mono">
                {baseCurrency.symbol}{(data?.operatingActivities.netIncome || 0).toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
            
            {/* Adjustments - Current Assets */}
            <div className="ml-4 mt-2">
              <div className="text-sm font-medium text-gray-700">Changes in Current Assets:</div>
              {data?.operatingActivities.adjustments.currentAssets.items?.map((item, index) => (
                <div
                  key={`ca-${index}`}
                  className="flex justify-between py-1 text-sm ml-4"
                >
                  <span>{item.accountName}</span>
                  <span className={`font-mono ${item.change >= 0 ? '' : 'text-red-600'}`}>
                    {baseCurrency.symbol}{item.change.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              ))}
            </div>
            
            {/* Adjustments - Current Liabilities */}
            <div className="ml-4 mt-2">
              <div className="text-sm font-medium text-gray-700">Changes in Current Liabilities:</div>
              {data?.operatingActivities.adjustments.currentLiabilities.items?.map((item, index) => (
                <div
                  key={`cl-${index}`}
                  className="flex justify-between py-1 text-sm ml-4"
                >
                  <span>{item.accountName}</span>
                  <span className={`font-mono ${item.change >= 0 ? '' : 'text-red-600'}`}>
                    {baseCurrency.symbol}{item.change.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              ))}
            </div>
            
            <div className={`flex justify-between py-3 border-t-2 font-bold mt-2 ${netOperatingCash >= 0 ? 'bg-green-50' : 'bg-red-50'} px-4 -mx-6`}>
              <span>Net Cash from Operating Activities</span>
              <span className={`font-mono ${netOperatingCash >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                {baseCurrency.symbol}{netOperatingCash.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>

          {/* INVESTING ACTIVITIES */}
          <div className="pt-4">
            <h3 className="font-bold text-gray-900 mb-3 text-lg">
              CASH FLOWS FROM INVESTING ACTIVITIES
            </h3>
            {data?.investingActivities.items?.map((item, index) => (
              <div
                key={index}
                className="flex justify-between py-1 text-sm ml-4"
              >
                <span>{item.accountName}</span>
                <span className={`font-mono ${item.change >= 0 ? '' : 'text-red-600'}`}>
                  {baseCurrency.symbol}{item.change.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>
            ))}
            <div className={`flex justify-between py-3 border-t-2 font-bold mt-2 ${netInvestingCash >= 0 ? 'bg-green-50' : 'bg-red-50'} px-4 -mx-6`}>
              <span>Net Cash from Investing Activities</span>
              <span className={`font-mono ${netInvestingCash >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                {baseCurrency.symbol}{netInvestingCash.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>

          {/* FINANCING ACTIVITIES */}
          <div className="pt-4">
            <h3 className="font-bold text-gray-900 mb-3 text-lg">
              CASH FLOWS FROM FINANCING ACTIVITIES
            </h3>
            
            {/* Long-term Liabilities */}
            {(data?.financingActivities.liabilities.items?.length ?? 0) > 0 && (
              <div className="mb-2">
                <div className="text-sm font-medium text-gray-700 ml-4">Long-term Debt:</div>
                {data?.financingActivities.liabilities.items?.map((item, index) => (
                  <div
                    key={`debt-${index}`}
                    className="flex justify-between py-1 text-sm ml-8"
                  >
                    <span>{item.accountName}</span>
                    <span className={`font-mono ${item.change >= 0 ? '' : 'text-red-600'}`}>
                      {baseCurrency.symbol}{item.change.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
            
            {/* Equity */}
            {(data?.financingActivities.equity.items?.length ?? 0) > 0 && (
              <div className="mb-2">
                <div className="text-sm font-medium text-gray-700 ml-4">Equity:</div>
                {data?.financingActivities.equity.items?.map((item, index) => (
                  <div
                    key={`equity-${index}`}
                    className="flex justify-between py-1 text-sm ml-8"
                  >
                    <span>{item.accountName}</span>
                    <span className={`font-mono ${item.change >= 0 ? '' : 'text-red-600'}`}>
                      {baseCurrency.symbol}{item.change.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
            
            <div className={`flex justify-between py-3 border-t-2 font-bold mt-2 ${netFinancingCash >= 0 ? 'bg-green-50' : 'bg-red-50'} px-4 -mx-6`}>
              <span>Net Cash from Financing Activities</span>
              <span className={`font-mono ${netFinancingCash >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                {baseCurrency.symbol}{netFinancingCash.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>

          {/* NET CHANGE IN CASH */}
          <div className={`flex justify-between py-4 border-t-4 border-gray-900 font-bold text-lg px-4 -mx-6 ${netCashChange >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
            <span>NET INCREASE (DECREASE) IN CASH</span>
            <span className={`font-mono ${netCashChange >= 0 ? 'text-green-700' : 'text-red-700'}`}>
              {baseCurrency.symbol}{netCashChange.toLocaleString("en-US", {
                minimumFractionDigits: 2,
              })}
            </span>
          </div>

          {/* Closing Balance */}
          <div className="flex justify-between py-4 bg-blue-50 px-4 -mx-6 font-bold text-lg border-t-2">
            <span>Cash Balance at End of Period</span>
            <span className="font-mono text-blue-700">
              {baseCurrency.symbol}{closingBalance.toLocaleString("en-US", {
                minimumFractionDigits: 2,
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-blue-900 mb-1">
          📊 About Cash Flow Statement
        </h3>
        <p className="text-sm text-blue-800">
          The Cash Flow Statement shows how cash moves in and out of your
          business. Operating activities are day-to-day business operations,
          investing activities involve long-term assets, and financing activities
          relate to debt and equity. This statement helps understand liquidity
          and cash management.
        </p>
      </div>
    </div>
  );
}
