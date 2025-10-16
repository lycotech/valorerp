/**
 * New Sales Return Form Page
 * Form for creating new sales returns from invoices
 */
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Save, Search, Package } from 'lucide-react';
import Link from 'next/link';
import { AccessControl } from '@/components/access-control';

interface Invoice {
  id: number;
  invoiceNumber: string;
  invoiceDate: string;
  customer: {
    id: number;
    customerName: string;
    customerCode: string;
  };
  totalAmount: string;
  lines: InvoiceLine[];
}

interface InvoiceLine {
  id: number;
  inventoryId: number;
  inventory: {
    itemName: string;
    barcode: string;
  };
  description: string;
  quantity: string;
  unitPrice: string;
  taxAmount: string;
  lineTotal: string;
}

interface ReturnLine {
  invoiceLineId: number;
  inventoryId: number;
  itemName: string;
  description: string;
  invoicedQty: number;
  returnedQty: number;
  acceptedQty: number;
  rejectedQty: number;
  unitPrice: string;
  itemCondition: string;
  notes: string;
}

interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

function NewSalesReturnContent() {
  const router = useRouter();

  const [searchInvoice, setSearchInvoice] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [returnLines, setReturnLines] = useState<ReturnLine[]>([]);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);

  // Form fields
  const [returnDate, setReturnDate] = useState(new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('customer_request');
  const [refundType, setRefundType] = useState('credit_note');
  const [notes, setNotes] = useState('');
  const [inspectionNotes, setInspectionNotes] = useState('');
  const [baseCurrency, setBaseCurrency] = useState<BaseCurrency>({ code: 'USD', symbol: '$', name: 'US Dollar' });

  useEffect(() => {
    fetchBaseCurrency();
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

  const handleSearchInvoice = async () => {
    if (!searchInvoice.trim()) {
      alert('Please enter an invoice number');
      return;
    }

    setSearching(true);
    try {
      // Search by invoice number
      const response = await fetch(`/api/sales/invoices?search=${searchInvoice}`);
      if (response.ok) {
        const data = await response.json();
        const invoices = Array.isArray(data) ? data : (data.invoices || []);
        
        if (invoices.length > 0) {
          // Get the first match
          const invoice = invoices[0];
          
          // Fetch full invoice details with lines
          const detailResponse = await fetch(`/api/sales/invoices/${invoice.id}`);
          if (detailResponse.ok) {
            const detailData = await detailResponse.json();
            setSelectedInvoice(detailData);
            
            // Initialize return lines from invoice lines
            const lines: ReturnLine[] = detailData.lines.map((line: InvoiceLine) => ({
              invoiceLineId: line.id,
              inventoryId: line.inventoryId,
              itemName: line.inventory.itemName,
              description: line.description,
              invoicedQty: parseFloat(line.quantity),
              returnedQty: 0,
              acceptedQty: 0,
              rejectedQty: 0,
              unitPrice: line.unitPrice,
              itemCondition: 'good',
              notes: ''
            }));
            setReturnLines(lines);
          }
        } else {
          alert('Invoice not found');
        }
      }
    } catch (error) {
      console.error('Error searching invoice:', error);
      alert('Error searching invoice');
    } finally {
      setSearching(false);
    }
  };

  const handleReturnQtyChange = (index: number, value: string) => {
    const qty = parseFloat(value) || 0;
    const newLines = [...returnLines];
    newLines[index].returnedQty = qty;
    
    // Auto-set accepted = returned if no rejection
    if (newLines[index].rejectedQty === 0) {
      newLines[index].acceptedQty = qty;
    }
    
    setReturnLines(newLines);
  };

  const handleAcceptedQtyChange = (index: number, value: string) => {
    const qty = parseFloat(value) || 0;
    const newLines = [...returnLines];
    const returned = newLines[index].returnedQty;
    
    if (qty > returned) {
      alert('Accepted quantity cannot exceed returned quantity');
      return;
    }
    
    newLines[index].acceptedQty = qty;
    newLines[index].rejectedQty = returned - qty;
    setReturnLines(newLines);
  };

  const handleRejectedQtyChange = (index: number, value: string) => {
    const qty = parseFloat(value) || 0;
    const newLines = [...returnLines];
    const returned = newLines[index].returnedQty;
    
    if (qty > returned) {
      alert('Rejected quantity cannot exceed returned quantity');
      return;
    }
    
    newLines[index].rejectedQty = qty;
    newLines[index].acceptedQty = returned - qty;
    setReturnLines(newLines);
  };

  const handleConditionChange = (index: number, value: string) => {
    const newLines = [...returnLines];
    newLines[index].itemCondition = value;
    setReturnLines(newLines);
  };

  const handleLineNotesChange = (index: number, value: string) => {
    const newLines = [...returnLines];
    newLines[index].notes = value;
    setReturnLines(newLines);
  };

  const calculateTotals = () => {
    let subtotal = 0;
    let tax = 0;

    returnLines.forEach(line => {
      if (line.acceptedQty > 0) {
        const lineSubtotal = line.acceptedQty * parseFloat(line.unitPrice);
        subtotal += lineSubtotal;
        // Assuming tax from original invoice proportionally
      }
    });

    const total = subtotal + tax;
    return { subtotal, tax, total };
  };

  const handleSubmit = async () => {
    // Validation
    if (!selectedInvoice) {
      alert('Please select an invoice');
      return;
    }

    const validLines = returnLines.filter(line => line.returnedQty > 0);
    if (validLines.length === 0) {
      alert('Please add at least one item to return');
      return;
    }

    // Check all returned quantities have been inspected
    const uninspected = validLines.find(line => 
      line.acceptedQty + line.rejectedQty !== line.returnedQty
    );
    if (uninspected) {
      alert('Please inspect all returned items (accepted + rejected must equal returned)');
      return;
    }

    if (!reason) {
      alert('Please select a return reason');
      return;
    }

    if (!refundType) {
      alert('Please select a refund type');
      return;
    }

    setLoading(true);
    try {
      const totals = calculateTotals();
      
      const payload = {
        invoiceId: selectedInvoice.id,
        customerId: selectedInvoice.customer.id,
        returnDate,
        reason,
        refundType,
        notes,
        inspectionNotes,
        subtotal: totals.subtotal.toFixed(2),
        taxAmount: totals.tax.toFixed(2),
        totalAmount: totals.total.toFixed(2),
        lines: validLines.map(line => ({
          invoiceLineId: line.invoiceLineId,
          inventoryId: line.inventoryId,
          description: line.description,
          quantityReturned: line.returnedQty,
          quantityAccepted: line.acceptedQty,
          quantityRejected: line.rejectedQty,
          unitPrice: parseFloat(line.unitPrice),
          itemCondition: line.itemCondition,
          notes: line.notes
        }))
      };

      const response = await fetch('/api/sales-returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        const data = await response.json();
        alert('Sales return created successfully!');
        router.push(`/dashboard/sales-returns/${data.id}`);
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to create sales return');
      }
    } catch (error) {
      console.error('Error creating sales return:', error);
      alert('Error creating sales return');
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
          <Link href="/dashboard/sales-returns">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">New Sales Return</h1>
            <p className="text-gray-600 dark:text-gray-400">Create a new customer return</p>
          </div>
        </div>
      </div>

      {/* Invoice Search */}
      <Card>
        <CardHeader>
          <CardTitle>Select Invoice</CardTitle>
          <CardDescription>Search for the invoice to create a return for</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="flex-1">
              <Label htmlFor="invoiceSearch">Invoice Number</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  id="invoiceSearch"
                  placeholder="Enter invoice number..."
                  value={searchInvoice}
                  onChange={(e) => setSearchInvoice(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearchInvoice()}
                  disabled={!!selectedInvoice}
                />
                <Button 
                  onClick={handleSearchInvoice} 
                  disabled={searching || !!selectedInvoice}
                >
                  <Search className="h-4 w-4 mr-2" />
                  {searching ? 'Searching...' : 'Search'}
                </Button>
                {selectedInvoice && (
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setSelectedInvoice(null);
                      setReturnLines([]);
                      setSearchInvoice('');
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Selected Invoice Info */}
          {selectedInvoice && (
            <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Invoice #</p>
                  <p className="font-semibold">{selectedInvoice.invoiceNumber}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Customer</p>
                  <p className="font-semibold">{selectedInvoice.customer.customerName}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Date</p>
                  <p className="font-semibold">{new Date(selectedInvoice.invoiceDate).toLocaleDateString()}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Total</p>
                  <p className="font-semibold">{baseCurrency.symbol}{parseFloat(selectedInvoice.totalAmount).toLocaleString()}</p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Return Details */}
      {selectedInvoice && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Return Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="returnDate">Return Date</Label>
                  <Input
                    id="returnDate"
                    type="date"
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="reason">Return Reason</Label>
                  <select
                    id="reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="defective">Defective</option>
                    <option value="wrong_item">Wrong Item</option>
                    <option value="damaged">Damaged</option>
                    <option value="not_as_described">Not As Described</option>
                    <option value="customer_request">Customer Request</option>
                    <option value="expired">Expired</option>
                    <option value="quality_issue">Quality Issue</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <Label htmlFor="refundType">Refund Type</Label>
                  <select
                    id="refundType"
                    value={refundType}
                    onChange={(e) => setRefundType(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="credit_note">Credit Note</option>
                    <option value="full_refund">Full Refund</option>
                    <option value="partial_refund">Partial Refund</option>
                    <option value="replacement">Replacement</option>
                    <option value="no_refund">No Refund</option>
                  </select>
                </div>
              </div>

              <div className="mt-4">
                <Label htmlFor="notes">Notes</Label>
                <textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  placeholder="Additional notes about this return..."
                />
              </div>

              <div className="mt-4">
                <Label htmlFor="inspectionNotes">Inspection Notes</Label>
                <textarea
                  id="inspectionNotes"
                  value={inspectionNotes}
                  onChange={(e) => setInspectionNotes(e.target.value)}
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  placeholder="Notes from inspection process..."
                />
              </div>
            </CardContent>
          </Card>

          {/* Line Items */}
          <Card>
            <CardHeader>
              <CardTitle>Return Items</CardTitle>
              <CardDescription>Enter quantities and condition for each item being returned</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 px-2 text-sm font-medium">Item</th>
                      <th className="text-right py-2 px-2 text-sm font-medium">Invoiced</th>
                      <th className="text-right py-2 px-2 text-sm font-medium">Returned</th>
                      <th className="text-right py-2 px-2 text-sm font-medium">Accepted</th>
                      <th className="text-right py-2 px-2 text-sm font-medium">Rejected</th>
                      <th className="text-left py-2 px-2 text-sm font-medium">Condition</th>
                      <th className="text-left py-2 px-2 text-sm font-medium">Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {returnLines.map((line, index) => (
                      <tr key={index} className="border-b">
                        <td className="py-2 px-2">
                          <div className="text-sm font-medium">{line.itemName}</div>
                          <div className="text-xs text-gray-500">{line.description}</div>
                        </td>
                        <td className="text-right py-2 px-2 text-sm">{line.invoicedQty}</td>
                        <td className="py-2 px-2">
                          <Input
                            type="number"
                            min="0"
                            max={line.invoicedQty}
                            step="0.01"
                            value={line.returnedQty || ''}
                            onChange={(e) => handleReturnQtyChange(index, e.target.value)}
                            className="w-20 h-8 text-right"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <Input
                            type="number"
                            min="0"
                            max={line.returnedQty}
                            step="0.01"
                            value={line.acceptedQty || ''}
                            onChange={(e) => handleAcceptedQtyChange(index, e.target.value)}
                            className="w-20 h-8 text-right"
                            disabled={line.returnedQty === 0}
                          />
                        </td>
                        <td className="py-2 px-2">
                          <Input
                            type="number"
                            min="0"
                            max={line.returnedQty}
                            step="0.01"
                            value={line.rejectedQty || ''}
                            onChange={(e) => handleRejectedQtyChange(index, e.target.value)}
                            className="w-20 h-8 text-right"
                            disabled={line.returnedQty === 0}
                          />
                        </td>
                        <td className="py-2 px-2">
                          <select
                            value={line.itemCondition}
                            onChange={(e) => handleConditionChange(index, e.target.value)}
                            className="w-24 h-8 text-sm rounded border px-1"
                            disabled={line.returnedQty === 0}
                          >
                            <option value="good">Good</option>
                            <option value="damaged">Damaged</option>
                            <option value="defective">Defective</option>
                            <option value="expired">Expired</option>
                          </select>
                        </td>
                        <td className="py-2 px-2">
                          <Input
                            type="text"
                            value={line.notes}
                            onChange={(e) => handleLineNotesChange(index, e.target.value)}
                            placeholder="Notes..."
                            className="w-32 h-8 text-sm"
                            disabled={line.returnedQty === 0}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="mt-6 flex justify-end">
                <div className="w-64 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Subtotal:</span>
                    <span className="font-medium">{baseCurrency.symbol}{totals.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Tax:</span>
                    <span className="font-medium">{baseCurrency.symbol}{totals.tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold border-t pt-2">
                    <span>Total Return:</span>
                    <span>{baseCurrency.symbol}{totals.total.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex justify-end gap-4">
            <Link href="/dashboard/sales-returns">
              <Button variant="outline">Cancel</Button>
            </Link>
            <Button onClick={handleSubmit} disabled={loading}>
              <Save className="h-4 w-4 mr-2" />
              {loading ? 'Creating...' : 'Create Return'}
            </Button>
          </div>
        </>
      )}

      {/* Empty State */}
      {!selectedInvoice && (
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-2">No Invoice Selected</p>
              <p className="text-sm text-gray-500">Search for an invoice above to create a return</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function NewSalesReturnPage() {
  return (
    <AccessControl requiredRoles={['admin', 'manager']}>
      <NewSalesReturnContent />
    </AccessControl>
  );
}
