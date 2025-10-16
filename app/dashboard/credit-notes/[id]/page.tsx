/**
 * Credit Note View Page
 * Display credit note details with allocation functionality
 */
'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, DollarSign, XCircle, FileText } from 'lucide-react';
import Link from 'next/link';
import { AccessControl } from '@/components/access-control';

interface CreditNote {
  id: number;
  creditNoteNumber: string;
  creditNoteDate: string;
  status: string;
  reason: string;
  notes: string;
  subtotal: string;
  taxAmount: string;
  totalAmount: string;
  allocatedAmount: string;
  balanceAmount: string;
  customer: {
    customerName: string;
    customerCode: string;
    email: string;
  };
  invoice?: {
    invoiceNumber: string;
  };
  salesReturn?: {
    returnNumber: string;
  };
  createdBy: {
    name: string;
    email: string;
  };
  voidedBy?: {
    name: string;
  };
  voidedAt?: string;
  voidReason?: string;
  lines: CreditNoteLine[];
  allocations: CreditNoteAllocation[];
}

interface CreditNoteLine {
  id: number;
  description: string;
  quantity: string;
  unitPrice: string;
  taxRate: string;
  taxAmount: string;
  lineTotal: string;
}

interface CreditNoteAllocation {
  id: number;
  allocationType: string;
  amount: string;
  allocationDate: string;
  notes: string;
  invoice?: {
    invoiceNumber: string;
  };
  paymentMethod?: string;
  referenceNumber?: string;
}

interface Invoice {
  id: number;
  invoiceNumber: string;
  invoiceDate: string;
  totalAmount: string;
  balanceAmount: string;
}

interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

function CreditNoteViewContent() {
  const router = useRouter();
  const params = useParams();
  const creditNoteId = params?.id as string;

  const [creditNote, setCreditNote] = useState<CreditNote | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [baseCurrency, setBaseCurrency] = useState<BaseCurrency>({ code: 'USD', symbol: '$', name: 'US Dollar' });

  // Allocation modal state
  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [allocationType, setAllocationType] = useState<'invoice_credit' | 'cash_refund' | 'account_credit'>('invoice_credit');
  const [allocateAmount, setAllocateAmount] = useState('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [allocationNotes, setAllocationNotes] = useState('');
  const [customerInvoices, setCustomerInvoices] = useState<Invoice[]>([]);

  useEffect(() => {
    fetchBaseCurrency();
    fetchCreditNote();
  }, [creditNoteId]);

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

  const fetchCreditNote = async () => {
    try {
      const response = await fetch(`/api/credit-notes/${creditNoteId}`);
      if (response.ok) {
        const data = await response.json();
        setCreditNote(data);
        
        // Fetch customer invoices for allocation
        if (data.customer && parseFloat(data.balanceAmount) > 0) {
          fetchCustomerInvoices(data.customer.id);
        }
      } else {
        alert('Credit note not found');
        router.push('/dashboard/credit-notes');
      }
    } catch (error) {
      console.error('Error fetching credit note:', error);
      alert('Error loading credit note');
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomerInvoices = async (customerId: number) => {
    try {
      const response = await fetch(`/api/sales/invoices?customerId=${customerId}&status=confirmed`);
      if (response.ok) {
        const data = await response.json();
        const invoices = Array.isArray(data) ? data : (data.invoices || []);
        // Filter invoices with balance
        const unpaidInvoices = invoices.filter((inv: Invoice) => parseFloat(inv.balanceAmount) > 0);
        setCustomerInvoices(unpaidInvoices);
      }
    } catch (error) {
      console.error('Error fetching customer invoices:', error);
    }
  };

  const handleVoid = async () => {
    const reason = prompt('Enter void reason:');
    if (!reason) return;

    setActionLoading(true);
    try {
      const response = await fetch(`/api/credit-notes/${creditNoteId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voidReason: reason }),
      });

      if (response.ok) {
        alert('Credit note voided successfully!');
        fetchCreditNote();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to void credit note');
      }
    } catch (error) {
      console.error('Error voiding credit note:', error);
      alert('Error voiding credit note');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAllocate = async () => {
    // Validation
    if (!creditNote) return;

    const amount = parseFloat(allocateAmount);
    if (!amount || amount <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    const balance = parseFloat(creditNote.balanceAmount);
    if (amount > balance) {
      alert(`Amount cannot exceed balance of ${baseCurrency.symbol}${balance.toFixed(2)}`);
      return;
    }

    if (allocationType === 'invoice_credit' && !selectedInvoiceId) {
      alert('Please select an invoice');
      return;
    }

    if (allocationType === 'cash_refund' && !paymentMethod) {
      alert('Please select a payment method');
      return;
    }

    setActionLoading(true);
    try {
      const payload: any = {
        allocationType,
        amount: amount.toFixed(2),
        notes: allocationNotes
      };

      if (allocationType === 'invoice_credit') {
        payload.invoiceId = parseInt(selectedInvoiceId);
      } else if (allocationType === 'cash_refund') {
        payload.paymentMethod = paymentMethod;
        payload.referenceNumber = referenceNumber;
      }

      const response = await fetch(`/api/credit-notes/${creditNoteId}/allocate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        alert('Credit allocated successfully!');
        setShowAllocateModal(false);
        // Reset form
        setAllocateAmount('');
        setSelectedInvoiceId('');
        setPaymentMethod('');
        setReferenceNumber('');
        setAllocationNotes('');
        fetchCreditNote();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to allocate credit');
      }
    } catch (error) {
      console.error('Error allocating credit:', error);
      alert('Error allocating credit');
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      draft: 'bg-gray-100 text-gray-800',
      confirmed: 'bg-green-100 text-green-800',
      allocated: 'bg-blue-100 text-blue-800',
      voided: 'bg-red-100 text-red-800',
    };

    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${styles[status as keyof typeof styles] || styles.draft}`}>
        {status}
      </span>
    );
  };

  const getAllocationTypeBadge = (type: string) => {
    const labels = {
      invoice_credit: 'Invoice Credit',
      cash_refund: 'Cash Refund',
      account_credit: 'Account Credit'
    };
    const styles = {
      invoice_credit: 'bg-blue-100 text-blue-800',
      cash_refund: 'bg-green-100 text-green-800',
      account_credit: 'bg-purple-100 text-purple-800'
    };

    return (
      <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${styles[type as keyof typeof styles]}`}>
        {labels[type as keyof typeof labels] || type}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading credit note...</p>
        </div>
      </div>
    );
  }

  if (!creditNote) {
    return <div>Credit note not found</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/credit-notes">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">{creditNote.creditNoteNumber}</h1>
            <p className="text-gray-600 dark:text-gray-400">Credit Note Details</p>
          </div>
        </div>
        <div className="flex gap-2">
          {creditNote.status === 'confirmed' && parseFloat(creditNote.balanceAmount) > 0 && (
            <Button
              onClick={() => setShowAllocateModal(true)}
              disabled={actionLoading}
            >
              <DollarSign className="h-4 w-4 mr-2" />
              Allocate Credit
            </Button>
          )}
          {creditNote.status !== 'voided' && parseFloat(creditNote.allocatedAmount) === 0 && (
            <Button
              onClick={handleVoid}
              disabled={actionLoading}
              variant="destructive"
            >
              <XCircle className="h-4 w-4 mr-2" />
              Void
            </Button>
          )}
        </div>
      </div>

      {/* Credit Note Info */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Credit Note Information</CardTitle>
            {getStatusBadge(creditNote.status)}
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Credit Note Number</p>
              <p className="font-semibold text-lg">{creditNote.creditNoteNumber}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Date</p>
              <p className="font-semibold">{new Date(creditNote.creditNoteDate).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Customer</p>
              <p className="font-semibold">{creditNote.customer.customerName}</p>
              <p className="text-sm text-gray-500">{creditNote.customer.customerCode}</p>
            </div>
            {creditNote.salesReturn && (
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Related Return</p>
                <Link href={`/dashboard/sales-returns/${creditNote.salesReturn.returnNumber}`} className="font-semibold text-blue-600 hover:underline">
                  {creditNote.salesReturn.returnNumber}
                </Link>
              </div>
            )}
            {creditNote.invoice && (
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Related Invoice</p>
                <Link href={`/dashboard/sales/invoices/${creditNote.invoice.invoiceNumber}`} className="font-semibold text-blue-600 hover:underline">
                  {creditNote.invoice.invoiceNumber}
                </Link>
              </div>
            )}
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Created By</p>
              <p className="font-semibold">{creditNote.createdBy.name}</p>
            </div>
            {creditNote.voidedBy && (
              <>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Voided By</p>
                  <p className="font-semibold">{creditNote.voidedBy.name}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Voided At</p>
                  <p className="font-semibold">{new Date(creditNote.voidedAt!).toLocaleString()}</p>
                </div>
              </>
            )}
          </div>

          {creditNote.reason && (
            <div className="mt-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">Reason</p>
              <p className="mt-1">{creditNote.reason}</p>
            </div>
          )}

          {creditNote.notes && (
            <div className="mt-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">Notes</p>
              <p className="mt-1">{creditNote.notes}</p>
            </div>
          )}

          {creditNote.voidReason && (
            <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
              <p className="text-sm text-red-600 dark:text-red-400 font-medium">Void Reason</p>
              <p className="mt-1 text-red-700 dark:text-red-300">{creditNote.voidReason}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Line Items */}
      <Card>
        <CardHeader>
          <CardTitle>Line Items</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 font-medium text-sm">Description</th>
                  <th className="text-right py-3 px-4 font-medium text-sm">Quantity</th>
                  <th className="text-right py-3 px-4 font-medium text-sm">Unit Price</th>
                  <th className="text-right py-3 px-4 font-medium text-sm">Tax Rate</th>
                  <th className="text-right py-3 px-4 font-medium text-sm">Tax Amount</th>
                  <th className="text-right py-3 px-4 font-medium text-sm">Total</th>
                </tr>
              </thead>
              <tbody>
                {creditNote.lines.map((line) => (
                  <tr key={line.id} className="border-b">
                    <td className="py-3 px-4">{line.description}</td>
                    <td className="text-right py-3 px-4">{parseFloat(line.quantity).toFixed(2)}</td>
                    <td className="text-right py-3 px-4">{baseCurrency.symbol}{parseFloat(line.unitPrice).toFixed(2)}</td>
                    <td className="text-right py-3 px-4">{parseFloat(line.taxRate).toFixed(2)}%</td>
                    <td className="text-right py-3 px-4">{baseCurrency.symbol}{parseFloat(line.taxAmount).toFixed(2)}</td>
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
                <span className="font-medium">{baseCurrency.symbol}{parseFloat(creditNote.subtotal).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax:</span>
                <span className="font-medium">{baseCurrency.symbol}{parseFloat(creditNote.taxAmount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold border-t pt-2">
                <span>Total Credit:</span>
                <span>{baseCurrency.symbol}{parseFloat(creditNote.totalAmount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-green-600 border-t pt-2">
                <span>Allocated:</span>
                <span className="font-bold">{baseCurrency.symbol}{parseFloat(creditNote.allocatedAmount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-orange-600 border-t pt-2">
                <span>Balance:</span>
                <span className="font-bold">{baseCurrency.symbol}{parseFloat(creditNote.balanceAmount).toFixed(2)}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Allocations */}
      {creditNote.allocations && creditNote.allocations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Allocation History</CardTitle>
            <CardDescription>Credit note allocation transactions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium text-sm">Date</th>
                    <th className="text-left py-3 px-4 font-medium text-sm">Type</th>
                    <th className="text-left py-3 px-4 font-medium text-sm">Reference</th>
                    <th className="text-right py-3 px-4 font-medium text-sm">Amount</th>
                    <th className="text-left py-3 px-4 font-medium text-sm">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {creditNote.allocations.map((allocation) => (
                    <tr key={allocation.id} className="border-b">
                      <td className="py-3 px-4 text-sm">
                        {new Date(allocation.allocationDate).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4">
                        {getAllocationTypeBadge(allocation.allocationType)}
                      </td>
                      <td className="py-3 px-4 text-sm">
                        {allocation.invoice ? (
                          <Link href={`/dashboard/sales/invoices/${allocation.invoice.invoiceNumber}`} className="text-blue-600 hover:underline">
                            {allocation.invoice.invoiceNumber}
                          </Link>
                        ) : allocation.paymentMethod ? (
                          <div>
                            <div>{allocation.paymentMethod}</div>
                            {allocation.referenceNumber && (
                              <div className="text-xs text-gray-500">Ref: {allocation.referenceNumber}</div>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td className="text-right py-3 px-4 font-medium">
                        {baseCurrency.symbol}{parseFloat(allocation.amount).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-sm">{allocation.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Allocate Modal */}
      {showAllocateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-full max-w-2xl mx-4">
            <CardHeader>
              <CardTitle>Allocate Credit</CardTitle>
              <CardDescription>
                Balance: {baseCurrency.symbol}{parseFloat(creditNote.balanceAmount).toFixed(2)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Allocation Type</Label>
                <select
                  value={allocationType}
                  onChange={(e) => setAllocationType(e.target.value as any)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
                >
                  <option value="invoice_credit">Apply to Invoice</option>
                  <option value="cash_refund">Cash Refund</option>
                  <option value="account_credit">Account Credit</option>
                </select>
              </div>

              {allocationType === 'invoice_credit' && (
                <div>
                  <Label>Select Invoice</Label>
                  <select
                    value={selectedInvoiceId}
                    onChange={(e) => setSelectedInvoiceId(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
                  >
                    <option value="">Select Invoice</option>
                    {customerInvoices.map(invoice => (
                      <option key={invoice.id} value={invoice.id}>
                        {invoice.invoiceNumber} - Balance: {baseCurrency.symbol}{parseFloat(invoice.balanceAmount).toFixed(2)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {allocationType === 'cash_refund' && (
                <>
                  <div>
                    <Label>Payment Method</Label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-1"
                    >
                      <option value="">Select Method</option>
                      <option value="cash">Cash</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="check">Check</option>
                      <option value="credit_card">Credit Card</option>
                    </select>
                  </div>
                  <div>
                    <Label>Reference Number</Label>
                    <Input
                      value={referenceNumber}
                      onChange={(e) => setReferenceNumber(e.target.value)}
                      placeholder="Transaction reference"
                    />
                  </div>
                </>
              )}

              <div>
                <Label>Amount</Label>
                <Input
                  type="number"
                  min="0"
                  max={parseFloat(creditNote.balanceAmount)}
                  step="0.01"
                  value={allocateAmount}
                  onChange={(e) => setAllocateAmount(e.target.value)}
                  placeholder="0.00"
                />
              </div>

              <div>
                <Label>Notes</Label>
                <textarea
                  value={allocationNotes}
                  onChange={(e) => setAllocationNotes(e.target.value)}
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  placeholder="Additional notes..."
                />
              </div>
            </CardContent>
            <div className="flex justify-end gap-2 p-6 pt-0">
              <Button variant="outline" onClick={() => setShowAllocateModal(false)}>
                Cancel
              </Button>
              <Button onClick={handleAllocate} disabled={actionLoading}>
                {actionLoading ? 'Allocating...' : 'Allocate'}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function CreditNoteViewPage() {
  return (
    <AccessControl requiredRoles={['admin', 'manager']}>
      <CreditNoteViewContent />
    </AccessControl>
  );
}
