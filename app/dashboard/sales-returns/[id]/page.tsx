/**
 * Sales Return View/Edit Page
 * Display and manage individual sales return
 */
'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, CheckCircle, XCircle, FileText, Edit } from 'lucide-react';
import Link from 'next/link';
import { AccessControl } from '@/components/access-control';

interface SalesReturn {
  id: number;
  returnNumber: string;
  returnDate: string;
  status: string;
  reason: string;
  refundType: string;
  notes: string;
  inspectionNotes: string;
  subtotal: string;
  taxAmount: string;
  totalAmount: string;
  refundedAmount: string;
  invoice: {
    invoiceNumber: string;
    invoiceDate: string;
  };
  customer: {
    customerName: string;
    customerCode: string;
    email: string;
  };
  createdBy: {
    name: string;
    email: string;
  };
  approvedBy?: {
    name: string;
    email: string;
  };
  approvedAt?: string;
  rejectionReason?: string;
  lines: ReturnLine[];
}

interface ReturnLine {
  id: number;
  inventory: {
    itemName: string;
    barcode: string;
  };
  description: string;
  quantityReturned: string;
  quantityAccepted: string;
  quantityRejected: string;
  unitPrice: string;
  itemCondition: string;
  notes: string;
  lineTotal: string;
}

interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

function SalesReturnViewContent() {
  const router = useRouter();
  const params = useParams();
  const returnId = params?.id as string;

  const [salesReturn, setSalesReturn] = useState<SalesReturn | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [baseCurrency, setBaseCurrency] = useState<BaseCurrency>({ code: 'USD', symbol: '$', name: 'US Dollar' });

  useEffect(() => {
    fetchBaseCurrency();
    fetchSalesReturn();
  }, [returnId]);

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

  const fetchSalesReturn = async () => {
    try {
      const response = await fetch(`/api/sales-returns/${returnId}`);
      if (response.ok) {
        const data = await response.json();
        setSalesReturn(data);
      } else {
        alert('Sales return not found');
        router.push('/dashboard/sales-returns');
      }
    } catch (error) {
      console.error('Error fetching sales return:', error);
      alert('Error loading sales return');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!confirm('Approve this return? Items will be restocked to inventory.')) return;

    setActionLoading(true);
    try {
      const response = await fetch(`/api/sales-returns/${returnId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve' }),
      });

      if (response.ok) {
        alert('Return approved successfully!');
        fetchSalesReturn();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to approve return');
      }
    } catch (error) {
      console.error('Error approving return:', error);
      alert('Error approving return');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    const reason = prompt('Enter rejection reason:');
    if (!reason) return;

    setActionLoading(true);
    try {
      const response = await fetch(`/api/sales-returns/${returnId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject', rejectionReason: reason }),
      });

      if (response.ok) {
        alert('Return rejected successfully!');
        fetchSalesReturn();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to reject return');
      }
    } catch (error) {
      console.error('Error rejecting return:', error);
      alert('Error rejecting return');
    } finally {
      setActionLoading(false);
    }
  };

  const handleGenerateCreditNote = async () => {
    if (!confirm('Generate credit note from this return?')) return;

    setActionLoading(true);
    try {
      const response = await fetch('/api/credit-notes/generate-from-return', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ salesReturnId: parseInt(returnId) }),
      });

      if (response.ok) {
        const data = await response.json();
        alert('Credit note generated successfully!');
        router.push(`/dashboard/credit-notes/${data.id}`);
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to generate credit note');
      }
    } catch (error) {
      console.error('Error generating credit note:', error);
      alert('Error generating credit note');
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      pending: 'bg-yellow-100 text-yellow-800',
      inspection: 'bg-blue-100 text-blue-800',
      approved: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800',
      completed: 'bg-purple-100 text-purple-800',
      cancelled: 'bg-gray-100 text-gray-800',
    };

    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${styles[status as keyof typeof styles] || styles.pending}`}>
        {status}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading return...</p>
        </div>
      </div>
    );
  }

  if (!salesReturn) {
    return <div>Return not found</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/sales-returns">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">{salesReturn.returnNumber}</h1>
            <p className="text-gray-600 dark:text-gray-400">Sales Return Details</p>
          </div>
        </div>
        <div className="flex gap-2">
          {salesReturn.status === 'pending' && (
            <>
              <Button
                onClick={handleApprove}
                disabled={actionLoading}
                className="bg-green-600 hover:bg-green-700"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Approve
              </Button>
              <Button
                onClick={handleReject}
                disabled={actionLoading}
                variant="destructive"
              >
                <XCircle className="h-4 w-4 mr-2" />
                Reject
              </Button>
            </>
          )}
          {salesReturn.status === 'approved' && salesReturn.refundType === 'credit_note' && (
            <Button
              onClick={handleGenerateCreditNote}
              disabled={actionLoading}
            >
              <FileText className="h-4 w-4 mr-2" />
              Generate Credit Note
            </Button>
          )}
        </div>
      </div>

      {/* Return Info */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Return Information</CardTitle>
            {getStatusBadge(salesReturn.status)}
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Return Number</p>
              <p className="font-semibold text-lg">{salesReturn.returnNumber}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Return Date</p>
              <p className="font-semibold">{new Date(salesReturn.returnDate).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Invoice Reference</p>
              <Link href={`/dashboard/sales/invoices/${salesReturn.invoice.invoiceNumber}`} className="font-semibold text-blue-600 hover:underline">
                {salesReturn.invoice.invoiceNumber}
              </Link>
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Customer</p>
              <p className="font-semibold">{salesReturn.customer.customerName}</p>
              <p className="text-sm text-gray-500">{salesReturn.customer.customerCode}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Return Reason</p>
              <p className="font-semibold">{salesReturn.reason.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Refund Type</p>
              <p className="font-semibold">{salesReturn.refundType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Created By</p>
              <p className="font-semibold">{salesReturn.createdBy.name}</p>
            </div>
            {salesReturn.approvedBy && (
              <>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Approved By</p>
                  <p className="font-semibold">{salesReturn.approvedBy.name}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Approved At</p>
                  <p className="font-semibold">{new Date(salesReturn.approvedAt!).toLocaleString()}</p>
                </div>
              </>
            )}
          </div>

          {salesReturn.notes && (
            <div className="mt-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">Notes</p>
              <p className="mt-1">{salesReturn.notes}</p>
            </div>
          )}

          {salesReturn.inspectionNotes && (
            <div className="mt-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">Inspection Notes</p>
              <p className="mt-1">{salesReturn.inspectionNotes}</p>
            </div>
          )}

          {salesReturn.rejectionReason && (
            <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
              <p className="text-sm text-red-600 dark:text-red-400 font-medium">Rejection Reason</p>
              <p className="mt-1 text-red-700 dark:text-red-300">{salesReturn.rejectionReason}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Line Items */}
      <Card>
        <CardHeader>
          <CardTitle>Return Items</CardTitle>
          <CardDescription>Items included in this return</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 font-medium text-sm">Item</th>
                  <th className="text-right py-3 px-4 font-medium text-sm">Returned</th>
                  <th className="text-right py-3 px-4 font-medium text-sm">Accepted</th>
                  <th className="text-right py-3 px-4 font-medium text-sm">Rejected</th>
                  <th className="text-left py-3 px-4 font-medium text-sm">Condition</th>
                  <th className="text-right py-3 px-4 font-medium text-sm">Unit Price</th>
                  <th className="text-right py-3 px-4 font-medium text-sm">Total</th>
                </tr>
              </thead>
              <tbody>
                {salesReturn.lines.map((line) => (
                  <tr key={line.id} className="border-b">
                    <td className="py-3 px-4">
                      <div className="font-medium">{line.inventory.itemName}</div>
                      <div className="text-sm text-gray-500">{line.description}</div>
                      {line.notes && (
                        <div className="text-xs text-gray-500 mt-1">Note: {line.notes}</div>
                      )}
                    </td>
                    <td className="text-right py-3 px-4">{parseFloat(line.quantityReturned).toFixed(2)}</td>
                    <td className="text-right py-3 px-4 text-green-600">{parseFloat(line.quantityAccepted).toFixed(2)}</td>
                    <td className="text-right py-3 px-4 text-red-600">{parseFloat(line.quantityRejected).toFixed(2)}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center px-2 py-1 rounded text-xs ${
                        line.itemCondition === 'good' ? 'bg-green-100 text-green-800' :
                        line.itemCondition === 'damaged' ? 'bg-orange-100 text-orange-800' :
                        line.itemCondition === 'defective' ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {line.itemCondition}
                      </span>
                    </td>
                    <td className="text-right py-3 px-4">{baseCurrency.symbol}{parseFloat(line.unitPrice).toFixed(2)}</td>
                    <td className="text-right py-3 px-4 font-medium">{baseCurrency.symbol}{parseFloat(line.lineTotal).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="mt-6 flex justify-end">
            <div className="w-80 space-y-2">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span className="font-medium">{baseCurrency.symbol}{parseFloat(salesReturn.subtotal).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax:</span>
                <span className="font-medium">{baseCurrency.symbol}{parseFloat(salesReturn.taxAmount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold border-t pt-2">
                <span>Total Return:</span>
                <span>{baseCurrency.symbol}{parseFloat(salesReturn.totalAmount).toFixed(2)}</span>
              </div>
              {parseFloat(salesReturn.refundedAmount) > 0 && (
                <div className="flex justify-between text-green-600 border-t pt-2">
                  <span>Refunded:</span>
                  <span className="font-bold">{baseCurrency.symbol}{parseFloat(salesReturn.refundedAmount).toFixed(2)}</span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function SalesReturnViewPage() {
  return (
    <AccessControl requiredRoles={['admin', 'manager']}>
      <SalesReturnViewContent />
    </AccessControl>
  );
}
