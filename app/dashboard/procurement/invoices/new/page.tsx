'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { formatCurrency, parseCurrency } from '@/lib/currency';

interface Supplier {
  id: number;
  supplierCode: string;
  supplierName: string;
  paymentTerms: string;
}

interface InventoryItem {
  id: number;
  itemCode: string;
  itemName: string;
  unit: string;
  unitCost: number;
}

interface LineItem {
  inventoryId: string;
  itemName: string;
  quantity: string;
  unitPrice: string;
  discountPercent: string;
  lineTotal: number;
  notes: string;
}

export default function PurchaseInvoiceFormPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const invoiceId = searchParams?.get('id');
  const isEditMode = !!invoiceId;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);

  // Form states
  const [supplierId, setSupplierId] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState('draft');
  const [notes, setNotes] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [taxAmount, setTaxAmount] = useState('0');

  const [lineItems, setLineItems] = useState<LineItem[]>([
    { inventoryId: '', itemName: '', quantity: '1', unitPrice: '0', discountPercent: '0', lineTotal: 0, notes: '' },
  ]);

  useEffect(() => {
    fetchSuppliers();
    fetchInventoryItems();
    
    if (isEditMode) {
      fetchInvoiceDetails();
    }
  }, [isEditMode]);

  useEffect(() => {
    // Auto-calculate due date (30 days from invoice date)
    if (invoiceDate && !dueDate) {
      const date = new Date(invoiceDate);
      date.setDate(date.getDate() + 30);
      setDueDate(date.toISOString().split('T')[0]);
    }
  }, [invoiceDate]);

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

  const fetchInventoryItems = async () => {
    try {
      const response = await fetch('/api/inventory?limit=1000');
      const data = await response.json();
      if (response.ok) {
        setInventoryItems(data.items || []);
      }
    } catch (err) {
      console.error('Error fetching inventory:', err);
    }
  };

  const fetchInvoiceDetails = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/procurement/invoices/${invoiceId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch invoice');
      }

      setSupplierId(data.supplierId.toString());
      setInvoiceDate(new Date(data.invoiceDate).toISOString().split('T')[0]);
      setDueDate(new Date(data.dueDate).toISOString().split('T')[0]);
      setStatus(data.status);
      setNotes(data.notes || '');
      setDiscountAmount(data.discountAmount.toString());
      setTaxAmount(data.taxAmount.toString());

      const loadedLineItems = data.lineItems.map((item: any) => ({
        inventoryId: item.inventoryId.toString(),
        itemName: item.inventory.itemName,
        quantity: item.quantity.toString(),
        unitPrice: item.unitPrice.toString(),
        discountPercent: item.discountPercent.toString(),
        lineTotal: Number(item.lineTotal),
        notes: item.notes || '',
      }));

      setLineItems(loadedLineItems);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleInventoryChange = (index: number, inventoryId: string) => {
    const item = inventoryItems.find((inv) => inv.id.toString() === inventoryId);
    if (item) {
      const newLineItems = [...lineItems];
      newLineItems[index].inventoryId = inventoryId;
      newLineItems[index].itemName = item.itemName;
      newLineItems[index].unitPrice = item.unitCost.toString();
      calculateLineTotal(index, newLineItems);
    }
  };

  const calculateLineTotal = (index: number, items = lineItems) => {
    const item = items[index];
    const quantity = parseFloat(item.quantity) || 0;
    const unitPrice = parseFloat(item.unitPrice) || 0;
    const discount = parseFloat(item.discountPercent) || 0;
    
    const lineTotal = quantity * unitPrice * (1 - discount / 100);
    items[index].lineTotal = lineTotal;
    setLineItems([...items]);
  };

  const addLineItem = () => {
    setLineItems([
      ...lineItems,
      { inventoryId: '', itemName: '', quantity: '1', unitPrice: '0', discountPercent: '0', lineTotal: 0, notes: '' },
    ]);
  };

  const removeLineItem = (index: number) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter((_, i) => i !== index));
    }
  };

  const calculateTotals = () => {
    const subtotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const discount = parseFloat(discountAmount) || 0;
    const tax = parseFloat(taxAmount) || 0;
    const total = subtotal - discount + tax;

    return { subtotal, discount, tax, total };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validation
    if (!supplierId) {
      setError('Please select a supplier');
      return;
    }

    if (lineItems.length === 0 || !lineItems[0].inventoryId) {
      setError('Please add at least one line item');
      return;
    }

    for (let i = 0; i < lineItems.length; i++) {
      const item = lineItems[i];
      if (!item.inventoryId) {
        setError(`Line item ${i + 1}: Please select an inventory item`);
        return;
      }
      if (parseFloat(item.quantity) <= 0) {
        setError(`Line item ${i + 1}: Quantity must be greater than 0`);
        return;
      }
      if (parseFloat(item.unitPrice) < 0) {
        setError(`Line item ${i + 1}: Unit price cannot be negative`);
        return;
      }
    }

    const { subtotal, discount, tax, total } = calculateTotals();

    const payload = {
      supplierId,
      invoiceDate,
      dueDate,
      status,
      subtotal,
      discountAmount: discount,
      taxAmount: tax,
      totalAmount: total,
      notes,
      lineItems: lineItems.map((item) => ({
        inventoryId: item.inventoryId,
        quantity: parseFloat(item.quantity),
        unitPrice: parseFloat(item.unitPrice),
        discountPercent: parseFloat(item.discountPercent) || 0,
        lineTotal: item.lineTotal,
        notes: item.notes,
      })),
    };

    try {
      setLoading(true);

      const url = isEditMode
        ? `/api/procurement/invoices/${invoiceId}`
        : '/api/procurement/invoices';
      
      const method = isEditMode ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to save invoice');
      }

      router.push(`/dashboard/procurement/invoices/${data.invoice.id}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const totals = calculateTotals();

  if (loading && isEditMode) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
          <p className="mt-2 text-gray-600">Loading invoice...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          {isEditMode ? 'Edit Purchase Invoice' : 'New Purchase Invoice'}
        </h1>
        <p className="text-gray-600">
          {isEditMode ? 'Modify invoice details and line items' : 'Create a new purchase invoice'}
        </p>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Header Information */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Invoice Information</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Supplier <span className="text-red-500">*</span>
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select Supplier</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.supplierCode} - {supplier.supplierName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Status <span className="text-red-500">*</span>
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="draft">Draft</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Invoice Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Due Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Additional notes or comments..."
            />
          </div>
        </div>

        {/* Line Items */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Line Items</h2>
            <button
              type="button"
              onClick={addLineItem}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              + Add Item
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Quantity</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Unit Price</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Discount %</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Line Total</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Notes</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {lineItems.map((item, index) => (
                  <tr key={index}>
                    <td className="px-4 py-4">
                      <select
                        value={item.inventoryId}
                        onChange={(e) => handleInventoryChange(index, e.target.value)}
                        required
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">Select Item</option>
                        {inventoryItems.map((inv) => (
                          <option key={inv.id} value={inv.id}>
                            {inv.itemCode} - {inv.itemName}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-4">
                      <input
                        type="number"
                        step="0.01"
                        value={item.quantity}
                        onChange={(e) => {
                          const newItems = [...lineItems];
                          newItems[index].quantity = e.target.value;
                          calculateLineTotal(index, newItems);
                        }}
                        required
                        min="0.01"
                        className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </td>
                    <td className="px-4 py-4">
                      <input
                        type="number"
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) => {
                          const newItems = [...lineItems];
                          newItems[index].unitPrice = e.target.value;
                          calculateLineTotal(index, newItems);
                        }}
                        required
                        min="0"
                        className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </td>
                    <td className="px-4 py-4">
                      <input
                        type="number"
                        step="0.01"
                        value={item.discountPercent}
                        onChange={(e) => {
                          const newItems = [...lineItems];
                          newItems[index].discountPercent = e.target.value;
                          calculateLineTotal(index, newItems);
                        }}
                        min="0"
                        max="100"
                        className="w-20 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </td>
                    <td className="px-4 py-4 text-right font-medium text-gray-900">
                      {formatCurrency(item.lineTotal)}
                    </td>
                    <td className="px-4 py-4">
                      <input
                        type="text"
                        value={item.notes}
                        onChange={(e) => {
                          const newItems = [...lineItems];
                          newItems[index].notes = e.target.value;
                          setLineItems(newItems);
                        }}
                        className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="Optional"
                      />
                    </td>
                    <td className="px-4 py-4">
                      {lineItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLineItem(index)}
                          className="text-red-600 hover:text-red-800"
                        >
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Totals */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Totals</h2>
          
          <div className="max-w-md ml-auto space-y-4">
            <div className="flex justify-between">
              <span className="text-gray-700">Subtotal:</span>
              <span className="font-medium text-gray-900">{formatCurrency(totals.subtotal)}</span>
            </div>

            <div className="flex justify-between items-center">
              <label className="text-gray-700">Discount:</label>
              <input
                type="number"
                step="0.01"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                min="0"
                className="w-40 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
              />
            </div>

            <div className="flex justify-between items-center">
              <label className="text-gray-700">Tax:</label>
              <input
                type="number"
                step="0.01"
                value={taxAmount}
                onChange={(e) => setTaxAmount(e.target.value)}
                min="0"
                className="w-40 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-right"
              />
            </div>

            <div className="border-t pt-4 flex justify-between text-lg font-semibold">
              <span className="text-gray-900">Total Amount:</span>
              <span className="text-gray-900">{formatCurrency(totals.total)}</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-4">
          <Link
            href="/dashboard/procurement/invoices"
            className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {loading ? 'Saving...' : isEditMode ? 'Update Invoice' : 'Create Invoice'}
          </button>
        </div>
      </form>
    </div>
  );
}
