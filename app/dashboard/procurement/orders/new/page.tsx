'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { formatCurrency } from '@/lib/currency';

interface LineItem {
  id?: number;
  inventoryId: number;
  inventory?: {
    barcode: string;
    itemName: string;
    baseUnit: string;
    unitCost: number;
  };
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  lineTotal: number;
  notes: string;
}

interface Supplier {
  id: number;
  supplierCode: string;
  supplierName: string;
}

interface InventoryItem {
  id: number;
  barcode: string;
  itemName: string;
  category: string;
  baseUnit: string;
  unitCost: number;
}

export default function PurchaseOrderFormPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get('id');
  const isEdit = !!orderId;

  const [loading, setLoading] = useState(false);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);

  // Form fields
  const [supplierId, setSupplierId] = useState('');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [requiredDate, setRequiredDate] = useState('');
  const [status, setStatus] = useState('draft');
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState('');
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { inventoryId: 0, quantity: 1, unitPrice: 0, discountPercent: 0, lineTotal: 0, notes: '' }
  ]);

  useEffect(() => {
    fetchSuppliers();
    fetchInventoryItems();
    if (isEdit) {
      fetchOrderData();
    }
  }, [isEdit, orderId]);

  const fetchSuppliers = async () => {
    try {
      const response = await fetch('/api/procurement/suppliers');
      if (response.ok) {
        const data = await response.json();
        setSuppliers(data.suppliers || []);
      }
    } catch (error) {
      console.error('Error fetching suppliers:', error);
    }
  };

  const fetchInventoryItems = async () => {
    try {
      const response = await fetch('/api/inventory?limit=1000');
      if (response.ok) {
        const data = await response.json();
        setInventoryItems(data.inventory || []);
      }
    } catch (error) {
      console.error('Error fetching inventory:', error);
    }
  };

  const fetchOrderData = async () => {
    try {
      const response = await fetch(`/api/procurement/orders/${orderId}`);
      if (response.ok) {
        const order = await response.json();
        setSupplierId(order.supplierId.toString());
        setOrderDate(new Date(order.orderDate).toISOString().split('T')[0]);
        setRequiredDate(order.requiredDate ? new Date(order.requiredDate).toISOString().split('T')[0] : '');
        setStatus(order.status);
        setNotes(order.notes || '');
        setTerms(order.terms || '');
        setLineItems(
          order.lineItems.map((line: any) => ({
            id: line.id,
            inventoryId: line.inventoryId,
            inventory: line.inventory,
            quantity: parseFloat(line.quantity),
            unitPrice: parseFloat(line.unitPrice),
            discountPercent: parseFloat(line.discountPercent),
            lineTotal: parseFloat(line.lineTotal),
            notes: line.notes || ''
          }))
        );
      }
    } catch (error) {
      console.error('Error fetching order:', error);
      alert('Failed to load purchase order');
      router.push('/dashboard/procurement/orders');
    }
  };

  const handleAddLine = () => {
    setLineItems([
      ...lineItems,
      { inventoryId: 0, quantity: 1, unitPrice: 0, discountPercent: 0, lineTotal: 0, notes: '' }
    ]);
  };

  const handleRemoveLine = (index: number) => {
    if (lineItems.length === 1) {
      alert('At least one line item is required');
      return;
    }
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const handleLineChange = (index: number, field: keyof LineItem, value: any) => {
    const newLines = [...lineItems];
    newLines[index] = { ...newLines[index], [field]: value };

    // Auto-fill unit price when item is selected
    if (field === 'inventoryId') {
      const item = inventoryItems.find(inv => inv.id === parseInt(value));
      if (item) {
        newLines[index].unitPrice = parseFloat(item.unitCost.toString());
      }
    }

    // Recalculate line total
    const line = newLines[index];
    const quantity = parseFloat(line.quantity.toString()) || 0;
    const unitPrice = parseFloat(line.unitPrice.toString()) || 0;
    const discountPercent = parseFloat(line.discountPercent.toString()) || 0;
    newLines[index].lineTotal = quantity * unitPrice * (1 - discountPercent / 100);

    setLineItems(newLines);
  };

  const calculateTotals = () => {
    const subtotal = lineItems.reduce((sum, line) => sum + line.lineTotal, 0);
    return {
      subtotal,
      taxAmount: 0, // No tax on PO
      totalAmount: subtotal
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!supplierId) {
      alert('Please select a supplier');
      return;
    }

    if (lineItems.length === 0 || lineItems.some(line => !line.inventoryId || line.quantity <= 0)) {
      alert('Please add at least one valid line item');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        supplierId: parseInt(supplierId),
        orderDate,
        requiredDate: requiredDate || null,
        status,
        notes: notes || null,
        terms: terms || null,
        lineItems: lineItems.map(line => ({
          inventoryId: line.inventoryId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          discountPercent: line.discountPercent,
          notes: line.notes || null
        }))
      };

      const url = isEdit ? `/api/procurement/orders/${orderId}` : '/api/procurement/orders';
      const method = isEdit ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        const data = await response.json();
        alert(`Purchase order ${isEdit ? 'updated' : 'created'} successfully!`);
        router.push(`/dashboard/procurement/orders/${data.id}`);
      } else {
        const errorData = await response.json();
        alert(errorData.error || `Failed to ${isEdit ? 'update' : 'create'} purchase order`);
      }
    } catch (error) {
      console.error('Error saving order:', error);
      alert(`Failed to ${isEdit ? 'update' : 'create'} purchase order`);
    } finally {
      setLoading(false);
    }
  };

  const totals = calculateTotals();

  return (
    <div className="p-8">
      <div className="mb-6">
        <Link
          href="/dashboard/procurement/orders"
          className="text-blue-600 hover:text-blue-800 mb-4 inline-block"
        >
          ← Back to Purchase Orders
        </Link>
        <h1 className="text-3xl font-bold">
          {isEdit ? 'Edit Purchase Order' : 'Create Purchase Order'}
        </h1>
        <p className="text-gray-600 mt-1">
          {isEdit ? 'Update purchase order details' : 'Create a new purchase order to order from suppliers'}
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-xl font-bold mb-4">Order Details</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Supplier <span className="text-red-500">*</span>
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                required
                disabled={isEdit}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
              >
                <option value="">Select Supplier</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.supplierName} ({supplier.supplierCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Order Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Required Date
              </label>
              <input
                type="date"
                value={requiredDate}
                onChange={(e) => setRequiredDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="confirmed">Confirmed</option>
              </select>
            </div>
          </div>

          <div className="mt-6">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Terms & Conditions
            </label>
            <textarea
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Payment terms, delivery terms, etc."
            />
          </div>

          <div className="mt-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Additional notes or special instructions"
            />
          </div>
        </div>

        {/* Line Items */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold">Line Items</h2>
            <button
              type="button"
              onClick={handleAddLine}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
            >
              + Add Item
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Item</th>
                  <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Quantity</th>
                  <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Unit Price</th>
                  <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Discount %</th>
                  <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Line Total</th>
                  <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Notes</th>
                  <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Action</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map((line, index) => (
                  <tr key={index} className="border-b">
                    <td className="py-2 px-2">
                      <select
                        value={line.inventoryId}
                        onChange={(e) => handleLineChange(index, 'inventoryId', parseInt(e.target.value))}
                        required
                        className="w-full px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                      >
                        <option value={0}>Select Item</option>
                        {inventoryItems.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.itemName} ({item.barcode})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        value={line.quantity}
                        onChange={(e) => handleLineChange(index, 'quantity', parseFloat(e.target.value) || 0)}
                        step="0.01"
                        min="0"
                        required
                        className="w-20 px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        value={line.unitPrice}
                        onChange={(e) => handleLineChange(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                        step="0.01"
                        min="0"
                        required
                        className="w-24 px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        value={line.discountPercent}
                        onChange={(e) => handleLineChange(index, 'discountPercent', parseFloat(e.target.value) || 0)}
                        step="0.01"
                        min="0"
                        max="100"
                        className="w-16 px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                      />
                    </td>
                    <td className="py-2 px-2 font-medium text-sm">
                      {formatCurrency(line.lineTotal)}
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="text"
                        value={line.notes}
                        onChange={(e) => handleLineChange(index, 'notes', e.target.value)}
                        placeholder="Notes"
                        className="w-32 px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <button
                        type="button"
                        onClick={() => handleRemoveLine(index)}
                        className="text-red-600 hover:text-red-800 text-sm"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Totals */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <div className="max-w-md ml-auto">
            <div className="flex justify-between py-2">
              <span className="text-gray-700">Subtotal:</span>
              <span className="font-medium">{formatCurrency(totals.subtotal)}</span>
            </div>
            <div className="flex justify-between py-2 border-t">
              <span className="text-lg font-bold">Total Amount:</span>
              <span className="text-lg font-bold">{formatCurrency(totals.totalAmount)}</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-4">
          <Link
            href="/dashboard/procurement/orders"
            className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400"
          >
            {loading ? 'Saving...' : isEdit ? 'Update Order' : 'Create Order'}
          </button>
        </div>
      </form>
    </div>
  );
}
