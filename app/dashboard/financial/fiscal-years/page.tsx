"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Edit, Lock, Unlock } from "lucide-react";

interface FiscalYear {
  id: number;
  yearName: string;
  startDate: string;
  endDate: string;
  isClosed: boolean;
  isCurrent: boolean;
}

export default function FiscalYearsPage() {
  const [fiscalYears, setFiscalYears] = useState<FiscalYear[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFiscalYears();
  }, []);

  const fetchFiscalYears = async () => {
    try {
      const response = await fetch("/api/financial/fiscal-years");
      if (response.ok) {
        const data = await response.json();
        // API returns { fiscalYears: [] }
        setFiscalYears(Array.isArray(data) ? data : data.fiscalYears || []);
      }
    } catch (error) {
      console.error("Error fetching fiscal years:", error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusLabel = (year: FiscalYear) => {
    return year.isClosed ? "closed" : "open";
  };

  const getStatusColor = (isClosed: boolean) => {
    return isClosed
      ? "bg-gray-100 text-gray-800"
      : "bg-green-100 text-green-800";
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Loading fiscal years...</div>
        </div>
      </div>
    );
  }

  const currentYear = fiscalYears.find((y) => y.isCurrent);
  const openYears = fiscalYears.filter((y) => !y.isClosed);
  const closedYears = fiscalYears.filter((y) => y.isClosed);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Fiscal Years</h1>
          <p className="text-gray-600 mt-1">
            Manage fiscal years and accounting periods
          </p>
        </div>
        <Button className="flex items-center gap-2">
          <Plus className="w-4 h-4" />
          New Fiscal Year
        </Button>
      </div>

      {/* Current Fiscal Year Card */}
      {currentYear && (
        <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm opacity-90 mb-1">Current Fiscal Year</div>
              <div className="text-3xl font-bold">{currentYear.yearName}</div>
              <div className="text-sm opacity-90 mt-2">
                {new Date(currentYear.startDate).toLocaleDateString()} -{" "}
                {new Date(currentYear.endDate).toLocaleDateString()}
              </div>
            </div>
            <div>
              <span className="inline-flex items-center px-4 py-2 rounded-full text-sm font-medium bg-white text-blue-700 capitalize">
                {getStatusLabel(currentYear)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <div className="text-sm text-gray-600">Total Fiscal Years</div>
          <div className="text-2xl font-bold mt-1">{fiscalYears.length}</div>
        </div>
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <div className="text-sm text-gray-600">Open Years</div>
          <div className="text-2xl font-bold mt-1 text-green-600">
            {openYears.length}
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <div className="text-sm text-gray-600">Closed Years</div>
          <div className="text-2xl font-bold mt-1 text-gray-600">
            {closedYears.length}
          </div>
        </div>
      </div>

      {/* Fiscal Years Table */}
      <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Fiscal Year
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Start Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  End Date
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Current
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {fiscalYears.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-gray-500"
                  >
                    No fiscal years found. Click 'New Fiscal Year' to create your
                    first fiscal year.
                  </td>
                </tr>
              ) : (
                fiscalYears.map((year) => (
                  <tr key={year.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {year.yearName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(year.startDate).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(year.endDate).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusColor(
                          year.isClosed
                        )}`}
                      >
                        {getStatusLabel(year)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      {year.isCurrent && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          Current
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="ghost" size="sm">
                          <Edit className="w-4 h-4" />
                        </Button>
                        {!year.isClosed ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:text-red-700"
                          >
                            <Lock className="w-4 h-4" />
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-green-600 hover:text-green-700"
                          >
                            <Unlock className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Info Notes */}
      <div className="space-y-4">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-blue-900 mb-1">
            📅 About Fiscal Years
          </h3>
          <p className="text-sm text-blue-800">
            A fiscal year is a 12-month period used for financial reporting and
            budgeting. It doesn't have to match the calendar year. Most companies
            use January 1 - December 31, but you can define any period. Each
            fiscal year can be divided into accounting periods (usually months).
          </p>
        </div>

        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-yellow-900 mb-1">
            ⚠️ Closing Fiscal Years
          </h3>
          <p className="text-sm text-yellow-800">
            Before closing a fiscal year, ensure all transactions are posted and
            reconciled. Once closed, you can't post new transactions to that
            period. Closing a year typically involves transferring net income to
            retained earnings and resetting temporary accounts.
          </p>
        </div>

        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-green-900 mb-1">
            ✓ Best Practices
          </h3>
          <ul className="text-sm text-green-800 space-y-1 ml-4 list-disc">
            <li>Create the next fiscal year before closing the current one</li>
            <li>Run all financial reports before year-end</li>
            <li>Review and reconcile all accounts</li>
            <li>Document any year-end adjustments</li>
            <li>Back up your data before closing</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
