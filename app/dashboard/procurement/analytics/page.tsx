/**
 * Procurement Analytics Dashboard
 * Comprehensive analytics and insights for procurement operations
 */
'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  TrendingUp,
  TrendingDown,
  Package,
  FileText,
  DollarSign,
  Users,
  Clock,
  AlertTriangle,
  Download,
  Calendar,
  BarChart3,
} from 'lucide-react';
import Link from 'next/link';

interface AnalyticsData {
  summary: {
    purchaseOrders: {
      count: number;
      totalValue: number;
      byStatus: Array<{ status: string; count: number; totalValue: number }>;
    };
    purchaseInvoices: {
      count: number;
      totalValue: number;
      paidAmount: number;
      balanceAmount: number;
      byStatus: Array<{ status: string; count: number; totalValue: number }>;
      byPaymentStatus: Array<{ status: string; count: number; balanceAmount: number }>;
    };
    goodsReceiptNotes: {
      count: number;
      byStatus: Array<{ status: string; count: number }>;
    };
    paymentPerformance: {
      overdueInvoices: number;
      overdueAmount: number;
    };
  };
  topSuppliers: Array<{
    supplierId: number;
    supplierCode: string;
    supplierName: string;
    totalSpend: number;
    invoiceCount: number;
  }>;
  monthlyTrends: Array<{
    month: string;
    year: number;
    totalAmount: number;
    invoiceCount: number;
  }>;
  processingTimes: {
    avgPoToGrnDays: number;
    avgGrnToInvoiceDays: number;
    avgInvoiceToPaymentDays: number;
  };
  topItems: Array<{
    itemId: number;
    itemCode: string;
    itemName: string;
    totalQuantity: number;
    totalAmount: number;
    orderCount: number;
  }>;
  supplierPerformance: Array<{
    supplierId: number;
    supplierName: string;
    totalOrders: number;
    onTimeDeliveries: number;
    onTimePercentage: string;
    avgDeliveryDays: string;
  }>;
}

interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

export default function ProcurementAnalyticsDashboard() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('30'); // days
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [suppliers, setSuppliers] = useState<Array<{ id: number; supplierName: string }>>([]);
  const [baseCurrency, setBaseCurrency] = useState<BaseCurrency>({
    code: 'USD',
    symbol: '$',
    name: 'US Dollar'
  });

  useEffect(() => {
    // Fetch suppliers list for filter
    fetch('/api/procurement/suppliers')
      .then((r) => r.json())
      .then((data) => {
        if (data.suppliers) {
          setSuppliers(data.suppliers);
        }
      })
      .catch((e) => console.error('Error fetching suppliers:', e));
    
    // Fetch base currency
    fetchBaseCurrency();
    
    // Fetch analytics data
    fetchAnalytics();
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [dateRange, selectedSupplier]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      
      if (dateRange !== 'all') {
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(dateRange));
        params.append('startDate', startDate.toISOString());
        params.append('endDate', endDate.toISOString());
      }
      
      if (selectedSupplier) {
        params.append('supplierId', selectedSupplier);
      }

      const response = await fetch(`/api/procurement/analytics?${params.toString()}`);
      if (response.ok) {
        const analyticsData = await response.json();
        setData(analyticsData);
      } else {
        const errorText = await response.text();
        console.error('Failed to fetch analytics:', response.status, errorText);
      }
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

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

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: baseCurrency.code,
      currencyDisplay: 'symbol'
    }).format(amount);
  };

  const safeNumber = (value: number | null | undefined, decimals: number = 1): string => {
    if (value === null || value === undefined || isNaN(value)) {
      return '0';
    }
    return Number(value).toFixed(decimals);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
          <p className="text-gray-600">Failed to load analytics data</p>
          <Button onClick={fetchAnalytics} className="mt-4">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Procurement Analytics</h1>
          <p className="text-gray-500 mt-1">Comprehensive insights into procurement operations</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/dashboard/procurement/reports">
            <Button variant="outline">
              <FileText className="mr-2 h-4 w-4" />
              Detailed Reports
            </Button>
          </Link>
          <Button>
            <Download className="mr-2 h-4 w-4" />
            Export Dashboard
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Calendar className="inline h-4 w-4 mr-1" />
                Date Range
              </label>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
                <option value="180">Last 6 months</option>
                <option value="365">Last year</option>
                <option value="all">All time</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Users className="inline h-4 w-4 mr-1" />
                Supplier
              </label>
              <select
                value={selectedSupplier}
                onChange={(e) => setSelectedSupplier(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Suppliers</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.supplierName}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <Button onClick={fetchAnalytics} className="w-full">
                Apply Filters
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Purchase Orders</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.summary.purchaseOrders.count || 0}</div>
            <p className="text-xs text-muted-foreground">
              Total Value: {formatCurrency(data.summary.purchaseOrders.totalValue || 0)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Purchase Invoices</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.summary.purchaseInvoices.count || 0}</div>
            <p className="text-xs text-muted-foreground">
              Total Value: {formatCurrency(data.summary.purchaseInvoices.totalValue || 0)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Outstanding Balance</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(data.summary.purchaseInvoices.balanceAmount || 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              Paid: {formatCurrency(data.summary.purchaseInvoices.paidAmount || 0)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue Invoices</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {data.summary.paymentPerformance.overdueInvoices || 0}
            </div>
            <p className="text-xs text-red-600">
              Amount: {formatCurrency(data.summary.paymentPerformance.overdueAmount || 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Trends */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <TrendingUp className="mr-2 h-5 w-5" />
              Monthly Purchase Trends
            </CardTitle>
            <CardDescription>Purchase value and volume over time</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data.monthlyTrends.slice(-6).map((trend, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="text-sm font-medium">{trend.month}</div>
                    <div className="text-xs text-gray-500">{trend.invoiceCount || 0} invoices</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold">
                      {formatCurrency(trend.totalAmount || 0)}
                    </div>
                    <div className="w-32 bg-gray-200 rounded-full h-2 mt-1">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{
                          width: `${
                            ((trend.totalAmount || 0) /
                              Math.max(...data.monthlyTrends.map((t) => t.totalAmount || 0), 1)) *
                            100
                          }%`,
                        }}
                      ></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Top Suppliers */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Users className="mr-2 h-5 w-5" />
              Top Suppliers by Spend
            </CardTitle>
            <CardDescription>Highest spending suppliers</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data.topSuppliers.slice(0, 5).map((supplier, index) => (
                <div key={supplier.supplierId} className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-semibold text-sm">
                      {index + 1}
                    </div>
                    <div>
                      <div className="text-sm font-medium">{supplier.supplierName}</div>
                      <div className="text-xs text-gray-500">
                        {supplier.invoiceCount || 0} invoices
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold">
                      {formatCurrency(supplier.totalSpend || 0)}
                    </div>
                    <div className="w-24 bg-gray-200 rounded-full h-2 mt-1">
                      <div
                        className="bg-green-600 h-2 rounded-full"
                        style={{
                          width: `${
                            ((supplier.totalSpend || 0) /
                              Math.max(...data.topSuppliers.map((s) => s.totalSpend || 0), 1)) *
                            100
                          }%`,
                        }}
                      ></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Processing Times */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Clock className="mr-2 h-5 w-5" />
              Average Processing Times
            </CardTitle>
            <CardDescription>Time taken for each procurement stage</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div>
                <div className="flex justify-between mb-2">
                  <span className="text-sm font-medium">PO to GRN</span>
                  <span className="text-sm font-semibold">
                    {safeNumber(data.processingTimes.avgPoToGrnDays)} days
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div
                    className="bg-blue-500 h-3 rounded-full"
                    style={{
                      width: `${Math.min(
                        ((data.processingTimes.avgPoToGrnDays || 0) / 30) * 100,
                        100
                      )}%`,
                    }}
                  ></div>
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-2">
                  <span className="text-sm font-medium">GRN to Invoice</span>
                  <span className="text-sm font-semibold">
                    {safeNumber(data.processingTimes.avgGrnToInvoiceDays)} days
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div
                    className="bg-green-500 h-3 rounded-full"
                    style={{
                      width: `${Math.min(
                        ((data.processingTimes.avgGrnToInvoiceDays || 0) / 30) * 100,
                        100
                      )}%`,
                    }}
                  ></div>
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-2">
                  <span className="text-sm font-medium">Invoice to Payment</span>
                  <span className="text-sm font-semibold">
                    {safeNumber(data.processingTimes.avgInvoiceToPaymentDays)} days
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div
                    className="bg-purple-500 h-3 rounded-full"
                    style={{
                      width: `${Math.min(
                        ((data.processingTimes.avgInvoiceToPaymentDays || 0) / 30) * 100,
                        100
                      )}%`,
                    }}
                  ></div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Order Status Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <BarChart3 className="mr-2 h-5 w-5" />
              Order Status Distribution
            </CardTitle>
            <CardDescription>Current status of purchase orders</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data.summary.purchaseOrders.byStatus.map((status) => (
                <div key={status.status} className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="text-sm font-medium capitalize">
                      {status.status.replace('_', ' ')}
                    </div>
                    <div className="text-xs text-gray-500">{status.count} orders</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold">
                      {formatCurrency(status.totalValue)}
                    </div>
                    <div className="w-32 bg-gray-200 rounded-full h-2 mt-1">
                      <div
                        className={`h-2 rounded-full ${
                          status.status === 'completed'
                            ? 'bg-green-600'
                            : status.status === 'pending'
                            ? 'bg-yellow-600'
                            : 'bg-blue-600'
                        }`}
                        style={{
                          width: `${
                            (status.count / data.summary.purchaseOrders.count) * 100
                          }%`,
                        }}
                      ></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Items */}
        <Card>
          <CardHeader>
            <CardTitle>Top Purchased Items</CardTitle>
            <CardDescription>Most frequently purchased items</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium text-gray-700">Item</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-700">Quantity</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-700">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.topItems.slice(0, 5).map((item) => (
                    <tr key={item.itemId} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="font-medium">{item.itemName}</div>
                        <div className="text-xs text-gray-500">{item.itemCode}</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {safeNumber(item.totalQuantity, 2)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium">
                        {formatCurrency(item.totalAmount || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Supplier Performance */}
        <Card>
          <CardHeader>
            <CardTitle>Supplier Performance</CardTitle>
            <CardDescription>Delivery metrics and on-time performance</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium text-gray-700">Supplier</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-700">On Time %</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-700">Avg Days</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.supplierPerformance.slice(0, 5).map((supplier) => (
                    <tr key={supplier.supplierId} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="font-medium">{supplier.supplierName}</div>
                        <div className="text-xs text-gray-500">
                          {supplier.totalOrders} orders
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            parseFloat(supplier.onTimePercentage) >= 90
                              ? 'bg-green-100 text-green-800'
                              : parseFloat(supplier.onTimePercentage) >= 70
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {supplier.onTimePercentage}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm font-medium">
                          {supplier.avgDeliveryDays} days
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
