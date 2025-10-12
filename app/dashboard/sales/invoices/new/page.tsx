/**
 * Sales Invoice Form Page (New/Edit)
 * Form for creating and editing sales invoices with line items
 */
'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Save, Plus, Trash2, Calculator } from 'lucide-react';
import Link from 'next/link';

interface LineItem {
  id?: number;
  inventoryId: number;
  itemName: string;
  description: string;
  quantity: string;
  unitPrice: string;
  taxRate: string;
  taxAmount: string;
  lineTotal: string;
}

interface InvoiceForm {
  customerId: string;
  invoiceDate: string;
  dueDate: string;
  status: string;
  notes: string;
  terms: string;
  lineItems: LineItem[];
}

interface Customer {
  id: number;
  customerCode: string;
  customerName: string;
  paymentTerms: string | null;
}

interface InventoryItem {
  id: number;
  itemName: string;
  barcode: string;
  stockQty: string;
  unit: string;
}

interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

export default function InvoiceFormPage() {
  const router = useRouter();
  const params = useParams();
  const invoiceId = params?.id as string;
  const isEditing = !!invoiceId && invoiceId !== 'new';

  const [formData, setFormData] = useState<InvoiceForm>({
    customerId: '',
    invoiceDate: new Date().toISOString().split('T')[0],
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days from now
    status: 'draft',
    notes: '',
    terms: '',
    lineItems: [],
  });

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [baseCurrency, setBaseCurrency] = useState<BaseCurrency>({ code: 'USD', symbol: '$', name: 'US Dollar' });

  // Calculation states
  const [subtotal, setSubtotal] = useState(0);
  const [totalTax, setTotalTax] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    fetchBaseCurrency();
    fetchCustomers();
    fetchInventory();
    if (isEditing) {
      fetchInvoice();
    }
  }, []);

  useEffect(() => {
    if (formData.customerId) {
      const customer = customers.find(c => c.id === parseInt(formData.customerId));
      setSelectedCustomer(customer || null);
      if (customer?.paymentTerms) {
        setFormData(prev => ({ ...prev, terms: customer.paymentTerms || '' }));
      }
    }
  }, [formData.customerId, customers]);

  useEffect(() => {
    calculateTotals();
  }, [formData.lineItems]);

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

  const fetchCustomers = async () => {
    try {
      const response = await fetch('/api/customers');
      if (response.ok) {
        const data = await response.json();
        setCustomers((data.customers || []).filter((c: Customer) => c.customerName)); // Filter out invalid customers
      }
    } catch (error) {
      console.error('Error fetching customers:', error);
    }
  };

  const fetchInventory = async () => {
    try {
      const response = await fetch('/api/inventory/list');
      if (response.ok) {
        const data = await response.json();
        setInventory(data.rows || []);
      }
    } catch (error) {
      console.error('Error fetching inventory:', error);
    }
  };

  const fetchInvoice = async () => {
    try {
      const response = await fetch(`/api/sales/invoices/${invoiceId}`);
      if (response.ok) {
        const data = await response.json();
        setFormData({
          customerId: data.customerId.toString(),
          invoiceDate: data.invoiceDate.split('T')[0],
          dueDate: data.dueDate.split('T')[0],
          status: data.status,
          notes: data.notes || '',
          terms: data.terms || '',
          lineItems: data.lineItems.map((item: any) => ({
            id: item.id,
            inventoryId: item.inventoryId,
            itemName: item.description,
            description: item.description,
            quantity: item.quantity.toString(),
            unitPrice: item.unitPrice.toString(),
            taxRate: ((parseFloat(item.taxAmount.toString()) / parseFloat(item.lineTotal.toString())) * 100).toFixed(2),
            taxAmount: item.taxAmount.toString(),
            lineTotal: item.lineTotal.toString(),
          })),
        });
      }
    } catch (error) {
      console.error('Error fetching invoice:', error);
    }
  };

  const calculateTotals = () => {
    let sub = 0;
    let tax = 0;

    formData.lineItems.forEach(item => {
      const lineTotal = parseFloat(item.lineTotal) || 0;
      const taxAmt = parseFloat(item.taxAmount) || 0;
      sub += lineTotal;
      tax += taxAmt;
    });

    setSubtotal(sub);
    setTotalTax(tax);
    setTotal(sub + tax);
  };

  const addLineItem = () => {
    setFormData(prev => ({
      ...prev,
      lineItems: [
        ...prev.lineItems,
        {
          inventoryId: 0,
          itemName: '',
          description: '',
          quantity: '1',
          unitPrice: '0',
          taxRate: '10',
          taxAmount: '0',
          lineTotal: '0',
        },
      ],
    }));
  };

  const removeLineItem = (index: number) => {
    setFormData(prev => ({
      ...prev,
      lineItems: prev.lineItems.filter((_, i) => i !== index),
    }));
  };

  const updateLineItem = (index: number, field: keyof LineItem, value: string) => {
    const newLineItems = [...formData.lineItems];
    newLineItems[index] = { ...newLineItems[index], [field]: value };

    // Auto-calculate when quantity, unitPrice, or taxRate changes
    if (field === 'quantity' || field === 'unitPrice' || field === 'taxRate') {
      const quantity = parseFloat(newLineItems[index].quantity) || 0;
      const unitPrice = parseFloat(newLineItems[index].unitPrice) || 0;
      const taxRate = parseFloat(newLineItems[index].taxRate) || 0;

      const lineTotal = quantity * unitPrice;
      const taxAmount = (lineTotal * taxRate) / 100;

      newLineItems[index].lineTotal = lineTotal.toFixed(2);
      newLineItems[index].taxAmount = taxAmount.toFixed(2);
    }

    // Update item name when inventory is selected
    if (field === 'inventoryId') {
      const item = inventory.find(i => i.id === parseInt(value));
      if (item) {
        newLineItems[index].itemName = item.itemName;
        newLineItems[index].description = item.itemName;
        // You could also set a default price here if you have it in your inventory
      }
    }

    setFormData(prev => ({ ...prev, lineItems: newLineItems }));
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.customerId) {
      newErrors.customerId = 'Please select a customer';
    }
    if (!formData.invoiceDate) {
      newErrors.invoiceDate = 'Invoice date is required';
    }
    if (!formData.dueDate) {
      newErrors.dueDate = 'Due date is required';
    }
    if (formData.lineItems.length === 0) {
      newErrors.lineItems = 'At least one line item is required';
    }

    // Validate line items
    formData.lineItems.forEach((item, index) => {
      if (!item.inventoryId || item.inventoryId === 0) {
        newErrors[`lineItem_${index}_inventory`] = 'Select an item';
      }
      if (!item.quantity || parseFloat(item.quantity) <= 0) {
        newErrors[`lineItem_${index}_quantity`] = 'Invalid quantity';
      }
      if (!item.unitPrice || parseFloat(item.unitPrice) <= 0) {
        newErrors[`lineItem_${index}_unitPrice`] = 'Invalid price';
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (saveStatus: 'draft' | 'confirmed') => {
    if (!validate()) {
      alert('Please fix the errors in the form');
      return;
    }

    setLoading(true);

    try {
      const invoiceData = {
        customerId: parseInt(formData.customerId),
        invoiceDate: formData.invoiceDate,
        dueDate: formData.dueDate,
        status: saveStatus,
        notes: formData.notes,
        terms: formData.terms,
        subtotal: subtotal,
        taxAmount: totalTax,
        totalAmount: total,
        lineItems: formData.lineItems.map(item => ({
          inventoryId: item.inventoryId,
          description: item.description,
          quantity: parseFloat(item.quantity),
          unitPrice: parseFloat(item.unitPrice),
          taxAmount: parseFloat(item.taxAmount),
          lineTotal: parseFloat(item.lineTotal),
        })),
      };

      const url = isEditing ? `/api/sales/invoices/${invoiceId}` : '/api/sales/invoices';
      const method = isEditing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invoiceData),
      });

      if (response.ok) {
        alert(`Invoice ${saveStatus === 'draft' ? 'saved as draft' : 'confirmed'} successfully!`);
        router.push('/dashboard/sales/invoices');
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to save invoice');
      }
    } catch (error) {
      console.error('Error saving invoice:', error);
      alert('Error saving invoice');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/dashboard/sales/invoices">
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold">
            {isEditing ? 'Edit Invoice' : 'New Sales Invoice'}
          </h1>
          <p className="text-gray-600 mt-1">
            {isEditing ? 'Update invoice details' : 'Create a new sales invoice'}
          </p>
        </div>
      </div>

      {/* Customer & Date Information */}
      <Card>
        <CardHeader>
          <CardTitle>Invoice Details</CardTitle>
          <CardDescription>Customer and date information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="customerId">Customer *</Label>
              <select
                id="customerId"
                value={formData.customerId}
                onChange={(e) => setFormData(prev => ({ ...prev, customerId: e.target.value }))}
                className="w-full px-3 py-2 border rounded-md"
                disabled={isEditing}
              >
                <option value="">Select Customer</option>
                {customers.map(customer => (
                  <option key={customer.id} value={customer.id}>
                    {customer.customerCode} - {customer.customerName}
                  </option>
                ))}
              </select>
              {errors.customerId && (
                <p className="text-sm text-red-600 mt-1">{errors.customerId}</p>
              )}
            </div>

            <div>
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                value={formData.status}
                onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value }))}
                className="w-full px-3 py-2 border rounded-md"
              >
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="confirmed">Confirmed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="invoiceDate">Invoice Date *</Label>
              <Input
                id="invoiceDate"
                type="date"
                value={formData.invoiceDate}
                onChange={(e) => setFormData(prev => ({ ...prev, invoiceDate: e.target.value }))}
              />
              {errors.invoiceDate && (
                <p className="text-sm text-red-600 mt-1">{errors.invoiceDate}</p>
              )}
            </div>

            <div>
              <Label htmlFor="dueDate">Due Date *</Label>
              <Input
                id="dueDate"
                type="date"
                value={formData.dueDate}
                onChange={(e) => setFormData(prev => ({ ...prev, dueDate: e.target.value }))}
              />
              {errors.dueDate && (
                <p className="text-sm text-red-600 mt-1">{errors.dueDate}</p>
              )}
            </div>
          </div>

          {selectedCustomer && (
            <div className="p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>Customer:</strong> {selectedCustomer.customerName}
                {selectedCustomer.paymentTerms && (
                  <span className="ml-4">
                    <strong>Payment Terms:</strong> {selectedCustomer.paymentTerms}
                  </span>
                )}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Line Items */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Line Items</CardTitle>
              <CardDescription>Add products or services to this invoice</CardDescription>
            </div>
            <Button type="button" onClick={addLineItem} size="sm">
              <Plus className="mr-2 h-4 w-4" />
              Add Line
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {errors.lineItems && (
            <p className="text-sm text-red-600 mb-4">{errors.lineItems}</p>
          )}

          {formData.lineItems.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No line items yet. Click "Add Line" to get started.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {formData.lineItems.map((item, index) => (
                <div key={index} className="p-4 border rounded-lg space-y-3">
                  <div className="flex justify-between items-start">
                    <span className="text-sm font-medium text-gray-700">
                      Line {index + 1}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeLineItem(index)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-6 gap-3">
                    <div className="col-span-2">
                      <Label>Item *</Label>
                      <select
                        value={item.inventoryId}
                        onChange={(e) => updateLineItem(index, 'inventoryId', e.target.value)}
                        className="w-full px-3 py-2 border rounded-md text-sm"
                      >
                        <option value="0">Select Item</option>
                        {inventory.map(inv => (
                          <option key={inv.id} value={inv.id}>
                            {inv.itemName} ({inv.barcode}) - Stock: {inv.stockQty} {inv.unit}
                          </option>
                        ))}
                      </select>
                      {errors[`lineItem_${index}_inventory`] && (
                        <p className="text-xs text-red-600 mt-1">
                          {errors[`lineItem_${index}_inventory`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <Label>Quantity *</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={item.quantity}
                        onChange={(e) => updateLineItem(index, 'quantity', e.target.value)}
                        className="text-sm"
                      />
                      {errors[`lineItem_${index}_quantity`] && (
                        <p className="text-xs text-red-600 mt-1">
                          {errors[`lineItem_${index}_quantity`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <Label>Unit Price *</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) => updateLineItem(index, 'unitPrice', e.target.value)}
                        className="text-sm"
                      />
                      {errors[`lineItem_${index}_unitPrice`] && (
                        <p className="text-xs text-red-600 mt-1">
                          {errors[`lineItem_${index}_unitPrice`]}
                        </p>
                      )}
                    </div>

                    <div>
                      <Label>Tax %</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={item.taxRate}
                        onChange={(e) => updateLineItem(index, 'taxRate', e.target.value)}
                        className="text-sm"
                      />
                    </div>

                    <div>
                      <Label>Line Total</Label>
                      <Input
                        type="text"
                        value={`${baseCurrency.symbol}${parseFloat(item.lineTotal).toFixed(2)}`}
                        disabled
                        className="text-sm bg-gray-50"
                      />
                    </div>
                  </div>

                  <div>
                    <Label>Description</Label>
                    <Input
                      type="text"
                      value={item.description}
                      onChange={(e) => updateLineItem(index, 'description', e.target.value)}
                      placeholder="Optional description"
                      className="text-sm"
                    />
                  </div>

                  <div className="flex justify-end text-xs text-gray-600">
                    Tax: {baseCurrency.symbol}{parseFloat(item.taxAmount).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Totals */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Calculator className="mr-2 h-5 w-5" />
            Invoice Totals
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Subtotal:</span>
              <span className="font-medium">{baseCurrency.symbol}{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Tax:</span>
              <span className="font-medium">{baseCurrency.symbol}{totalTax.toFixed(2)}</span>
            </div>
            <div className="border-t pt-2 flex justify-between">
              <span className="text-lg font-bold">Total:</span>
              <span className="text-lg font-bold text-blue-600">
                {baseCurrency.symbol}{total.toFixed(2)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notes & Terms */}
      <Card>
        <CardHeader>
          <CardTitle>Additional Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="terms">Payment Terms</Label>
            <Input
              id="terms"
              value={formData.terms}
              onChange={(e) => setFormData(prev => ({ ...prev, terms: e.target.value }))}
              placeholder="e.g., Net 30, Due on Receipt"
            />
          </div>

          <div>
            <Label htmlFor="notes">Notes</Label>
            <textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Additional notes or instructions"
              className="w-full px-3 py-2 border rounded-md"
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex justify-end gap-4">
        <Link href="/dashboard/sales/invoices">
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </Link>
        <Button
          type="button"
          variant="outline"
          onClick={() => handleSubmit('draft')}
          disabled={loading}
        >
          <Save className="mr-2 h-4 w-4" />
          Save as Draft
        </Button>
        <Button
          type="button"
          onClick={() => handleSubmit('confirmed')}
          disabled={loading}
        >
          {loading ? 'Saving...' : 'Confirm Invoice'}
        </Button>
      </div>
    </div>
  );
}
