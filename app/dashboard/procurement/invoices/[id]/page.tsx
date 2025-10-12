'use client';

import { use, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { formatCurrency } from '@/lib/currency';

interface Supplier {
  id: number;
  supplierCode: string;
  supplierName: string;
  contactPerson: string;
  email: string;
  phone: string;
  paymentTerms: string;
}

interface InventoryItem {
  id: number;
  itemCode: string;
  itemName: string;
  unit: string;
}

interface LineItem {
  id: number;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  lineTotal: number;
  notes: string;
  inventory: InventoryItem;
}

interface Payment {
  id: number;
  paymentNumber: string;
  paymentDate: string;
  amount: number;
}

interface JournalLine {
  lineNumber: number;
  debitAmount: number;
  creditAmount: number;
  account: {
    accountCode: string;
    accountName: string;
  };
}

interface JournalEntry {
  id: number;
  entryNumber: string;
  entryDate: string;
  totalDebit: number;
  totalCredit: number;
  lines?: JournalLine[];
}

interface PurchaseInvoice {
  id: number;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  status: string;
  paymentStatus: string;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  notes: string;
  supplier: Supplier;
  lineItems?: LineItem[];
  payments?: Payment[];
  creator: {
    username: string;
  };
  journalEntry?: JournalEntry;
}

export default function PurchaseInvoiceDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise);
  const router = useRouter();
  const [invoice, setInvoice] = useState<PurchaseInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    fetchInvoice();
  }, []);

  const fetchInvoice = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/procurement/invoices/${params.id}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch invoice');
      }

      setInvoice(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePostToGL = async () => {
    if (!confirm('Are you sure you want to post this invoice to the General Ledger? This action cannot be undone.')) {
      return;
    }

    try {
      setPosting(true);
      setError('');

      const response = await fetch(`/api/procurement/invoices/${params.id}/post`, {
        method: 'POST',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to post invoice');
      }

      alert('Invoice posted to General Ledger successfully!');
      fetchInvoice(); // Reload to show journal entry
    } catch (err: any) {
      setError(err.message);
    } finally {
      setPosting(false);
    }
  };

  const getStatusBadge = (status: string | undefined | null) => {
    if (!status) {
      return (
        <span className="px-3 py-1 text-sm font-semibold rounded-full bg-gray-100 text-gray-800">
          Unknown
        </span>
      );
    }

    const colors: Record<string, string> = {
      draft: 'bg-gray-100 text-gray-800',
      pending: 'bg-yellow-100 text-yellow-800',
      confirmed: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800',
    };

    return (
      <span className={`px-3 py-1 text-sm font-semibold rounded-full ${colors[status] || 'bg-gray-100 text-gray-800'}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  const getPaymentStatusBadge = (status: string | undefined | null) => {
    if (!status) {
      return (
        <span className="px-3 py-1 text-sm font-semibold rounded-full bg-gray-100 text-gray-800">
          Unknown
        </span>
      );
    }

    const colors: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-800',
      partial: 'bg-blue-100 text-blue-800',
      paid: 'bg-green-100 text-green-800',
    };

    return (
      <span className={`px-3 py-1 text-sm font-semibold rounded-full ${colors[status] || 'bg-gray-100 text-gray-800'}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
          <p className="mt-2 text-gray-600">Loading invoice...</p>
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg">
          {error || 'Invoice not found'}
        </div>
        <Link
          href="/dashboard/procurement/invoices"
          className="inline-block mt-4 text-blue-600 hover:text-blue-800"
        >
          ← Back to Invoices
        </Link>
      </div>
    );
  }

  const isPosted = !!invoice.journalEntry;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6 flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Purchase Invoice {invoice.invoiceNumber}
          </h1>
          <p className="text-gray-600">Invoice details and line items</p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/dashboard/procurement/invoices"
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            ← Back
          </Link>
          {invoice.status === 'draft' && !isPosted && (
            <Link
              href={`/dashboard/procurement/invoices/new?id=${invoice.id}`}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Edit Invoice
            </Link>
          )}
          {invoice.status === 'confirmed' && !isPosted && (
            <button
              onClick={handlePostToGL}
              disabled={posting}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
            >
              {posting ? 'Posting...' : 'Post to GL'}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Invoice Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Invoice Information */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Invoice Information</h2>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500">Invoice Number</p>
                <p className="text-base font-medium text-gray-900">{invoice.invoiceNumber}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Status</p>
                <div className="mt-1">{getStatusBadge(invoice.status)}</div>
              </div>
              <div>
                <p className="text-sm text-gray-500">Invoice Date</p>
                <p className="text-base font-medium text-gray-900">
                  {new Date(invoice.invoiceDate).toLocaleDateString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Due Date</p>
                <p className="text-base font-medium text-gray-900">
                  {new Date(invoice.dueDate).toLocaleDateString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Payment Status</p>
                <div className="mt-1">{getPaymentStatusBadge(invoice.paymentStatus)}</div>
              </div>
              <div>
                <p className="text-sm text-gray-500">Created By</p>
                <p className="text-base font-medium text-gray-900">{invoice.creator.username}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">GL Status</p>
                <span className={`inline-block px-3 py-1 text-sm font-semibold rounded-full ${
                  isPosted ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                }`}>
                  {isPosted ? 'Posted' : 'Not Posted'}
                </span>
              </div>
            </div>

            {invoice.notes && (
              <div className="mt-4 pt-4 border-t">
                <p className="text-sm text-gray-500 mb-1">Notes</p>
                <p className="text-base text-gray-900">{invoice.notes}</p>
              </div>
            )}
          </div>

          {/* Line Items */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Line Items</h2>
            
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Qty</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Unit Price</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Discount</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Line Total</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {(invoice.lineItems || []).map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-4">
                        <div className="text-sm font-medium text-gray-900">{item.inventory.itemName}</div>
                        <div className="text-sm text-gray-500">{item.inventory.itemCode}</div>
                        {item.notes && <div className="text-xs text-gray-400 mt-1">{item.notes}</div>}
                      </td>
                      <td className="px-4 py-4 text-right text-sm text-gray-900">
                        {Number(item.quantity).toFixed(2)} {item.inventory.unit}
                      </td>
                      <td className="px-4 py-4 text-right text-sm text-gray-900">
                        {formatCurrency(Number(item.unitPrice))}
                      </td>
                      <td className="px-4 py-4 text-right text-sm text-gray-900">
                        {Number(item.discountPercent).toFixed(2)}%
                      </td>
                      <td className="px-4 py-4 text-right text-sm font-medium text-gray-900">
                        {formatCurrency(Number(item.lineTotal))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Journal Entry (if posted) */}
          {invoice.journalEntry && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Journal Entry</h2>
              
              <div className="mb-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-500">Entry Number</p>
                    <p className="text-base font-medium text-gray-900">{invoice.journalEntry.entryNumber}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Entry Date</p>
                    <p className="text-base font-medium text-gray-900">
                      {new Date(invoice.journalEntry.entryDate).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Account</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Debit</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Credit</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {(invoice.journalEntry.lines || []).map((line) => (
                      <tr key={line.lineNumber}>
                        <td className="px-4 py-4">
                          <div className="text-sm font-medium text-gray-900">{line.account.accountName}</div>
                          <div className="text-sm text-gray-500">{line.account.accountCode}</div>
                        </td>
                        <td className="px-4 py-4 text-right text-sm text-gray-900">
                          {line.debitAmount > 0 ? formatCurrency(Number(line.debitAmount)) : '-'}
                        </td>
                        <td className="px-4 py-4 text-right text-sm text-gray-900">
                          {line.creditAmount > 0 ? formatCurrency(Number(line.creditAmount)) : '-'}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-gray-50 font-semibold">
                      <td className="px-4 py-4 text-sm text-gray-900">Total</td>
                      <td className="px-4 py-4 text-right text-sm text-gray-900">
                        {formatCurrency(Number(invoice.journalEntry.totalDebit))}
                      </td>
                      <td className="px-4 py-4 text-right text-sm text-gray-900">
                        {formatCurrency(Number(invoice.journalEntry.totalCredit))}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-4 text-center">
                <span className={`inline-block px-4 py-2 rounded-lg font-medium ${
                  invoice.journalEntry.totalDebit === invoice.journalEntry.totalCredit
                    ? 'bg-green-100 text-green-800'
                    : 'bg-red-100 text-red-800'
                }`}>
                  {invoice.journalEntry.totalDebit === invoice.journalEntry.totalCredit
                    ? '✓ Entry is Balanced'
                    : '✗ Entry is NOT Balanced'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Right Column - Summary & Related Info */}
        <div className="space-y-6">
          {/* Supplier Information */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Supplier Information</h2>
            
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-500">Supplier Name</p>
                <Link
                  href={`/dashboard/procurement/suppliers/${invoice.supplier.id}`}
                  className="text-base font-medium text-blue-600 hover:text-blue-800"
                >
                  {invoice.supplier.supplierName}
                </Link>
              </div>
              <div>
                <p className="text-sm text-gray-500">Supplier Code</p>
                <p className="text-base font-medium text-gray-900">{invoice.supplier.supplierCode}</p>
              </div>
              {invoice.supplier.contactPerson && (
                <div>
                  <p className="text-sm text-gray-500">Contact Person</p>
                  <p className="text-base text-gray-900">{invoice.supplier.contactPerson}</p>
                </div>
              )}
              {invoice.supplier.email && (
                <div>
                  <p className="text-sm text-gray-500">Email</p>
                  <p className="text-base text-gray-900">{invoice.supplier.email}</p>
                </div>
              )}
              {invoice.supplier.phone && (
                <div>
                  <p className="text-sm text-gray-500">Phone</p>
                  <p className="text-base text-gray-900">{invoice.supplier.phone}</p>
                </div>
              )}
              {invoice.supplier.paymentTerms && (
                <div>
                  <p className="text-sm text-gray-500">Payment Terms</p>
                  <p className="text-base text-gray-900">{invoice.supplier.paymentTerms}</p>
                </div>
              )}
            </div>
          </div>

          {/* Invoice Totals */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Invoice Totals</h2>
            
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-gray-500">Subtotal</span>
                <span className="text-base font-medium text-gray-900">
                  {formatCurrency(Number(invoice.subtotal))}
                </span>
              </div>
              {invoice.discountAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">Discount</span>
                  <span className="text-base font-medium text-red-600">
                    -{formatCurrency(Number(invoice.discountAmount))}
                  </span>
                </div>
              )}
              {invoice.taxAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">Tax</span>
                  <span className="text-base font-medium text-gray-900">
                    {formatCurrency(Number(invoice.taxAmount))}
                  </span>
                </div>
              )}
              <div className="pt-3 border-t flex justify-between">
                <span className="text-base font-semibold text-gray-900">Total Amount</span>
                <span className="text-base font-semibold text-gray-900">
                  {formatCurrency(Number(invoice.totalAmount))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-500">Paid Amount</span>
                <span className="text-base font-medium text-green-600">
                  {formatCurrency(Number(invoice.paidAmount))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-500">Balance Due</span>
                <span className="text-base font-medium text-orange-600">
                  {formatCurrency(Number(invoice.balanceAmount))}
                </span>
              </div>
            </div>
          </div>

          {/* Payments */}
          {(invoice.payments || []).length > 0 && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Payments</h2>
              
              <div className="space-y-3">
                {(invoice.payments || []).map((payment) => (
                  <div key={payment.id} className="flex justify-between items-center pb-3 border-b last:border-b-0">
                    <div>
                      <Link
                        href={`/dashboard/procurement/payments/${payment.id}`}
                        className="text-sm font-medium text-blue-600 hover:text-blue-800"
                      >
                        {payment.paymentNumber}
                      </Link>
                      <p className="text-xs text-gray-500">
                        {new Date(payment.paymentDate).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="text-sm font-medium text-gray-900">
                      {formatCurrency(Number(payment.amount))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
