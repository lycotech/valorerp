'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface GoodsReceiptNote {
  id: number;
  grnNumber: string;
  receiptDate: string;
  warehouseName: string;
  status: string;
  notes: string | null;
  supplier: {
    id: number;
    supplierCode: string;
    supplierName: string;
    email: string | null;
    phone: string | null;
  };
  purchaseOrder: {
    id: number;
    orderNumber: string;
    orderDate: string;
    lineItems: Array<{
      id: number;
      quantity: number;
      quantityReceived: number;
      unitPrice: number;
      inventory: {
        id: number;
        barcode: string;
        itemName: string;
        baseUnit: string;
      };
    }>;
  } | null;
  creator: {
    username: string;
    email: string;
  };
  lineItems: Array<{
    id: number;
    quantityOrdered: number | null;
    quantityReceived: number;
    unitPrice: number | null;
    notes: string | null;
    inventory: {
      id: number;
      barcode: string;
      itemName: string;
      category: string;
      baseUnit: string;
    };
    purchaseOrderLine: {
      id: number;
      quantity: number;
      quantityReceived: number;
      unitPrice: number;
    } | null;
  }>;
  createdAt: string;
}

export default function GoodsReceiptDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise);
  const router = useRouter();
  const [grn, setGrn] = useState<GoodsReceiptNote | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchGRN();
  }, [params.id]);

  const fetchGRN = async () => {
    try {
      const response = await fetch(`/api/procurement/grns/${params.id}`);
      if (response.ok) {
        const data = await response.json();
        setGrn(data);
      } else {
        alert('Failed to load goods receipt note');
        router.push('/dashboard/procurement/grns');
      }
    } catch (error) {
      console.error('Error fetching GRN:', error);
      alert('Failed to load goods receipt note');
      router.push('/dashboard/procurement/grns');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this GRN? This will reverse inventory quantities.')) {
      return;
    }

    try {
      const response = await fetch(`/api/procurement/grns/${params.id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        alert('Goods receipt note deleted successfully!');
        router.push('/dashboard/procurement/grns');
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to delete goods receipt note');
      }
    } catch (error) {
      console.error('Error deleting GRN:', error);
      alert('Failed to delete goods receipt note');
    }
  };

  if (loading) {
    return <div className="p-8 text-center">Loading goods receipt note...</div>;
  }

  if (!grn) {
    return <div className="p-8 text-center">Goods receipt note not found</div>;
  }

  const totalReceived = grn.lineItems.reduce((sum, line) => sum + parseFloat(line.quantityReceived.toString()), 0);

  return (
    <div className="p-8">
      <div className="mb-6">
        <Link
          href="/dashboard/procurement/grns"
          className="text-blue-600 hover:text-blue-800 mb-4 inline-block"
        >
          ← Back to Goods Receipt Notes
        </Link>
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold">{grn.grnNumber}</h1>
            <p className="text-gray-600 mt-1">Goods Receipt Note Details</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleDelete}
              className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700"
            >
              Delete GRN
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - GRN Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Status */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4">Receipt Information</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600">Status</p>
                <span className="mt-1 inline-block px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
                  {grn.status}
                </span>
              </div>
              <div>
                <p className="text-sm text-gray-600">Receipt Date</p>
                <p className="font-medium">{new Date(grn.receiptDate).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Warehouse</p>
                <p className="font-medium">{grn.warehouseName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Items</p>
                <p className="font-medium">{grn.lineItems.length}</p>
              </div>
            </div>
          </div>

          {/* Purchase Order Link */}
          {grn.purchaseOrder && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-blue-600 mb-1">Received against Purchase Order:</p>
                  <Link
                    href={`/dashboard/procurement/orders/${grn.purchaseOrder.id}`}
                    className="text-lg font-bold text-blue-700 hover:text-blue-900"
                  >
                    {grn.purchaseOrder.orderNumber}
                  </Link>
                  <p className="text-xs text-blue-600 mt-1">
                    Order Date: {new Date(grn.purchaseOrder.orderDate).toLocaleDateString()}
                  </p>
                </div>
                <Link
                  href={`/dashboard/procurement/orders/${grn.purchaseOrder.id}`}
                  className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                >
                  View Order →
                </Link>
              </div>
            </div>
          )}

          {/* Received Items */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4">Received Items</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead>
                  <tr className="text-left text-xs font-medium text-gray-500 uppercase">
                    <th className="pb-3">Item</th>
                    {grn.purchaseOrder && (
                      <>
                        <th className="pb-3">Ordered</th>
                        <th className="pb-3">Previously Received</th>
                      </>
                    )}
                    <th className="pb-3">This Receipt</th>
                    {grn.purchaseOrder && (
                      <>
                        <th className="pb-3">Total Received</th>
                        <th className="pb-3">Remaining</th>
                      </>
                    )}
                    <th className="pb-3">Unit Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {grn.lineItems.map((line) => {
                    const poLine = grn.purchaseOrder?.lineItems.find(pol => pol.id === line.purchaseOrderLine?.id);
                    const totalReceived = poLine ? parseFloat(poLine.quantityReceived.toString()) : parseFloat(line.quantityReceived.toString());
                    const previouslyReceived = poLine ? totalReceived - parseFloat(line.quantityReceived.toString()) : 0;
                    const remaining = poLine ? parseFloat(poLine.quantity.toString()) - totalReceived : 0;

                    return (
                      <tr key={line.id}>
                        <td className="py-3">
                          <div className="font-medium">{line.inventory.itemName}</div>
                          <div className="text-xs text-gray-500">{line.inventory.barcode}</div>
                          <div className="text-xs text-gray-500">{line.inventory.category}</div>
                          {line.notes && <div className="text-xs text-gray-600 mt-1">{line.notes}</div>}
                        </td>
                        {grn.purchaseOrder && poLine && (
                          <>
                            <td className="py-3 text-sm">
                              {parseFloat(poLine.quantity.toString()).toFixed(2)} {line.inventory.baseUnit}
                            </td>
                            <td className="py-3 text-sm text-gray-600">
                              {previouslyReceived.toFixed(2)} {line.inventory.baseUnit}
                            </td>
                          </>
                        )}
                        <td className="py-3">
                          <span className="font-medium text-green-600">
                            {parseFloat(line.quantityReceived.toString()).toFixed(2)} {line.inventory.baseUnit}
                          </span>
                        </td>
                        {grn.purchaseOrder && poLine && (
                          <>
                            <td className="py-3 text-sm font-medium">
                              {totalReceived.toFixed(2)} {line.inventory.baseUnit}
                            </td>
                            <td className="py-3 text-sm">
                              {remaining > 0 ? (
                                <span className="text-yellow-600 font-medium">
                                  {remaining.toFixed(2)} {line.inventory.baseUnit}
                                </span>
                              ) : (
                                <span className="text-green-600 font-medium">Complete</span>
                              )}
                            </td>
                          </>
                        )}
                        <td className="py-3 text-sm">
                          {line.unitPrice ? `₦${parseFloat(line.unitPrice.toString()).toFixed(2)}` : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-6 pt-6 border-t">
              <div className="flex justify-between items-center">
                <span className="text-lg font-bold">Total Items Received:</span>
                <span className="text-lg font-bold text-green-600">{grn.lineItems.length} line items</span>
              </div>
            </div>
          </div>

          {/* Notes */}
          {grn.notes && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-bold mb-4">Notes</h2>
              <p className="text-gray-700 whitespace-pre-wrap">{grn.notes}</p>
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
                  href={`/dashboard/procurement/suppliers/${grn.supplier.id}`}
                  className="font-medium text-blue-600 hover:text-blue-800"
                >
                  {grn.supplier.supplierName}
                </Link>
                <p className="text-xs text-gray-500">{grn.supplier.supplierCode}</p>
              </div>
              {grn.supplier.email && (
                <div>
                  <p className="text-sm text-gray-600">Email</p>
                  <p className="font-medium">{grn.supplier.email}</p>
                </div>
              )}
              {grn.supplier.phone && (
                <div>
                  <p className="text-sm text-gray-600">Phone</p>
                  <p className="font-medium">{grn.supplier.phone}</p>
                </div>
              )}
            </div>
          </div>

          {/* GRN Details */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4">GRN Details</h2>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">GRN Number</p>
                <p className="font-medium">{grn.grnNumber}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Receipt Type</p>
                <p className="font-medium">
                  {grn.purchaseOrder ? 'From Purchase Order' : 'Direct Receipt'}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Created By</p>
                <p className="font-medium">{grn.creator.username}</p>
                <p className="text-xs text-gray-500">{grn.creator.email}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Created At</p>
                <p className="font-medium">{new Date(grn.createdAt).toLocaleString()}</p>
              </div>
            </div>
          </div>

          {/* Inventory Impact */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <h3 className="font-bold text-green-800 mb-2">✓ Inventory Updated</h3>
            <p className="text-sm text-green-700">
              Stock quantities have been increased for all received items in <strong>{grn.warehouseName}</strong>.
            </p>
          </div>

          {/* Actions */}
          {grn.purchaseOrder && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-bold mb-4">Actions</h2>
              <div className="space-y-3">
                <Link
                  href={`/dashboard/procurement/orders/${grn.purchaseOrder.id}`}
                  className="block w-full text-center bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                >
                  View Purchase Order
                </Link>
                <Link
                  href={`/dashboard/procurement/grns/new?orderId=${grn.purchaseOrder.id}`}
                  className="block w-full text-center bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700"
                >
                  Receive More Items
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
