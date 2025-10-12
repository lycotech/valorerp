/**
 * Procurement Reports Page
 * Generate detailed procurement reports in various formats
 */
'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Download,
  FileText,
  Users,
  Package,
  TrendingUp,
  Calendar,
  DollarSign,
  Clock,
  AlertCircle,
} from 'lucide-react';

export default function ProcurementReportsPage() {
  const [suppliers, setSuppliers] = useState<Array<{ id: number; supplierName: string }>>([]);
  const [warehouses, setWarehouses] = useState<Array<{ id: number; warehouseName: string }>>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Fetch suppliers
    fetch('/api/procurement/suppliers')
      .then((r) => r.json())
      .then((data) => {
        if (data.suppliers) {
          setSuppliers(data.suppliers);
        }
      })
      .catch((e) => console.error('Error fetching suppliers:', e));

    // Fetch warehouses
    fetch('/api/warehouses/list')
      .then((r) => r.json())
      .then((data) => {
        if (data.warehouses) {
          setWarehouses(data.warehouses);
        }
      })
      .catch((e) => console.error('Error fetching warehouses:', e));
  }, []);

  const downloadReport = (type: string, params: Record<string, string>) => {
    setLoading(true);
    const queryParams = new URLSearchParams(params);
    const url = `/api/procurement/reports?type=${type}&${queryParams.toString()}`;
    
    window.open(url, '_blank');
    
    setTimeout(() => setLoading(false), 1000);
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Procurement Reports</h1>
          <p className="text-gray-500 mt-1">
            Generate comprehensive reports for procurement operations
          </p>
        </div>
      </div>

      {/* Purchase Orders Reports */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Package className="mr-2 h-5 w-5" />
            Purchase Orders Reports
          </CardTitle>
          <CardDescription>Reports related to purchase orders</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <PurchaseOrdersReport
              suppliers={suppliers}
              downloadReport={downloadReport}
              loading={loading}
            />
            <PurchaseOrdersByStatusReport
              downloadReport={downloadReport}
              loading={loading}
            />
            <OverduePurchaseOrdersReport
              downloadReport={downloadReport}
              loading={loading}
            />
            <PurchaseOrdersTimelineReport
              downloadReport={downloadReport}
              loading={loading}
            />
          </div>
        </CardContent>
      </Card>

      {/* Purchase Invoices Reports */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <FileText className="mr-2 h-5 w-5" />
            Purchase Invoices Reports
          </CardTitle>
          <CardDescription>Reports related to purchase invoices</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <PurchaseInvoicesReport
              suppliers={suppliers}
              downloadReport={downloadReport}
              loading={loading}
            />
            <PaymentStatusReport
              downloadReport={downloadReport}
              loading={loading}
            />
            <OverdueInvoicesReport
              downloadReport={downloadReport}
              loading={loading}
            />
            <InvoiceAgingReport
              downloadReport={downloadReport}
              loading={loading}
            />
          </div>
        </CardContent>
      </Card>

      {/* Supplier Reports */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Users className="mr-2 h-5 w-5" />
            Supplier Reports
          </CardTitle>
          <CardDescription>Reports related to suppliers</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <SupplierSpendReport
              suppliers={suppliers}
              downloadReport={downloadReport}
              loading={loading}
            />
            <SupplierPerformanceReport
              downloadReport={downloadReport}
              loading={loading}
            />
            <SupplierListReport
              downloadReport={downloadReport}
              loading={loading}
            />
            <SupplierDeliveryReport
              suppliers={suppliers}
              downloadReport={downloadReport}
              loading={loading}
            />
          </div>
        </CardContent>
      </Card>

      {/* GRN Reports */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Package className="mr-2 h-5 w-5" />
            Goods Receipt Notes Reports
          </CardTitle>
          <CardDescription>Reports related to goods receipt notes</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <GRNReport
              warehouses={warehouses}
              downloadReport={downloadReport}
              loading={loading}
            />
            <GRNByStatusReport
              downloadReport={downloadReport}
              loading={loading}
            />
            <GRNQualityReport
              downloadReport={downloadReport}
              loading={loading}
            />
            <GRNTimelineReport
              downloadReport={downloadReport}
              loading={loading}
            />
          </div>
        </CardContent>
      </Card>

      {/* Analytics Reports */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <TrendingUp className="mr-2 h-5 w-5" />
            Analytics & Insights Reports
          </CardTitle>
          <CardDescription>Advanced analytics and trend reports</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <SpendAnalysisReport
              downloadReport={downloadReport}
              loading={loading}
            />
            <ProcurementTrendsReport
              downloadReport={downloadReport}
              loading={loading}
            />
            <TopItemsReport
              downloadReport={downloadReport}
              loading={loading}
            />
            <CostSavingsReport
              downloadReport={downloadReport}
              loading={loading}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Individual report components
function PurchaseOrdersReport({
  suppliers,
  downloadReport,
  loading,
}: {
  suppliers: Array<{ id: number; supplierName: string }>;
  downloadReport: (type: string, params: Record<string, string>) => void;
  loading: boolean;
}) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [format, setFormat] = useState('xlsx');

  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">Purchase Orders Report</div>
      <div className="text-xs text-gray-500 mb-3">All purchase orders with filters</div>
      <div className="space-y-2">
        <Input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          placeholder="Start Date"
        />
        <Input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          placeholder="End Date"
        />
        <select
          className="w-full rounded-md border px-3 py-2 text-sm"
          value={supplierId}
          onChange={(e) => setSupplierId(e.target.value)}
        >
          <option value="">All Suppliers</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.supplierName}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            className="flex-1 rounded-md border px-2 py-2 text-sm"
            value={format}
            onChange={(e) => setFormat(e.target.value)}
          >
            <option value="xlsx">Excel</option>
            <option value="csv">CSV</option>
            <option value="pdf">PDF</option>
          </select>
          <Button
            size="sm"
            onClick={() =>
              downloadReport('purchase_orders', {
                format,
                startDate,
                endDate,
                supplierId,
              })
            }
            disabled={loading}
          >
            <Download className="h-4 w-4 mr-1" />
            Download
          </Button>
        </div>
      </div>
    </div>
  );
}

function PurchaseOrdersByStatusReport({
  downloadReport,
  loading,
}: {
  downloadReport: (type: string, params: Record<string, string>) => void;
  loading: boolean;
}) {
  const [format, setFormat] = useState('xlsx');
  const [status, setStatus] = useState('');

  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">PO by Status Report</div>
      <div className="text-xs text-gray-500 mb-3">Orders grouped by status</div>
      <div className="space-y-2">
        <select
          className="w-full rounded-md border px-3 py-2 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="received">Received</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <div className="flex gap-2">
          <select
            className="flex-1 rounded-md border px-2 py-2 text-sm"
            value={format}
            onChange={(e) => setFormat(e.target.value)}
          >
            <option value="xlsx">Excel</option>
            <option value="csv">CSV</option>
            <option value="pdf">PDF</option>
          </select>
          <Button
            size="sm"
            onClick={() =>
              downloadReport('purchase_orders_by_status', {
                format,
                status,
              })
            }
            disabled={loading}
          >
            <Download className="h-4 w-4 mr-1" />
            Download
          </Button>
        </div>
      </div>
    </div>
  );
}

function OverduePurchaseOrdersReport({
  downloadReport,
  loading,
}: {
  downloadReport: (type: string, params: Record<string, string>) => void;
  loading: boolean;
}) {
  const [format, setFormat] = useState('xlsx');

  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1 flex items-center">
        <AlertCircle className="h-4 w-4 mr-1 text-red-500" />
        Overdue Purchase Orders
      </div>
      <div className="text-xs text-gray-500 mb-3">Orders past expected delivery date</div>
      <div className="space-y-2">
        <div className="flex gap-2">
          <select
            className="flex-1 rounded-md border px-2 py-2 text-sm"
            value={format}
            onChange={(e) => setFormat(e.target.value)}
          >
            <option value="xlsx">Excel</option>
            <option value="csv">CSV</option>
            <option value="pdf">PDF</option>
          </select>
          <Button
            size="sm"
            onClick={() =>
              downloadReport('overdue_purchase_orders', {
                format,
              })
            }
            disabled={loading}
          >
            <Download className="h-4 w-4 mr-1" />
            Download
          </Button>
        </div>
      </div>
    </div>
  );
}

function PurchaseOrdersTimelineReport({
  downloadReport,
  loading,
}: {
  downloadReport: (type: string, params: Record<string, string>) => void;
  loading: boolean;
}) {
  const [format, setFormat] = useState('xlsx');
  const [months, setMonths] = useState('12');

  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">PO Timeline Report</div>
      <div className="text-xs text-gray-500 mb-3">Monthly breakdown of purchase orders</div>
      <div className="space-y-2">
        <select
          className="w-full rounded-md border px-3 py-2 text-sm"
          value={months}
          onChange={(e) => setMonths(e.target.value)}
        >
          <option value="3">Last 3 months</option>
          <option value="6">Last 6 months</option>
          <option value="12">Last 12 months</option>
          <option value="24">Last 24 months</option>
        </select>
        <div className="flex gap-2">
          <select
            className="flex-1 rounded-md border px-2 py-2 text-sm"
            value={format}
            onChange={(e) => setFormat(e.target.value)}
          >
            <option value="xlsx">Excel</option>
            <option value="csv">CSV</option>
            <option value="pdf">PDF</option>
          </select>
          <Button
            size="sm"
            onClick={() =>
              downloadReport('purchase_orders_timeline', {
                format,
                months,
              })
            }
            disabled={loading}
          >
            <Download className="h-4 w-4 mr-1" />
            Download
          </Button>
        </div>
      </div>
    </div>
  );
}

// Similar component patterns for other reports...
function PurchaseInvoicesReport({
  suppliers,
  downloadReport,
  loading,
}: {
  suppliers: Array<{ id: number; supplierName: string }>;
  downloadReport: (type: string, params: Record<string, string>) => void;
  loading: boolean;
}) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [format, setFormat] = useState('xlsx');

  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">Purchase Invoices Report</div>
      <div className="text-xs text-gray-500 mb-3">All purchase invoices with filters</div>
      <div className="space-y-2">
        <Input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          placeholder="Start Date"
        />
        <Input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          placeholder="End Date"
        />
        <select
          className="w-full rounded-md border px-3 py-2 text-sm"
          value={supplierId}
          onChange={(e) => setSupplierId(e.target.value)}
        >
          <option value="">All Suppliers</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.supplierName}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            className="flex-1 rounded-md border px-2 py-2 text-sm"
            value={format}
            onChange={(e) => setFormat(e.target.value)}
          >
            <option value="xlsx">Excel</option>
            <option value="csv">CSV</option>
            <option value="pdf">PDF</option>
          </select>
          <Button
            size="sm"
            onClick={() =>
              downloadReport('purchase_invoices', {
                format,
                startDate,
                endDate,
                supplierId,
              })
            }
            disabled={loading}
          >
            <Download className="h-4 w-4 mr-1" />
            Download
          </Button>
        </div>
      </div>
    </div>
  );
}

// Add remaining report components with similar patterns...
// (PaymentStatusReport, OverdueInvoicesReport, InvoiceAgingReport, etc.)
// For brevity, I'll create simplified versions

function PaymentStatusReport({ downloadReport, loading }: any) {
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">Payment Status Report</div>
      <div className="text-xs text-gray-500 mb-3">Invoices by payment status</div>
      <div className="flex gap-2 mt-2">
        <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="xlsx">Excel</option>
          <option value="csv">CSV</option>
          <option value="pdf">PDF</option>
        </select>
        <Button size="sm" onClick={() => downloadReport('payment_status', { format })} disabled={loading}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
    </div>
  );
}

function OverdueInvoicesReport({ downloadReport, loading }: any) {
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1 flex items-center">
        <AlertCircle className="h-4 w-4 mr-1 text-red-500" />
        Overdue Invoices Report
      </div>
      <div className="text-xs text-gray-500 mb-3">Invoices past due date</div>
      <div className="flex gap-2 mt-2">
        <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="xlsx">Excel</option>
          <option value="csv">CSV</option>
          <option value="pdf">PDF</option>
        </select>
        <Button size="sm" onClick={() => downloadReport('overdue_invoices', { format })} disabled={loading}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
    </div>
  );
}

function InvoiceAgingReport({ downloadReport, loading }: any) {
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">Invoice Aging Report</div>
      <div className="text-xs text-gray-500 mb-3">Age analysis of unpaid invoices</div>
      <div className="flex gap-2 mt-2">
        <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="xlsx">Excel</option>
          <option value="csv">CSV</option>
          <option value="pdf">PDF</option>
        </select>
        <Button size="sm" onClick={() => downloadReport('invoice_aging', { format })} disabled={loading}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
    </div>
  );
}

function SupplierSpendReport({ suppliers, downloadReport, loading }: any) {
  const [supplierId, setSupplierId] = useState('');
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">Supplier Spend Report</div>
      <div className="text-xs text-gray-500 mb-3">Total spend by supplier</div>
      <div className="space-y-2">
        <select className="w-full rounded-md border px-3 py-2 text-sm" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
          <option value="">All Suppliers</option>
          {suppliers.map((s: any) => (
            <option key={s.id} value={s.id}>{s.supplierName}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="xlsx">Excel</option>
            <option value="csv">CSV</option>
            <option value="pdf">PDF</option>
          </select>
          <Button size="sm" onClick={() => downloadReport('supplier_spend', { format, supplierId })} disabled={loading}>
            <Download className="h-4 w-4 mr-1" />
            Download
          </Button>
        </div>
      </div>
    </div>
  );
}

function SupplierPerformanceReport({ downloadReport, loading }: any) {
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">Supplier Performance Report</div>
      <div className="text-xs text-gray-500 mb-3">Delivery and quality metrics</div>
      <div className="flex gap-2 mt-2">
        <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="xlsx">Excel</option>
          <option value="csv">CSV</option>
          <option value="pdf">PDF</option>
        </select>
        <Button size="sm" onClick={() => downloadReport('supplier_performance', { format })} disabled={loading}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
    </div>
  );
}

function SupplierListReport({ downloadReport, loading }: any) {
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">Supplier List Report</div>
      <div className="text-xs text-gray-500 mb-3">Complete supplier directory</div>
      <div className="flex gap-2 mt-2">
        <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="xlsx">Excel</option>
          <option value="csv">CSV</option>
          <option value="pdf">PDF</option>
        </select>
        <Button size="sm" onClick={() => downloadReport('supplier_list', { format })} disabled={loading}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
    </div>
  );
}

function SupplierDeliveryReport({ suppliers, downloadReport, loading }: any) {
  const [supplierId, setSupplierId] = useState('');
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">Supplier Delivery Report</div>
      <div className="text-xs text-gray-500 mb-3">Delivery times and performance</div>
      <div className="space-y-2">
        <select className="w-full rounded-md border px-3 py-2 text-sm" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
          <option value="">All Suppliers</option>
          {suppliers.map((s: any) => (
            <option key={s.id} value={s.id}>{s.supplierName}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="xlsx">Excel</option>
            <option value="csv">CSV</option>
            <option value="pdf">PDF</option>
          </select>
          <Button size="sm" onClick={() => downloadReport('supplier_delivery', { format, supplierId })} disabled={loading}>
            <Download className="h-4 w-4 mr-1" />
            Download
          </Button>
        </div>
      </div>
    </div>
  );
}

function GRNReport({ warehouses, downloadReport, loading }: any) {
  const [warehouseId, setWarehouseId] = useState('');
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">GRN Report</div>
      <div className="text-xs text-gray-500 mb-3">All goods receipt notes</div>
      <div className="space-y-2">
        <select className="w-full rounded-md border px-3 py-2 text-sm" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
          <option value="">All Warehouses</option>
          {warehouses.map((w: any) => (
            <option key={w.id} value={w.id}>{w.warehouseName}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="xlsx">Excel</option>
            <option value="csv">CSV</option>
            <option value="pdf">PDF</option>
          </select>
          <Button size="sm" onClick={() => downloadReport('grn_report', { format, warehouseId })} disabled={loading}>
            <Download className="h-4 w-4 mr-1" />
            Download
          </Button>
        </div>
      </div>
    </div>
  );
}

function GRNByStatusReport({ downloadReport, loading }: any) {
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">GRN by Status Report</div>
      <div className="text-xs text-gray-500 mb-3">GRNs grouped by status</div>
      <div className="flex gap-2 mt-2">
        <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="xlsx">Excel</option>
          <option value="csv">CSV</option>
          <option value="pdf">PDF</option>
        </select>
        <Button size="sm" onClick={() => downloadReport('grn_by_status', { format })} disabled={loading}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
    </div>
  );
}

function GRNQualityReport({ downloadReport, loading }: any) {
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">GRN Quality Report</div>
      <div className="text-xs text-gray-500 mb-3">Quality ratings and issues</div>
      <div className="flex gap-2 mt-2">
        <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="xlsx">Excel</option>
          <option value="csv">CSV</option>
          <option value="pdf">PDF</option>
        </select>
        <Button size="sm" onClick={() => downloadReport('grn_quality', { format })} disabled={loading}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
    </div>
  );
}

function GRNTimelineReport({ downloadReport, loading }: any) {
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">GRN Timeline Report</div>
      <div className="text-xs text-gray-500 mb-3">Monthly breakdown of receipts</div>
      <div className="flex gap-2 mt-2">
        <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="xlsx">Excel</option>
          <option value="csv">CSV</option>
          <option value="pdf">PDF</option>
        </select>
        <Button size="sm" onClick={() => downloadReport('grn_timeline', { format })} disabled={loading}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
    </div>
  );
}

function SpendAnalysisReport({ downloadReport, loading }: any) {
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">Spend Analysis Report</div>
      <div className="text-xs text-gray-500 mb-3">Comprehensive spend breakdown</div>
      <div className="flex gap-2 mt-2">
        <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="xlsx">Excel</option>
          <option value="csv">CSV</option>
          <option value="pdf">PDF</option>
        </select>
        <Button size="sm" onClick={() => downloadReport('spend_analysis', { format })} disabled={loading}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
    </div>
  );
}

function ProcurementTrendsReport({ downloadReport, loading }: any) {
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">Procurement Trends Report</div>
      <div className="text-xs text-gray-500 mb-3">Historical trends and patterns</div>
      <div className="flex gap-2 mt-2">
        <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="xlsx">Excel</option>
          <option value="csv">CSV</option>
          <option value="pdf">PDF</option>
        </select>
        <Button size="sm" onClick={() => downloadReport('procurement_trends', { format })} disabled={loading}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
    </div>
  );
}

function TopItemsReport({ downloadReport, loading }: any) {
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">Top Items Report</div>
      <div className="text-xs text-gray-500 mb-3">Most purchased items</div>
      <div className="flex gap-2 mt-2">
        <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="xlsx">Excel</option>
          <option value="csv">CSV</option>
          <option value="pdf">PDF</option>
        </select>
        <Button size="sm" onClick={() => downloadReport('top_items', { format })} disabled={loading}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
    </div>
  );
}

function CostSavingsReport({ downloadReport, loading }: any) {
  const [format, setFormat] = useState('xlsx');
  return (
    <div className="rounded-md border p-4">
      <div className="font-medium mb-1">Cost Savings Report</div>
      <div className="text-xs text-gray-500 mb-3">Savings and discounts analysis</div>
      <div className="flex gap-2 mt-2">
        <select className="flex-1 rounded-md border px-2 py-2 text-sm" value={format} onChange={(e) => setFormat(e.target.value)}>
          <option value="xlsx">Excel</option>
          <option value="csv">CSV</option>
          <option value="pdf">PDF</option>
        </select>
        <Button size="sm" onClick={() => downloadReport('cost_savings', { format })} disabled={loading}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
    </div>
  );
}
