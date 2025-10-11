'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { formatCurrency, parseCurrency } from '@/lib/currency';

interface Supplier {
  id: number;
  supplierCode: string;
  supplierName: string;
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
  paymentStatus: string;
}

export default function RecordSupplierPaymentPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);

  // Form states
  const [supplierId, setSupplierId] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  // Selected invoice details
  const selectedInvoice = invoices.find((inv) => inv.id.toString() === invoiceId);

  useEffect(() => {
    fetchSuppliers();
  }, []);

  useEffect(() => {
    if (supplierId) {
      fetchSupplierInvoices();
    } else {
      setInvoices([]);
      setInvoiceId('');
    }
  }, [supplierId]);

  useEffect(() => {
    // Auto-fill amount with invoice balance when invoice is selected
    if (selectedInvoice) {
      setAmount(selectedInvoice.balanceAmount.toString());
    }
  }, [invoiceId]);

  const fetchSuppliers = async () => {
    try {
      const response = await fetch('/api/procurement/suppliers?isActive=true&limit=1000');
      const data = await response.json();
      if (response.ok) {
        setSuppliers(data.suppliers || []);
      }
    } catch (err) {
      console.error('Error fetching suppliers:', err);
    }
  };

  const fetchSupplierInvoices = async () => {
    try {
      setLoadingInvoices(true);
      // Fetch unpaid or partially paid invoices for the selected supplier
      const response = await fetch(
        `/api/procurement/invoices?supplierId=${supplierId}&paymentStatus=pending&limit=100`
      );
      const data = await response.json();

      if (response.ok) {
        const unpaidInvoices = data.invoices.filter(
          (inv: Invoice) => inv.paymentStatus !== 'paid'
        );
        setInvoices(unpaidInvoices || []);
      }
    } catch (err) {
      console.error('Error fetching invoices:', err);
    } finally {
      setLoadingInvoices(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validation
    if (!supplierId) {
      setError('Please select a supplier');
      return;
    }

    if (!paymentDate) {
      setError('Please enter payment date');
      return;
    }

    const paymentAmount = parseFloat(amount);
    if (!amount || paymentAmount <= 0) {
      setError('Payment amount must be greater than 0');
      return;
    }

    if (!paymentMethod) {
      setError('Please select payment method');
      return;
    }

    // If paying against an invoice, validate amount doesn't exceed balance
    if (invoiceId && selectedInvoice) {
      if (paymentAmount > selectedInvoice.balanceAmount) {
        setError(
          `Payment amount (${formatCurrency(paymentAmount)}) cannot exceed invoice balance (${formatCurrency(selectedInvoice.balanceAmount)})`
        );
        return;
      }
    }

    const payload = {
      supplierId,
      invoiceId: invoiceId || null,
      paymentDate,
      amount: paymentAmount,
      paymentMethod,
      referenceNumber: referenceNumber || null,
      notes: notes || null,
    };

    try {
      setLoading(true);

      const response = await fetch('/api/procurement/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to record payment');
      }

      router.push(`/dashboard/procurement/payments/${data.payment.id}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Record Supplier Payment</h1>
        <p className="text-gray-600">Record a payment made to a supplier</p>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Supplier Selection */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Supplier Information</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Supplier <span className="text-red-500">*</span>
              </label>
              <select
                value={supplierId}
                onChange={(e) => {
                  setSupplierId(e.target.value);
                  setInvoiceId('');
                  setAmount('');
                }}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select Supplier</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.supplierCode} - {supplier.supplierName}
                    {supplier.paymentTerms && ` (${supplier.paymentTerms})`}
                  </option>
                ))}
              </select>
            </div>

            {supplierId && (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Invoice (Optional)
                </label>
                {loadingInvoices ? (
                  <p className="text-sm text-gray-500">Loading invoices...</p>
                ) : (
                  <select
                    value={invoiceId}
                    onChange={(e) => setInvoiceId(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Advance Payment (No Invoice)</option>
                    {invoices.map((invoice) => (
                      <option key={invoice.id} value={invoice.id}>
                        {invoice.invoiceNumber} - Due: {new Date(invoice.dueDate).toLocaleDateString()} - Balance: {formatCurrency(invoice.balanceAmount)}
                      </option>
                    ))}
                  </select>
                )}
                {invoices.length === 0 && !loadingInvoices && supplierId && (
                  <p className="mt-2 text-sm text-gray-500">
                    No unpaid invoices found for this supplier
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Invoice Details (if selected) */}
          {selectedInvoice && (
            <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <h3 className="text-sm font-semibold text-blue-900 mb-2">Invoice Details</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-blue-600">Invoice Date</p>
                  <p className="font-medium text-blue-900">
                    {new Date(selectedInvoice.invoiceDate).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <p className="text-blue-600">Total Amount</p>
                  <p className="font-medium text-blue-900">
                    {formatCurrency(selectedInvoice.totalAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-blue-600">Paid Amount</p>
                  <p className="font-medium text-blue-900">
                    {formatCurrency(selectedInvoice.paidAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-blue-600">Balance Due</p>
                  <p className="font-medium text-blue-900">
                    {formatCurrency(selectedInvoice.balanceAmount)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Payment Details */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Payment Details</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Payment Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Payment Amount <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                min="0.01"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="0.00"
              />
              {selectedInvoice && parseFloat(amount) > 0 && (
                <p className="mt-1 text-sm text-gray-500">
                  Remaining after payment: {formatCurrency(selectedInvoice.balanceAmount - parseFloat(amount))}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Payment Method <span className="text-red-500">*</span>
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="cash">Cash</option>
                <option value="check">Check</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="credit_card">Credit Card</option>
                <option value="online_payment">Online Payment</option>
                <option value="mobile_payment">Mobile Payment</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Reference Number
              </label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Check #, Transaction ID, etc."
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Notes
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Additional notes about this payment..."
              />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-4">
          <Link
            href="/dashboard/procurement/payments"
            className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {loading ? 'Recording...' : 'Record Payment'}
          </button>
        </div>
      </form>
    </div>
  );
}
