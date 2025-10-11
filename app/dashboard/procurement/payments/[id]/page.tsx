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

interface Invoice {
  id: number;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  status: string;
  paymentStatus: string;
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
  lines: JournalLine[];
}

interface SupplierPayment {
  id: number;
  paymentNumber: string;
  paymentDate: string;
  amount: number;
  paymentMethod: string;
  reference: string;
  notes: string;
  supplier: Supplier;
  invoice?: Invoice;
  creator: {
    username: string;
    email: string;
  };
  journalEntry?: JournalEntry;
}

export default function SupplierPaymentDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise);
  const router = useRouter();
  const [payment, setPayment] = useState<SupplierPayment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    fetchPayment();
  }, []);

  const fetchPayment = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/procurement/payments/${params.id}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch payment');
      }

      setPayment(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePostToGL = async () => {
    if (!confirm('Are you sure you want to post this payment to the General Ledger? This action cannot be undone.')) {
      return;
    }

    try {
      setPosting(true);
      setError('');

      const response = await fetch(`/api/procurement/payments/${params.id}/post`, {
        method: 'POST',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to post payment');
      }

      alert('Payment posted to General Ledger successfully!');
      fetchPayment(); // Reload to show journal entry
    } catch (err: any) {
      setError(err.message);
    } finally {
      setPosting(false);
    }
  };

  const getPaymentMethodLabel = (method: string) => {
    const labels: Record<string, string> = {
      cash: 'Cash',
      check: 'Check',
      bank_transfer: 'Bank Transfer',
      credit_card: 'Credit Card',
      online_payment: 'Online Payment',
      mobile_payment: 'Mobile Payment',
    };
    return labels[method] || method;
  };

  const getPaymentMethodBadge = (method: string) => {
    const colors: Record<string, string> = {
      cash: 'bg-green-100 text-green-800',
      check: 'bg-blue-100 text-blue-800',
      bank_transfer: 'bg-purple-100 text-purple-800',
      credit_card: 'bg-orange-100 text-orange-800',
      online_payment: 'bg-indigo-100 text-indigo-800',
      mobile_payment: 'bg-pink-100 text-pink-800',
    };

    return (
      <span className={`px-3 py-1 text-sm font-semibold rounded-full ${colors[method] || 'bg-gray-100 text-gray-800'}`}>
        {getPaymentMethodLabel(method)}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
          <p className="mt-2 text-gray-600">Loading payment...</p>
        </div>
      </div>
    );
  }

  if (error || !payment) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg">
          {error || 'Payment not found'}
        </div>
        <Link
          href="/dashboard/procurement/payments"
          className="inline-block mt-4 text-blue-600 hover:text-blue-800"
        >
          ← Back to Payments
        </Link>
      </div>
    );
  }

  const isPosted = !!payment.journalEntry;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6 flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Payment {payment.paymentNumber}
          </h1>
          <p className="text-gray-600">Supplier payment details</p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/dashboard/procurement/payments"
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            ← Back
          </Link>
          {!isPosted && (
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
        {/* Left Column - Payment Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Payment Information */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Payment Information</h2>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500">Payment Number</p>
                <p className="text-base font-medium text-gray-900">{payment.paymentNumber}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Payment Date</p>
                <p className="text-base font-medium text-gray-900">
                  {new Date(payment.paymentDate).toLocaleDateString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Payment Method</p>
                <div className="mt-1">{getPaymentMethodBadge(payment.paymentMethod)}</div>
              </div>
              <div>
                <p className="text-sm text-gray-500">Amount</p>
                <p className="text-base font-semibold text-gray-900">
                  {formatCurrency(Number(payment.amount))}
                </p>
              </div>
              {payment.reference && (
                <div>
                  <p className="text-sm text-gray-500">Reference</p>
                  <p className="text-base font-medium text-gray-900">{payment.reference}</p>
                </div>
              )}
              <div>
                <p className="text-sm text-gray-500">Created By</p>
                <p className="text-base font-medium text-gray-900">{payment.creator.username}</p>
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

            {payment.notes && (
              <div className="mt-4 pt-4 border-t">
                <p className="text-sm text-gray-500 mb-1">Notes</p>
                <p className="text-base text-gray-900">{payment.notes}</p>
              </div>
            )}
          </div>

          {/* Journal Entry (if posted) */}
          {payment.journalEntry && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Journal Entry</h2>

              <div className="mb-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-500">Entry Number</p>
                    <p className="text-base font-medium text-gray-900">{payment.journalEntry.entryNumber}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Entry Date</p>
                    <p className="text-base font-medium text-gray-900">
                      {new Date(payment.journalEntry.entryDate).toLocaleDateString()}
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
                    {payment.journalEntry.lines.map((line) => (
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
                        {formatCurrency(Number(payment.journalEntry.totalDebit))}
                      </td>
                      <td className="px-4 py-4 text-right text-sm text-gray-900">
                        {formatCurrency(Number(payment.journalEntry.totalCredit))}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-4 text-center">
                <span className={`inline-block px-4 py-2 rounded-lg font-medium ${
                  payment.journalEntry.totalDebit === payment.journalEntry.totalCredit
                    ? 'bg-green-100 text-green-800'
                    : 'bg-red-100 text-red-800'
                }`}>
                  {payment.journalEntry.totalDebit === payment.journalEntry.totalCredit
                    ? '✓ Entry is Balanced'
                    : '✗ Entry is NOT Balanced'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Right Column - Related Info */}
        <div className="space-y-6">
          {/* Supplier Information */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Supplier Information</h2>

            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-500">Supplier Name</p>
                <Link
                  href={`/dashboard/procurement/suppliers/${payment.supplier.id}`}
                  className="text-base font-medium text-blue-600 hover:text-blue-800"
                >
                  {payment.supplier.supplierName}
                </Link>
              </div>
              <div>
                <p className="text-sm text-gray-500">Supplier Code</p>
                <p className="text-base font-medium text-gray-900">{payment.supplier.supplierCode}</p>
              </div>
              {payment.supplier.contactPerson && (
                <div>
                  <p className="text-sm text-gray-500">Contact Person</p>
                  <p className="text-base text-gray-900">{payment.supplier.contactPerson}</p>
                </div>
              )}
              {payment.supplier.email && (
                <div>
                  <p className="text-sm text-gray-500">Email</p>
                  <p className="text-base text-gray-900">{payment.supplier.email}</p>
                </div>
              )}
              {payment.supplier.phone && (
                <div>
                  <p className="text-sm text-gray-500">Phone</p>
                  <p className="text-base text-gray-900">{payment.supplier.phone}</p>
                </div>
              )}
              {payment.supplier.paymentTerms && (
                <div>
                  <p className="text-sm text-gray-500">Payment Terms</p>
                  <p className="text-base text-gray-900">{payment.supplier.paymentTerms}</p>
                </div>
              )}
            </div>
          </div>

          {/* Related Invoice */}
          {payment.invoice && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Related Invoice</h2>

              <div className="space-y-3">
                <div>
                  <p className="text-sm text-gray-500">Invoice Number</p>
                  <Link
                    href={`/dashboard/procurement/invoices/${payment.invoice.id}`}
                    className="text-base font-medium text-blue-600 hover:text-blue-800"
                  >
                    {payment.invoice.invoiceNumber}
                  </Link>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Invoice Date</p>
                  <p className="text-base text-gray-900">
                    {new Date(payment.invoice.invoiceDate).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Due Date</p>
                  <p className="text-base text-gray-900">
                    {new Date(payment.invoice.dueDate).toLocaleDateString()}
                  </p>
                </div>
                <div className="pt-3 border-t">
                  <p className="text-sm text-gray-500">Total Amount</p>
                  <p className="text-base font-medium text-gray-900">
                    {formatCurrency(Number(payment.invoice.totalAmount))}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Paid Amount</p>
                  <p className="text-base font-medium text-green-600">
                    {formatCurrency(Number(payment.invoice.paidAmount))}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Remaining Balance</p>
                  <p className="text-base font-medium text-orange-600">
                    {formatCurrency(Number(payment.invoice.balanceAmount))}
                  </p>
                </div>
              </div>
            </div>
          )}

          {!payment.invoice && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
              <p className="text-sm text-blue-800">
                <span className="font-semibold">Advance Payment</span>
                <br />
                This payment is not linked to a specific invoice.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
