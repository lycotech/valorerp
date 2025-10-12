/**
 * Sales Invoice Detail Page
 * Displays invoice details with journal entries and GL postings
 */
'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  ArrowLeft, 
  FileText, 
  Edit, 
  Send, 
  CheckCircle, 
  Printer,
  DollarSign,
  Calendar,
  User,
  BookOpen
} from 'lucide-react';
import Link from 'next/link';

interface Invoice {
  id: number;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  status: string;
  paymentStatus: string;
  subtotal: string;
  taxAmount: string;
  totalAmount: string;
  paidAmount: string;
  balanceAmount: string;
  notes: string | null;
  terms: string | null;
  customer?: {
    customerCode: string;
    customerName: string;
    email: string | null;
    phone: string | null;
    address: string | null;
  };
  lineItems?: Array<{
    id: number;
    description: string;
    quantity: string;
    unitPrice: string;
    taxAmount: string;
    lineTotal: string;
  }>;
  payments?: Array<{
    id: number;
    paymentNumber: string;
    paymentDate: string;
    amount: string;
    paymentMethod: string;
  }>;
}

interface JournalEntry {
  id: number;
  entryNumber: string;
  entryDate: string;
  description: string;
  referenceNumber: string;
  status: string;
  lines?: Array<{
    id: number;
    lineNumber: number;
    account: {
      accountCode: string;
      accountName: string;
      accountType: string;
    };
    debitAmount: string;
    creditAmount: string;
    description: string | null;
  }>;
}

export default function InvoiceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const invoiceId = params?.id as string;

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [journalEntry, setJournalEntry] = useState<JournalEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    if (invoiceId) {
      fetchInvoice();
      fetchJournalEntry();
    }
  }, [invoiceId]);

  const fetchInvoice = async () => {
    try {
      const response = await fetch(`/api/sales/invoices/${invoiceId}`);
      if (response.ok) {
        const data = await response.json();
        setInvoice(data);
      }
    } catch (error) {
      console.error('Error fetching invoice:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchJournalEntry = async () => {
    try {
      // Try to fetch journal entry for this invoice
      const response = await fetch(`/api/sales/invoices/${invoiceId}/journal-entry`);
      if (response.ok) {
        const data = await response.json();
        setJournalEntry(data);
      }
    } catch (error) {
      // Journal entry might not exist yet
      console.log('No journal entry found');
    }
  };

  const handlePost = async () => {
    if (!confirm('Post this invoice to General Ledger? This action cannot be undone.')) return;

    setPosting(true);
    try {
      const response = await fetch(`/api/sales/invoices/${invoiceId}/post`, {
        method: 'POST',
      });

      if (response.ok) {
        alert('Invoice posted to General Ledger successfully!');
        fetchInvoice();
        fetchJournalEntry();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to post invoice');
      }
    } catch (error) {
      console.error('Error posting invoice:', error);
      alert('Error posting invoice');
    } finally {
      setPosting(false);
    }
  };

  const getStatusBadge = (status: string | undefined | null) => {
    if (!status) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-gray-100 text-gray-800">
          UNKNOWN
        </span>
      );
    }

    const styles = {
      draft: 'bg-gray-100 text-gray-800',
      sent: 'bg-blue-100 text-blue-800',
      confirmed: 'bg-green-100 text-green-800',
      posted: 'bg-purple-100 text-purple-800',
      cancelled: 'bg-red-100 text-red-800',
    };

    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${styles[status as keyof typeof styles] || styles.draft}`}>
        {status.toUpperCase()}
      </span>
    );
  };

  const getPaymentStatusBadge = (status: string | undefined | null) => {
    if (!status) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-gray-100 text-gray-800">
          UNKNOWN
        </span>
      );
    }

    const styles = {
      pending: 'bg-yellow-100 text-yellow-800',
      partial: 'bg-orange-100 text-orange-800',
      paid: 'bg-green-100 text-green-800',
      overdue: 'bg-red-100 text-red-800',
    };

    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${styles[status as keyof typeof styles] || styles.pending}`}>
        {status.toUpperCase()}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading invoice...</p>
        </div>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="text-center py-12">
        <p className="text-lg text-gray-600">Invoice not found</p>
        <Link href="/dashboard/sales/invoices">
          <Button className="mt-4">Back to Invoices</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/sales/invoices">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-bold">{invoice.invoiceNumber}</h1>
              {getStatusBadge(invoice.status)}
              {getPaymentStatusBadge(invoice.paymentStatus)}
            </div>
            <p className="text-gray-600 mt-1">Sales Invoice Details</p>
          </div>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Printer className="mr-2 h-4 w-4" />
            Print
          </Button>
          {invoice.status === 'draft' && (
            <Link href={`/dashboard/sales/invoices/${invoiceId}/edit`}>
              <Button variant="outline" size="sm">
                <Edit className="mr-2 h-4 w-4" />
                Edit
              </Button>
            </Link>
          )}
          {(invoice.status === 'confirmed' || invoice.status === 'sent') && !journalEntry && (
            <Button size="sm" onClick={handlePost} disabled={posting}>
              <CheckCircle className="mr-2 h-4 w-4" />
              {posting ? 'Posting...' : 'Post to GL'}
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Left Column - Main Invoice Details */}
        <div className="md:col-span-2 space-y-6">
          {/* Customer Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <User className="mr-2 h-5 w-5" />
                Customer Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div>
                  <p className="text-sm text-gray-600">Customer</p>
                  <p className="font-medium">{invoice.customer?.customerName || 'N/A'}</p>
                  <p className="text-sm text-gray-500">{invoice.customer?.customerCode || ''}</p>
                </div>
                {invoice.customer?.email && (
                  <div>
                    <p className="text-sm text-gray-600">Email</p>
                    <p className="text-sm">{invoice.customer.email}</p>
                  </div>
                )}
                {invoice.customer?.phone && (
                  <div>
                    <p className="text-sm text-gray-600">Phone</p>
                    <p className="text-sm">{invoice.customer.phone}</p>
                  </div>
                )}
                {invoice.customer?.address && (
                  <div>
                    <p className="text-sm text-gray-600">Address</p>
                    <p className="text-sm">{invoice.customer.address}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Line Items */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <FileText className="mr-2 h-5 w-5" />
                Line Items
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Qty</th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Price</th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Tax</th>
                      <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(invoice.lineItems || []).map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3 text-sm">{item.description}</td>
                        <td className="px-4 py-3 text-sm text-right">{parseFloat(item.quantity).toFixed(2)}</td>
                        <td className="px-4 py-3 text-sm text-right">${parseFloat(item.unitPrice).toFixed(2)}</td>
                        <td className="px-4 py-3 text-sm text-right">${parseFloat(item.taxAmount).toFixed(2)}</td>
                        <td className="px-4 py-3 text-sm text-right font-medium">${parseFloat(item.lineTotal).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50">
                    <tr>
                      <td colSpan={4} className="px-4 py-2 text-sm text-right font-medium">Subtotal:</td>
                      <td className="px-4 py-2 text-sm text-right font-medium">${parseFloat(invoice.subtotal).toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td colSpan={4} className="px-4 py-2 text-sm text-right font-medium">Tax:</td>
                      <td className="px-4 py-2 text-sm text-right font-medium">${parseFloat(invoice.taxAmount).toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td colSpan={4} className="px-4 py-2 text-sm text-right font-bold">Total:</td>
                      <td className="px-4 py-2 text-sm text-right font-bold text-blue-600">${parseFloat(invoice.totalAmount).toFixed(2)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {(invoice.notes || invoice.terms) && (
                <div className="mt-4 pt-4 border-t space-y-2">
                  {invoice.terms && (
                    <div>
                      <p className="text-sm font-medium text-gray-700">Payment Terms:</p>
                      <p className="text-sm text-gray-600">{invoice.terms}</p>
                    </div>
                  )}
                  {invoice.notes && (
                    <div>
                      <p className="text-sm font-medium text-gray-700">Notes:</p>
                      <p className="text-sm text-gray-600">{invoice.notes}</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Journal Entry (if posted) */}
          {journalEntry && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <BookOpen className="mr-2 h-5 w-5" />
                  Journal Entry: {journalEntry.entryNumber}
                </CardTitle>
                <CardDescription>
                  Posted on {new Date(journalEntry.entryDate).toLocaleDateString()}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600">Reference:</p>
                      <p className="font-medium">{journalEntry.referenceNumber}</p>
                    </div>
                    <div>
                      <p className="text-gray-600">Status:</p>
                      <p className="font-medium">{journalEntry.status}</p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">#</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Account</th>
                          <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Debit</th>
                          <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Credit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {(journalEntry.lines || []).map((line) => (
                          <tr key={line.id}>
                            <td className="px-4 py-3 text-sm">{line.lineNumber}</td>
                            <td className="px-4 py-3">
                              <div className="text-sm font-medium">{line.account.accountCode} - {line.account.accountName}</div>
                              {line.description && (
                                <div className="text-xs text-gray-500">{line.description}</div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-sm text-right">
                              {parseFloat(line.debitAmount) > 0 ? `$${parseFloat(line.debitAmount).toFixed(2)}` : '-'}
                            </td>
                            <td className="px-4 py-3 text-sm text-right">
                              {parseFloat(line.creditAmount) > 0 ? `$${parseFloat(line.creditAmount).toFixed(2)}` : '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-gray-50 font-medium">
                        <tr>
                          <td colSpan={2} className="px-4 py-2 text-sm text-right">Totals:</td>
                          <td className="px-4 py-2 text-sm text-right">
                            ${(journalEntry.lines || []).reduce((sum, line) => sum + parseFloat(line.debitAmount), 0).toFixed(2)}
                          </td>
                          <td className="px-4 py-2 text-sm text-right">
                            ${(journalEntry.lines || []).reduce((sum, line) => sum + parseFloat(line.creditAmount), 0).toFixed(2)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Payments (if any) */}
          {invoice.payments && invoice.payments.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <DollarSign className="mr-2 h-5 w-5" />
                  Payment History
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {invoice.payments.map((payment) => (
                    <div key={payment.id} className="flex justify-between items-center p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">{payment.paymentNumber}</p>
                        <p className="text-sm text-gray-600">
                          {new Date(payment.paymentDate).toLocaleDateString()} • {payment.paymentMethod}
                        </p>
                      </div>
                      <p className="font-bold text-green-600">${parseFloat(payment.amount).toFixed(2)}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column - Summary */}
        <div className="space-y-6">
          {/* Invoice Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Invoice Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-sm text-gray-600">Invoice Date</p>
                <p className="font-medium flex items-center">
                  <Calendar className="mr-2 h-4 w-4" />
                  {new Date(invoice.invoiceDate).toLocaleDateString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Due Date</p>
                <p className="font-medium flex items-center">
                  <Calendar className="mr-2 h-4 w-4" />
                  {new Date(invoice.dueDate).toLocaleDateString()}
                </p>
              </div>
              <div className="pt-3 border-t">
                <p className="text-sm text-gray-600">Total Amount</p>
                <p className="text-2xl font-bold">${parseFloat(invoice.totalAmount).toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Paid Amount</p>
                <p className="text-lg font-medium text-green-600">${parseFloat(invoice.paidAmount).toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Balance Due</p>
                <p className="text-lg font-bold text-orange-600">${parseFloat(invoice.balanceAmount).toFixed(2)}</p>
              </div>
            </CardContent>
          </Card>

          {/* Actions */}
          {parseFloat(invoice.balanceAmount) > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Link href={`/dashboard/sales/payments/new?invoiceId=${invoice.id}`}>
                  <Button className="w-full" size="sm">
                    <DollarSign className="mr-2 h-4 w-4" />
                    Record Payment
                  </Button>
                </Link>
                <Button variant="outline" className="w-full" size="sm">
                  <Send className="mr-2 h-4 w-4" />
                  Send to Customer
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
