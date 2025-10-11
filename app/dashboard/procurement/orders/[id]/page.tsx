'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { formatCurrency } from '@/lib/currency';

interface PurchaseOrder {
  id: number;
  orderNumber: string;
  orderDate: string;
  requiredDate: string | null;
  status: string;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  notes: string | null;
  terms: string | null;
  supplier: {
    id: number;
    supplierCode: string;
    supplierName: string;
    email: string | null;
    phone: string | null;
    address: string | null;
  };
  creator: {
    username: string;
    email: string;
  };
  lineItems: Array<{
    id: number;
    quantity: number;
    unitPrice: number;
    discountPercent: number;
    lineTotal: number;
    quantityReceived: number;
    notes: string | null;
    inventory: {
      id: number;
      barcode: string;
      itemName: string;
      category: string;
      baseUnit: string;
    };
    totalReceived: number;
    percentReceived: number;
    status: string;
    grnLines: Array<{
      id: number;
      quantityReceived: number;
      grn: {
        grnNumber: string;
        receiptDate: string;
      };
    }>;
  }>;
  goodsReceipts: Array<{
    id: number;
    grnNumber: string;
    receiptDate: string;
    status: string;
  }>;
  invoices: Array<{
    id: number;
    invoiceNumber: string;
    invoiceDate: string;
    totalAmount: number;
    paymentStatus: string;
  }>;
  createdAt: string;
}

export default function PurchaseOrderDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise);
  const router = useRouter();
  const [order, setOrder] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrder();
  }, [params.id]);

  const fetchOrder = async () => {
    try {
      const response = await fetch(`/api/procurement/orders/${params.id}`);
      if (response.ok) {
        const data = await response.json();
        setOrder(data);
      } else {
        alert('Failed to load purchase order');
        router.push('/dashboard/procurement/orders');
      }
    } catch (error) {
      console.error('Error fetching order:', error);
      alert('Failed to load purchase order');
      router.push('/dashboard/procurement/orders');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      draft: 'bg-gray-100 text-gray-800',
      sent: 'bg-blue-100 text-blue-800',
      confirmed: 'bg-green-100 text-green-800',
      partially_completed: 'bg-yellow-100 text-yellow-800',
      completed: 'bg-purple-100 text-purple-800',
      cancelled: 'bg-red-100 text-red-800'
    };

    const labels: Record<string, string> = {
      draft: 'Draft',
      sent: 'Sent',
      confirmed: 'Confirmed',
      partially_completed: 'Partially Received',
      completed: 'Completed',
      cancelled: 'Cancelled'
    };

    return (
      <span className={`px-3 py-1 rounded-full text-sm font-medium ${styles[status] || 'bg-gray-100 text-gray-800'}`}>
        {labels[status] || status}
      </span>
    );
  };

  const getReceiptStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      not_received: 'bg-gray-100 text-gray-800',
      partially_received: 'bg-yellow-100 text-yellow-800',
      fully_received: 'bg-green-100 text-green-800'
    };

    const labels: Record<string, string> = {
      not_received: 'Not Received',
      partially_received: 'Partially Received',
      fully_received: 'Fully Received'
    };

    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100 text-gray-800'}`}>
        {labels[status] || status}
      </span>
    );
  };

  const handleConfirm = async () => {
    if (!confirm('Confirm this purchase order? This will send it to the supplier.')) {
      return;
    }

    try {
      const response = await fetch(`/api/procurement/orders/${params.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'sent' })
      });

      if (response.ok) {
        alert('Purchase order confirmed and sent successfully!');
        fetchOrder();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to confirm purchase order');
      }
    } catch (error) {
      console.error('Error confirming order:', error);
      alert('Failed to confirm purchase order');
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this purchase order? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await fetch(`/api/procurement/orders/${params.id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        alert('Purchase order deleted successfully!');
        router.push('/dashboard/procurement/orders');
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to delete purchase order');
      }
    } catch (error) {
      console.error('Error deleting order:', error);
      alert('Failed to delete purchase order');
    }
  };

  if (loading) {
    return <div className="p-8 text-center">Loading purchase order...</div>;
  }

  if (!order) {
    return <div className="p-8 text-center">Purchase order not found</div>;
  }

  const totalOrdered = order.lineItems.reduce((sum, line) => sum + parseFloat(line.quantity.toString()), 0);
  const totalReceived = order.lineItems.reduce((sum, line) => sum + line.totalReceived, 0);
  const percentReceived = totalOrdered > 0 ? (totalReceived / totalOrdered) * 100 : 0;

  return (
    <div className="p-8">
      <div className="mb-6">
        <Link
          href="/dashboard/procurement/orders"
          className="text-blue-600 hover:text-blue-800 mb-4 inline-block"
        >
          ← Back to Purchase Orders
        </Link>
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold">{order.orderNumber}</h1>
            <p className="text-gray-600 mt-1">Purchase Order Details</p>
          </div>
          <div className="flex gap-2">
            {order.status === 'draft' && order.goodsReceipts.length === 0 && (
              <>
                <button
                  onClick={handleConfirm}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
                >
                  Confirm & Send
                </button>
                <Link
                  href={`/dashboard/procurement/orders/new?id=${order.id}`}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                >
                  Edit Order
                </Link>
                <button
                  onClick={handleDelete}
                  className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700"
                >
                  Delete
                </button>
              </>
            )}
            {(order.status === 'sent' || order.status === 'confirmed' || order.status === 'partially_completed') && (
              <Link
                href={`/dashboard/procurement/grns/new?orderId=${order.id}`}
                className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700"
              >
                Receive Goods
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Order Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order Status */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4">Order Status</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600">Status</p>
                <p className="mt-1">{getStatusBadge(order.status)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Receipt Progress</p>
                <div className="mt-1">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-green-600 h-2 rounded-full transition-all"
                        style={{ width: `${percentReceived}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium">{percentReceived.toFixed(0)}%</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {totalReceived.toFixed(2)} of {totalOrdered.toFixed(2)} items received
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4">Line Items</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead>
                  <tr className="text-left text-xs font-medium text-gray-500 uppercase">
                    <th className="pb-3">Item</th>
                    <th className="pb-3">Ordered</th>
                    <th className="pb-3">Received</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Unit Price</th>
                    <th className="pb-3 text-right">Discount</th>
                    <th className="pb-3 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {order.lineItems.map((line) => (
                    <tr key={line.id}>
                      <td className="py-3">
                        <div className="font-medium">{line.inventory.itemName}</div>
                        <div className="text-xs text-gray-500">{line.inventory.barcode}</div>
                        {line.notes && <div className="text-xs text-gray-600 mt-1">{line.notes}</div>}
                      </td>
                      <td className="py-3">
                        {parseFloat(line.quantity.toString()).toFixed(2)} {line.inventory.baseUnit}
                      </td>
                      <td className="py-3">
                        <div className="font-medium text-green-600">
                          {line.totalReceived.toFixed(2)} {line.inventory.baseUnit}
                        </div>
                        <div className="text-xs text-gray-500">
                          {line.percentReceived.toFixed(0)}%
                        </div>
                      </td>
                      <td className="py-3">
                        {getReceiptStatusBadge(line.status)}
                      </td>
                      <td className="py-3 text-right">
                        {formatCurrency(line.unitPrice)}
                      </td>
                      <td className="py-3 text-right">
                        {parseFloat(line.discountPercent.toString()).toFixed(2)}%
                      </td>
                      <td className="py-3 text-right font-medium">
                        {formatCurrency(line.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="mt-6 pt-6 border-t">
              <div className="max-w-md ml-auto space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-700">Subtotal:</span>
                  <span className="font-medium">{formatCurrency(order.subtotal)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold border-t pt-2">
                  <span>Total Amount:</span>
                  <span>{formatCurrency(order.totalAmount)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* GRN History */}
          {order.goodsReceipts.length > 0 && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-bold mb-4">Goods Receipt Notes</h2>
              <div className="space-y-3">
                {order.goodsReceipts.map((grn) => (
                  <div key={grn.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <Link
                        href={`/dashboard/procurement/grns/${grn.id}`}
                        className="font-medium text-blue-600 hover:text-blue-800"
                      >
                        {grn.grnNumber}
                      </Link>
                      <p className="text-sm text-gray-600">
                        Receipt Date: {new Date(grn.receiptDate).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">
                      {grn.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Invoice History */}
          {order.invoices.length > 0 && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-bold mb-4">Related Invoices</h2>
              <div className="space-y-3">
                {order.invoices.map((invoice) => (
                  <div key={invoice.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <Link
                        href={`/dashboard/procurement/invoices/${invoice.id}`}
                        className="font-medium text-blue-600 hover:text-blue-800"
                      >
                        {invoice.invoiceNumber}
                      </Link>
                      <p className="text-sm text-gray-600">
                        Invoice Date: {new Date(invoice.invoiceDate).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">{formatCurrency(invoice.totalAmount)}</p>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        invoice.paymentStatus === 'paid' ? 'bg-green-100 text-green-800' :
                        invoice.paymentStatus === 'partial' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {invoice.paymentStatus}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column - Supplier & Details */}
        <div className="space-y-6">
          {/* Supplier Info */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4">Supplier</h2>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">Name</p>
                <Link
                  href={`/dashboard/procurement/suppliers/${order.supplier.id}`}
                  className="font-medium text-blue-600 hover:text-blue-800"
                >
                  {order.supplier.supplierName}
                </Link>
                <p className="text-xs text-gray-500">{order.supplier.supplierCode}</p>
              </div>
              {order.supplier.email && (
                <div>
                  <p className="text-sm text-gray-600">Email</p>
                  <p className="font-medium">{order.supplier.email}</p>
                </div>
              )}
              {order.supplier.phone && (
                <div>
                  <p className="text-sm text-gray-600">Phone</p>
                  <p className="font-medium">{order.supplier.phone}</p>
                </div>
              )}
              {order.supplier.address && (
                <div>
                  <p className="text-sm text-gray-600">Address</p>
                  <p className="font-medium">{order.supplier.address}</p>
                </div>
              )}
            </div>
          </div>

          {/* Order Details */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4">Order Details</h2>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">Order Date</p>
                <p className="font-medium">{new Date(order.orderDate).toLocaleDateString()}</p>
              </div>
              {order.requiredDate && (
                <div>
                  <p className="text-sm text-gray-600">Required Date</p>
                  <p className="font-medium">{new Date(order.requiredDate).toLocaleDateString()}</p>
                </div>
              )}
              <div>
                <p className="text-sm text-gray-600">Created By</p>
                <p className="font-medium">{order.creator.username}</p>
                <p className="text-xs text-gray-500">{order.creator.email}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Created At</p>
                <p className="font-medium">{new Date(order.createdAt).toLocaleString()}</p>
              </div>
            </div>
          </div>

          {/* Terms & Notes */}
          {(order.terms || order.notes) && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-bold mb-4">Additional Information</h2>
              {order.terms && (
                <div className="mb-4">
                  <p className="text-sm text-gray-600 mb-1">Terms & Conditions</p>
                  <p className="text-sm">{order.terms}</p>
                </div>
              )}
              {order.notes && (
                <div>
                  <p className="text-sm text-gray-600 mb-1">Notes</p>
                  <p className="text-sm">{order.notes}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
