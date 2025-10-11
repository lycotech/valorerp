/**
 * Supplier Detail Page
 * View supplier information and related transactions
 */

'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { formatCurrency } from '@/lib/currency';

interface SupplierDetail {
  id: number;
  supplierCode: string;
  supplierName: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
  taxId: string | null;
  paymentTerms: string | null;
  bankName: string | null;
  bankAccount: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  purchaseOrders: {
    id: number;
    orderNumber: string;
    orderDate: string;
    totalAmount: string;
    status: string;
  }[];
  invoices: {
    id: number;
    invoiceNumber: string;
    invoiceDate: string;
    totalAmount: string;
    status: string;
  }[];
  payments: {
    id: number;
    paymentNumber: string;
    paymentDate: string;
    amount: string;
  }[];
}

export default function SupplierDetailPage() {
  const params = useParams();
  const router = useRouter();
  const supplierId = params.id as string;

  const [supplier, setSupplier] = useState<SupplierDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchSupplier();
  }, [supplierId]);

  const fetchSupplier = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/procurement/suppliers/${supplierId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch supplier');
      }
      const data = await response.json();
      setSupplier(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-lg">Loading supplier...</div>
        </div>
      </div>
    );
  }

  if (error || !supplier) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error || 'Supplier not found'}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold">{supplier.supplierName}</h1>
            <span
              className={`px-3 py-1 text-sm font-medium rounded-full ${
                supplier.isActive
                  ? 'bg-green-100 text-green-800'
                  : 'bg-gray-100 text-gray-800'
              }`}
            >
              {supplier.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
          <p className="text-gray-600 mt-1">{supplier.supplierCode}</p>
        </div>
        <div className="flex gap-3">
          <Link
            href={`/dashboard/procurement/suppliers/${supplier.id}/edit`}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Edit Supplier
          </Link>
          <button
            onClick={() => router.back()}
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Back
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Supplier Information */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contact Information */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">Contact Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {supplier.contactPerson && (
                <div>
                  <span className="text-sm text-gray-600">Contact Person</span>
                  <p className="font-medium">{supplier.contactPerson}</p>
                </div>
              )}
              {supplier.email && (
                <div>
                  <span className="text-sm text-gray-600">Email</span>
                  <p className="font-medium">{supplier.email}</p>
                </div>
              )}
              {supplier.phone && (
                <div>
                  <span className="text-sm text-gray-600">Phone</span>
                  <p className="font-medium">{supplier.phone}</p>
                </div>
              )}
              {supplier.taxId && (
                <div>
                  <span className="text-sm text-gray-600">Tax ID</span>
                  <p className="font-medium">{supplier.taxId}</p>
                </div>
              )}
            </div>
          </div>

          {/* Address */}
          {(supplier.address || supplier.city || supplier.state || supplier.country) && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4">Address</h2>
              <div className="space-y-2">
                {supplier.address && <p>{supplier.address}</p>}
                <p>
                  {[supplier.city, supplier.state, supplier.postalCode]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                {supplier.country && <p>{supplier.country}</p>}
              </div>
            </div>
          )}

          {/* Payment & Banking */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">Payment & Banking</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {supplier.paymentTerms && (
                <div>
                  <span className="text-sm text-gray-600">Payment Terms</span>
                  <p className="font-medium">{supplier.paymentTerms}</p>
                </div>
              )}
              {supplier.bankName && (
                <div>
                  <span className="text-sm text-gray-600">Bank Name</span>
                  <p className="font-medium">{supplier.bankName}</p>
                </div>
              )}
              {supplier.bankAccount && (
                <div className="md:col-span-2">
                  <span className="text-sm text-gray-600">Account Number</span>
                  <p className="font-medium">{supplier.bankAccount}</p>
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          {supplier.notes && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4">Notes</h2>
              <p className="text-gray-700 whitespace-pre-wrap">{supplier.notes}</p>
            </div>
          )}
        </div>

        {/* Right Column - Transactions */}
        <div className="space-y-6">
          {/* Recent Purchase Orders */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Recent Purchase Orders</h2>
              <Link
                href={`/dashboard/procurement/purchase-orders?supplierId=${supplier.id}`}
                className="text-sm text-blue-600 hover:text-blue-800"
              >
                View All
              </Link>
            </div>
            {supplier.purchaseOrders.length === 0 ? (
              <p className="text-sm text-gray-500">No purchase orders yet</p>
            ) : (
              <div className="space-y-3">
                {supplier.purchaseOrders.map((order) => (
                  <div
                    key={order.id}
                    className="border-b border-gray-100 pb-3 last:border-0"
                  >
                    <Link
                      href={`/dashboard/procurement/purchase-orders/${order.id}`}
                      className="text-sm font-medium text-blue-600 hover:text-blue-800"
                    >
                      {order.orderNumber}
                    </Link>
                    <div className="flex justify-between text-xs text-gray-600 mt-1">
                      <span>{new Date(order.orderDate).toLocaleDateString()}</span>
                      <span className="font-medium">
                        {formatCurrency(order.totalAmount)}
                      </span>
                    </div>
                    <span
                      className={`inline-block mt-1 px-2 py-0.5 text-xs rounded ${
                        order.status === 'completed'
                          ? 'bg-green-100 text-green-800'
                          : order.status === 'pending'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Invoices */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Recent Invoices</h2>
              <Link
                href={`/dashboard/procurement/invoices?supplierId=${supplier.id}`}
                className="text-sm text-blue-600 hover:text-blue-800"
              >
                View All
              </Link>
            </div>
            {supplier.invoices.length === 0 ? (
              <p className="text-sm text-gray-500">No invoices yet</p>
            ) : (
              <div className="space-y-3">
                {supplier.invoices.map((invoice) => (
                  <div
                    key={invoice.id}
                    className="border-b border-gray-100 pb-3 last:border-0"
                  >
                    <Link
                      href={`/dashboard/procurement/invoices/${invoice.id}`}
                      className="text-sm font-medium text-blue-600 hover:text-blue-800"
                    >
                      {invoice.invoiceNumber}
                    </Link>
                    <div className="flex justify-between text-xs text-gray-600 mt-1">
                      <span>
                        {new Date(invoice.invoiceDate).toLocaleDateString()}
                      </span>
                      <span className="font-medium">
                        {formatCurrency(invoice.totalAmount)}
                      </span>
                    </div>
                    <span
                      className={`inline-block mt-1 px-2 py-0.5 text-xs rounded ${
                        invoice.status === 'confirmed'
                          ? 'bg-green-100 text-green-800'
                          : invoice.status === 'draft'
                          ? 'bg-gray-100 text-gray-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}
                    >
                      {invoice.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Payments */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Recent Payments</h2>
              <Link
                href={`/dashboard/procurement/payments?supplierId=${supplier.id}`}
                className="text-sm text-blue-600 hover:text-blue-800"
              >
                View All
              </Link>
            </div>
            {supplier.payments.length === 0 ? (
              <p className="text-sm text-gray-500">No payments yet</p>
            ) : (
              <div className="space-y-3">
                {supplier.payments.map((payment) => (
                  <div
                    key={payment.id}
                    className="border-b border-gray-100 pb-3 last:border-0"
                  >
                    <Link
                      href={`/dashboard/procurement/payments/${payment.id}`}
                      className="text-sm font-medium text-blue-600 hover:text-blue-800"
                    >
                      {payment.paymentNumber}
                    </Link>
                    <div className="flex justify-between text-xs text-gray-600 mt-1">
                      <span>
                        {new Date(payment.paymentDate).toLocaleDateString()}
                      </span>
                      <span className="font-medium text-green-600">
                        {formatCurrency(payment.amount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
