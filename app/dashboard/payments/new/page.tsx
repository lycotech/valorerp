/**
 * Record Customer Payment Page
 * Form to record payments from customers
 */

'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { formatCurrency, parseCurrency } from '@/lib/currency';

interface Customer {
  id: number;
  customerCode: string;
  customerName: string;
  paymentTerms: string | null;
}

interface Invoice {
  id: number;
  invoiceNumber: string;
  invoiceDate: string;
  totalAmount: string;
  paidAmount: number;
  remainingAmount: number;
}

export default function NewPaymentPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);

  const [formData, setFormData] = useState({
    customerId: '',
    invoiceId: '',
    paymentDate: new Date().toISOString().split('T')[0],
    paymentMethod: 'cash',
    amount: '',
    reference: '',
    notes: '',
  });

  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  useEffect(() => {
    fetchCustomers();
  }, []);

  useEffect(() => {
    if (formData.customerId) {
      fetchCustomerInvoices(parseInt(formData.customerId));
    } else {
      setInvoices([]);
      setSelectedInvoice(null);
    }
  }, [formData.customerId]);

  useEffect(() => {
    if (formData.invoiceId) {
      const invoice = invoices.find((inv) => inv.id === parseInt(formData.invoiceId));
      setSelectedInvoice(invoice || null);
      if (invoice && invoice.remainingAmount > 0) {
        setFormData((prev) => ({
          ...prev,
          amount: invoice.remainingAmount.toString(),
        }));
      }
    } else {
      setSelectedInvoice(null);
    }
  }, [formData.invoiceId, invoices]);

  const fetchCustomers = async () => {
    try {
      const response = await fetch('/api/customers');
      if (!response.ok) throw new Error('Failed to fetch customers');
      const data = await response.json();
      setCustomers(data.customers || []);
    } catch (err: any) {
      console.error('Error fetching customers:', err);
    }
  };

  const fetchCustomerInvoices = async (customerId: number) => {
    try {
      setLoadingInvoices(true);
      const response = await fetch(`/api/sales/invoices?customerId=${customerId}&status=confirmed`);
      if (!response.ok) throw new Error('Failed to fetch invoices');
      
      const data = await response.json();
      
      // Calculate paid and remaining amounts for each invoice
      const invoicesWithBalances = await Promise.all(
        data.invoices.map(async (invoice: any) => {
          const paymentsResponse = await fetch(`/api/payments?invoiceId=${invoice.id}`);
          const paymentsData = await paymentsResponse.json();
          
          const paidAmount = paymentsData.payments.reduce(
            (sum: number, payment: any) => sum + parseFloat(payment.amount),
            0
          );
          
          const remainingAmount = parseFloat(invoice.totalAmount) - paidAmount;
          
          return {
            id: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            invoiceDate: invoice.invoiceDate,
            totalAmount: invoice.totalAmount,
            paidAmount,
            remainingAmount,
          };
        })
      );
      
      // Filter out fully paid invoices
      setInvoices(invoicesWithBalances.filter((inv) => inv.remainingAmount > 0));
    } catch (err: any) {
      console.error('Error fetching invoices:', err);
      setError('Failed to load customer invoices');
    } finally {
      setLoadingInvoices(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    // Validation
    if (!formData.customerId) {
      setError('Please select a customer');
      return;
    }

    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      setError('Please enter a valid payment amount');
      return;
    }

    if (selectedInvoice && parseFloat(formData.amount) > selectedInvoice.remainingAmount) {
      setError(`Payment amount cannot exceed remaining balance of ${formatCurrency(selectedInvoice.remainingAmount)}`);
      return;
    }

    try {
      setLoading(true);

      const payload = {
        customerId: parseInt(formData.customerId),
        invoiceId: formData.invoiceId ? parseInt(formData.invoiceId) : null,
        paymentDate: formData.paymentDate,
        paymentMethod: formData.paymentMethod,
        amount: parseFloat(formData.amount),
        reference: formData.reference || null,
        notes: formData.notes || null,
      };

      const response = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to record payment');
      }

      const payment = await response.json();
      setSuccess(`Payment ${payment.paymentNumber} recorded successfully!`);
      
      // Redirect after 2 seconds
      setTimeout(() => {
        router.push(`/dashboard/payments/${payment.id}`);
      }, 2000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const selectedCustomer = customers.find((c) => c.id === parseInt(formData.customerId));

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Record Customer Payment</h1>
        <p className="text-gray-600 mt-1">Record a payment received from a customer</p>
      </div>

      {/* Success Message */}
      {success && (
        <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">
          {success}
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 space-y-6">
        {/* Customer Selection */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Customer <span className="text-red-500">*</span>
          </label>
          <select
            value={formData.customerId}
            onChange={(e) => handleChange('customerId', e.target.value)}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="">Select Customer</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.customerCode} - {customer.customerName}
              </option>
            ))}
          </select>
          {selectedCustomer && selectedCustomer.paymentTerms && (
            <p className="mt-1 text-sm text-gray-500">
              Payment Terms: {selectedCustomer.paymentTerms}
            </p>
          )}
        </div>

        {/* Invoice Selection */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Invoice (Optional)
          </label>
          <select
            value={formData.invoiceId}
            onChange={(e) => handleChange('invoiceId', e.target.value)}
            disabled={!formData.customerId || loadingInvoices}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
          >
            <option value="">Advance Payment (No Invoice)</option>
            {invoices.map((invoice) => (
              <option key={invoice.id} value={invoice.id}>
                {invoice.invoiceNumber} - Due: {formatCurrency(invoice.remainingAmount)}
              </option>
            ))}
          </select>
          {loadingInvoices && (
            <p className="mt-1 text-sm text-gray-500">Loading invoices...</p>
          )}
          {selectedInvoice && (
            <div className="mt-2 p-3 bg-blue-50 rounded-lg text-sm">
              <div className="flex justify-between">
                <span>Invoice Total:</span>
                <span className="font-medium">{formatCurrency(selectedInvoice.totalAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span>Paid:</span>
                <span className="font-medium">{formatCurrency(selectedInvoice.paidAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-blue-200 mt-2 pt-2">
                <span className="font-medium">Remaining Balance:</span>
                <span className="font-bold text-blue-700">
                  {formatCurrency(selectedInvoice.remainingAmount)}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Payment Date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Payment Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={formData.paymentDate}
              onChange={(e) => handleChange('paymentDate', e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Payment Method */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Payment Method <span className="text-red-500">*</span>
            </label>
            <select
              value={formData.paymentMethod}
              onChange={(e) => handleChange('paymentMethod', e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="cash">Cash</option>
              <option value="check">Check</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="credit_card">Credit Card</option>
              <option value="online_payment">Online Payment</option>
              <option value="mobile_payment">Mobile Payment</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Amount */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Amount <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              step="0.01"
              value={formData.amount}
              onChange={(e) => handleChange('amount', e.target.value)}
              required
              min="0.01"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="0.00"
            />
          </div>

          {/* Reference */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Reference (Check #, Transaction ID)
            </label>
            <input
              type="text"
              value={formData.reference}
              onChange={(e) => handleChange('reference', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Optional"
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Notes
          </label>
          <textarea
            value={formData.notes}
            onChange={(e) => handleChange('notes', e.target.value)}
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="Optional notes about this payment"
          />
        </div>

        {/* Actions */}
        <div className="flex gap-4 pt-4 border-t">
          <button
            type="button"
            onClick={() => router.back()}
            disabled={loading}
            className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Recording...' : 'Record Payment'}
          </button>
        </div>
      </form>
    </div>
  );
}
