/**
 * New Credit Note Form Page
 * Form for creating new credit notes (manual or from return)
 */
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Save, Plus, Trash2, Search } from 'lucide-react';
import Link from 'next/link';
import { AccessControl } from '@/components/access-control';

interface Customer {
  id: number;
  customerCode: string;
  customerName: string;
}

interface SalesReturn {
  id: number;
  returnNumber: string;
  returnDate: string;
  totalAmount: string;
  customer: {
    customerName: string;
  };
}

interface CreditLine {
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  taxAmount: number;
  lineTotal: number;
}

interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

function NewCreditNoteContent() {
  const router = useRouter();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<string>('');
  const [creditNoteDate, setCreditNoteDate] = useState(new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<CreditLine[]>([]);
  const [loading, setLoading] = useState(false);

  // From Return flow
  const [searchReturn, setSearchReturn] = useState('');
  const [searching, setSearching] = useState(false);
  const [selectedReturn, setSelectedReturn] = useState<SalesReturn | null>(null);

  const [baseCurrency, setBaseCurrency] = useState<BaseCurrency>({ code: 'USD', symbol: '$', name: 'US Dollar' });

  useEffect(() => {
    fetchBaseCurrency();
    fetchCustomers();
    addNewLine(); // Start with one empty line
  }, []);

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
      const response = await fetch('/api/sales/customers');
      if (response.ok) {
        const data = await response.json();
        setCustomers(Array.isArray(data) ? data : (data.customers || []));
      }
    } catch (error) {
      console.error('Error fetching customers:', error);
    }
  };

  const handleSearchReturn = async () => {
    if (!searchReturn.trim()) {
      alert('Please enter a return number');
      return;
    }

    setSearching(true);
    try {
      const response = await fetch(`/api/sales-returns?search=${searchReturn}`);
      if (response.ok) {
        const data = await response.json();
        const returns = Array.isArray(data) ? data : (data.returns || []);
        
        if (returns.length > 0) {
          const ret = returns[0];
          
          // Check if already approved
          if (ret.status !== 'approved') {
            alert('Can only generate credit note from approved returns');
            return;
          }

          // Use the API endpoint to generate from return
          const generateResponse = await fetch('/api/credit-notes/generate-from-return', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ salesReturnId: ret.id })
          });

          if (generateResponse.ok) {
            const creditNote = await generateResponse.json();
            alert('Credit note generated successfully!');
            router.push(`/dashboard/credit-notes/${creditNote.id}`);
          } else {
            const error = await generateResponse.json();
            alert(error.error || 'Failed to generate credit note');
          }
        } else {
          alert('Return not found');
        }
      }
    } catch (error) {
      console.error('Error searching return:', error);
      alert('Error searching return');
    } finally {
      setSearching(false);
    }
  };

  const addNewLine = () => {
    setLines([...lines, {
      description: '',
      quantity: 1,
      unitPrice: 0,
      taxRate: 0,
      taxAmount: 0,
      lineTotal: 0
    }]);
  };

  const removeLine = (index: number) => {
    if (lines.length === 1) {
      alert('At least one line item is required');
      return;
    }
    const newLines = lines.filter((_, i) => i !== index);
    setLines(newLines);
  };

  const updateLine = (index: number, field: keyof CreditLine, value: any) => {
    const newLines = [...lines];
    newLines[index] = { ...newLines[index], [field]: value };

    // Recalculate line totals
    if (field === 'quantity' || field === 'unitPrice' || field === 'taxRate') {
      const line = newLines[index];
      const subtotal = line.quantity * line.unitPrice;
      line.taxAmount = subtotal * (line.taxRate / 100);
      line.lineTotal = subtotal + line.taxAmount;
    }

    setLines(newLines);
  };

  const calculateTotals = () => {
    let subtotal = 0;
    let tax = 0;

    lines.forEach(line => {
      subtotal += line.quantity * line.unitPrice;
      tax += line.taxAmount;
    });

    const total = subtotal + tax;
    return { subtotal, tax, total };
  };

  const handleSubmit = async () => {
    // Validation
    if (!selectedCustomer) {
      alert('Please select a customer');
      return;
    }

    const validLines = lines.filter(line => line.description && line.quantity > 0);
    if (validLines.length === 0) {
      alert('Please add at least one line item');
      return;
    }

    setLoading(true);
    try {
      const totals = calculateTotals();

      const payload = {
        customerId: parseInt(selectedCustomer),
        creditNoteDate,
        reason,
        notes,
        subtotal: totals.subtotal.toFixed(2),
        taxAmount: totals.tax.toFixed(2),
        totalAmount: totals.total.toFixed(2),
        lines: validLines.map(line => ({
          description: line.description,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          taxRate: line.taxRate,
          taxAmount: line.taxAmount,
          lineTotal: line.lineTotal
        }))
      };

      const response = await fetch('/api/credit-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        const data = await response.json();
        alert('Credit note created successfully!');
        router.push(`/dashboard/credit-notes/${data.id}`);
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to create credit note');
      }
    } catch (error) {
      console.error('Error creating credit note:', error);
      alert('Error creating credit note');
    } finally {
      setLoading(false);
    }
  };

  const totals = calculateTotals();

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
            <h1 className="text-3xl font-bold">New Credit Note</h1>
            <p className="text-gray-600 dark:text-gray-400">Create a new credit note</p>
          </div>
        </div>
      </div>

      {/* Generate from Return */}
      <Card>
        <CardHeader>
          <CardTitle>Generate from Return (Optional)</CardTitle>
          <CardDescription>Search for an approved return to automatically generate a credit note</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="flex-1">
              <Label htmlFor="returnSearch">Return Number</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  id="returnSearch"
                  placeholder="Enter return number..."
                  value={searchReturn}
                  onChange={(e) => setSearchReturn(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearchReturn()}
                />
                <Button onClick={handleSearchReturn} disabled={searching}>
                  <Search className="h-4 w-4 mr-2" />
                  {searching ? 'Searching...' : 'Generate'}
                </Button>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                Or create a manual credit note below
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Manual Credit Note Form */}
      <Card>
        <CardHeader>
          <CardTitle>Credit Note Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="customer">Customer *</Label>
              <select
                id="customer"
                value={selectedCustomer}
                onChange={(e) => setSelectedCustomer(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                required
              >
                <option value="">Select Customer</option>
                {customers.map(customer => (
                  <option key={customer.id} value={customer.id}>
                    {customer.customerName} ({customer.customerCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="creditNoteDate">Credit Note Date</Label>
              <Input
                id="creditNoteDate"
                type="date"
                value={creditNoteDate}
                onChange={(e) => setCreditNoteDate(e.target.value)}
              />
            </div>
          </div>

          <div className="mt-4">
            <Label htmlFor="reason">Reason</Label>
            <Input
              id="reason"
              placeholder="Reason for credit note"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <div className="mt-4">
            <Label htmlFor="notes">Notes</Label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              placeholder="Additional notes..."
            />
          </div>
        </CardContent>
      </Card>

      {/* Line Items */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Line Items</CardTitle>
              <CardDescription>Add items to this credit note</CardDescription>
            </div>
            <Button onClick={addNewLine} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Add Line
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 px-2 text-sm font-medium">Description</th>
                  <th className="text-right py-2 px-2 text-sm font-medium w-24">Qty</th>
                  <th className="text-right py-2 px-2 text-sm font-medium w-32">Unit Price</th>
                  <th className="text-right py-2 px-2 text-sm font-medium w-24">Tax %</th>
                  <th className="text-right py-2 px-2 text-sm font-medium w-32">Tax Amount</th>
                  <th className="text-right py-2 px-2 text-sm font-medium w-32">Total</th>
                  <th className="text-center py-2 px-2 text-sm font-medium w-16">Action</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => (
                  <tr key={index} className="border-b">
                    <td className="py-2 px-2">
                      <Input
                        placeholder="Item description"
                        value={line.description}
                        onChange={(e) => updateLine(index, 'description', e.target.value)}
                      />
                    </td>
                    <td className="py-2 px-2">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.quantity}
                        onChange={(e) => updateLine(index, 'quantity', parseFloat(e.target.value) || 0)}
                        className="text-right"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unitPrice}
                        onChange={(e) => updateLine(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                        className="text-right"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={line.taxRate}
                        onChange={(e) => updateLine(index, 'taxRate', parseFloat(e.target.value) || 0)}
                        className="text-right"
                      />
                    </td>
                    <td className="text-right py-2 px-2">
                      {baseCurrency.symbol}{line.taxAmount.toFixed(2)}
                    </td>
                    <td className="text-right py-2 px-2 font-medium">
                      {baseCurrency.symbol}{line.lineTotal.toFixed(2)}
                    </td>
                    <td className="text-center py-2 px-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeLine(index)}
                        className="h-8 w-8 p-0"
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </td>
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
                <span className="font-medium">{baseCurrency.symbol}{totals.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax:</span>
                <span className="font-medium">{baseCurrency.symbol}{totals.tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold border-t pt-2">
                <span>Total Credit:</span>
                <span>{baseCurrency.symbol}{totals.total.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex justify-end gap-4">
        <Link href="/dashboard/credit-notes">
          <Button variant="outline">Cancel</Button>
        </Link>
        <Button onClick={handleSubmit} disabled={loading}>
          <Save className="h-4 w-4 mr-2" />
          {loading ? 'Creating...' : 'Create Credit Note'}
        </Button>
      </div>
    </div>
  );
}

export default function NewCreditNotePage() {
  return (
    <AccessControl requiredRoles={['admin', 'manager']}>
      <NewCreditNoteContent />
    </AccessControl>
  );
}
