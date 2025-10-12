/**
 * Customer Payment Detail Page
 * View payment details and journal entry
 */

'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { formatCurrency } from '@/lib/currency';

interface PaymentDetail {
  id: number;
  paymentNumber: string;
  paymentDate: string;
  amount: string;
  paymentMethod: string;
  reference: string | null;
  notes: string | null;
  createdAt: string;
  customer: {
    id: number;
    customerCode: string;
    customerName: string;
    email: string | null;
    phone: string | null;
  };
  invoice: {
    id: number;
    invoiceNumber: string;
    invoiceDate: string;
    dueDate: string;
    totalAmount: string;
    status: string;
  } | null;
  creator: {
    id: number;
    username: string;
  };
  journalEntry?: {
    id: number;
    entryNumber: string;
    entryDate: string;
    status: string;
    totalDebit: string;
    totalCredit: string;
    lines: {
      id: number;
      lineNumber: number;
      debitAmount: string;
      creditAmount: string;
      description: string;
      account: {
        id: number;
        accountCode: string;
        accountName: string;
      };
    }[];
  };
}

export default function PaymentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const paymentId = params.id as string;

  const [payment, setPayment] = useState<PaymentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    fetchPayment();
  }, [paymentId]);

  const fetchPayment = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/payments/${paymentId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch payment');
      }
      const data = await response.json();
      setPayment(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePostToGL = async () => {
    if (!confirm('Post this payment to General Ledger? This action cannot be undone.')) {
      return;
    }

    try {
      setPosting(true);
      setError('');

      const response = await fetch(`/api/payments/${paymentId}/post`, {
        method: 'POST',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to post to GL');
      }

      // Refresh payment to show journal entry
      await fetchPayment();
      alert('Payment posted to General Ledger successfully!');
    } catch (err: any) {
      setError(err.message);
      alert(`Error: ${err.message}`);
    } finally {
      setPosting(false);
    }
  };

  const formatPaymentMethod = (method: string) => {
    return method.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-lg">Loading payment...</div>
        </div>
      </div>
    );
  }

  if (error || !payment) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error || 'Payment not found'}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{payment.paymentNumber}</h1>
          <p className="text-gray-600 mt-1">Customer Payment Details</p>
        </div>
        <div className="flex gap-3">
          {!payment.journalEntry && (
            <button
              onClick={handlePostToGL}
              disabled={posting}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              {posting ? 'Posting...' : 'Post to GL'}
            </button>
          )}
          <button
            onClick={() => router.back()}
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Back
          </button>
        </div>
      </div>

      {/* Payment Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Payment Details Card */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Payment Information</h2>
          <div className="space-y-3">
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Payment Number:</span>
              <span className="font-medium">{payment.paymentNumber}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Payment Date:</span>
              <span className="font-medium">
                {new Date(payment.paymentDate).toLocaleDateString()}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Payment Method:</span>
              <span className="font-medium">
                <span className="px-2 py-1 bg-gray-100 rounded text-sm">
                  {formatPaymentMethod(payment.paymentMethod)}
                </span>
              </span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Amount:</span>
              <span className="font-bold text-lg text-green-600">
                {formatCurrency(payment.amount)}
              </span>
            </div>
            {payment.reference && (
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-600">Reference:</span>
                <span className="font-medium">{payment.reference}</span>
              </div>
            )}
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Recorded By:</span>
              <span className="font-medium">{payment.creator.username}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Recorded On:</span>
              <span className="font-medium">
                {new Date(payment.createdAt).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-600">GL Status:</span>
              <span className={`font-medium ${payment.journalEntry ? 'text-green-600' : 'text-yellow-600'}`}>
                {payment.journalEntry ? '✓ Posted' : 'Not Posted'}
              </span>
            </div>
          </div>
        </div>

        {/* Customer Details Card */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Customer Information</h2>
          <div className="space-y-3">
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Customer Code:</span>
              <span className="font-medium">{payment.customer.customerCode}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-gray-600">Customer Name:</span>
              <span className="font-medium">{payment.customer.customerName}</span>
            </div>
            {payment.customer.email && (
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-600">Email:</span>
                <span className="font-medium">{payment.customer.email}</span>
              </div>
            )}
            {payment.customer.phone && (
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-600">Phone:</span>
                <span className="font-medium">{payment.customer.phone}</span>
              </div>
            )}
            {payment.invoice && (
              <>
                <div className="pt-4 pb-2 border-t">
                  <h3 className="font-medium mb-2">Related Invoice</h3>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">Invoice Number:</span>
                  <Link
                    href={`/dashboard/sales/invoices/${payment.invoice.id}`}
                    className="font-medium text-blue-600 hover:text-blue-800"
                  >
                    {payment.invoice.invoiceNumber}
                  </Link>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">Invoice Date:</span>
                  <span className="font-medium">
                    {new Date(payment.invoice.invoiceDate).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">Invoice Total:</span>
                  <span className="font-medium">
                    {formatCurrency(payment.invoice.totalAmount)}
                  </span>
                </div>
              </>
            )}
            {!payment.invoice && (
              <div className="pt-4">
                <span className="text-gray-500 italic">Advance Payment (No Invoice)</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Notes */}
      {payment.notes && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-3">Notes</h2>
          <p className="text-gray-700 whitespace-pre-wrap">{payment.notes}</p>
        </div>
      )}

      {/* Journal Entry */}
      {payment.journalEntry && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">General Ledger Entry</h2>
          
          <div className="mb-4 p-4 bg-blue-50 rounded-lg">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Entry Number:</span>
                <div className="font-medium">{payment.journalEntry.entryNumber}</div>
              </div>
              <div>
                <span className="text-gray-600">Entry Date:</span>
                <div className="font-medium">
                  {new Date(payment.journalEntry.entryDate).toLocaleDateString()}
                </div>
              </div>
              <div>
                <span className="text-gray-600">Status:</span>
                <div className="font-medium text-green-600">
                  {payment.journalEntry?.status?.toUpperCase() || 'N/A'}
                </div>
              </div>
              <div>
                <span className="text-gray-600">Balanced:</span>
                <div className={`font-medium ${payment.journalEntry.totalDebit === payment.journalEntry.totalCredit ? 'text-green-600' : 'text-red-600'}`}>
                  {payment.journalEntry.totalDebit === payment.journalEntry.totalCredit ? '✓ Yes' : '✗ No'}
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b-2 border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">#</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">Account</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">Description</th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">Debit</th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">Credit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {payment.journalEntry.lines.map((line) => (
                  <tr key={line.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {line.lineNumber}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <div className="font-medium">{line.account.accountCode}</div>
                      <div className="text-gray-600 text-xs">{line.account.accountName}</div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700">
                      {line.description}
                    </td>
                    <td className="px-4 py-3 text-sm text-right font-medium">
                      {parseFloat(line.debitAmount) > 0 ? formatCurrency(line.debitAmount) : '-'}
                    </td>
                    <td className="px-4 py-3 text-sm text-right font-medium">
                      {parseFloat(line.creditAmount) > 0 ? formatCurrency(line.creditAmount) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 border-t-2 border-gray-300">
                <tr className="font-bold">
                  <td colSpan={3} className="px-4 py-3 text-sm">
                    TOTALS
                  </td>
                  <td className="px-4 py-3 text-sm text-right">
                    {formatCurrency(payment.journalEntry.totalDebit)}
                  </td>
                  <td className="px-4 py-3 text-sm text-right">
                    {formatCurrency(payment.journalEntry.totalCredit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
