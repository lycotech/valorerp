'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

interface LineItem {
  purchaseOrderLineId?: number;
  inventoryId: number;
  inventory?: {
    barcode: string;
    itemName: string;
    baseUnit: string;
  };
  quantityOrdered?: number;
  quantityReceived: number;
  quantityAlreadyReceived?: number;
  unitPrice?: number;
  notes: string;
}

interface Supplier {
  id: number;
  supplierCode: string;
  supplierName: string;
}

interface PurchaseOrder {
  id: number;
  orderNumber: string;
  orderDate: string;
  totalAmount: number;
  lineItems: Array<{
    id: number;
    quantity: number;
    quantityReceived: number;
    unitPrice: number;
    inventory: {
      id: number;
      barcode: string;
      itemName: string;
      baseUnit: string;
    };
  }>;
}

interface InventoryItem {
  id: number;
  barcode: string;
  itemName: string;
  baseUnit: string;
  unitCost: number;
}

export default function GoodsReceiptFormPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderIdParam = searchParams.get('orderId');

  const [loading, setLoading] = useState(false);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [warehouses, setWarehouses] = useState<string[]>([]);

  // Form fields
  const [supplierId, setSupplierId] = useState('');
  const [purchaseOrderId, setPurchaseOrderId] = useState(orderIdParam || '');
  const [receiptDate, setReceiptDate] = useState(new Date().toISOString().split('T')[0]);
  const [warehouseName, setWarehouseName] = useState('');
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<LineItem[]>([]);

  useEffect(() => {
    fetchSuppliers();
    fetchInventoryItems();
    fetchWarehouses();
  }, []);

  useEffect(() => {
    if (supplierId) {
      fetchPurchaseOrders(parseInt(supplierId));
    }
  }, [supplierId]);

  useEffect(() => {
    if (purchaseOrderId) {
      fetchPurchaseOrderDetails(parseInt(purchaseOrderId));
    } else {
      setSelectedPO(null);
      setLineItems([{ inventoryId: 0, quantityReceived: 0, notes: '' }]);
    }
  }, [purchaseOrderId]);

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

  const fetchWarehouses = async () => {
    try {
      const response = await fetch('/api/warehouses');
      if (response.ok) {
        const data = await response.json();
        setWarehouses(data.warehouses?.map((w: any) => w.warehouseName) || []);
      }
    } catch (error) {
      console.error('Error fetching warehouses:', error);
    }
  };

  const fetchPurchaseOrders = async (supId: number) => {
    try {
      const response = await fetch(`/api/procurement/orders?supplierId=${supId}&status=sent,confirmed,partially_completed`);
      if (response.ok) {
        const data = await response.json();
        setPurchaseOrders(data.orders || []);
      }
    } catch (error) {
      console.error('Error fetching purchase orders:', error);
    }
  };

  const fetchPurchaseOrderDetails = async (orderId: number) => {
    try {
      const response = await fetch(`/api/procurement/orders/${orderId}`);
      if (response.ok) {
        const po = await response.json();
        setSelectedPO(po);
        setSupplierId(po.supplierId.toString());
        
        // Initialize line items with remaining quantities
        const items: LineItem[] = po.lineItems
          .filter((line: any) => parseFloat(line.quantityReceived.toString()) < parseFloat(line.quantity.toString()))
          .map((line: any) => {
            const quantityOrdered = parseFloat(line.quantity.toString());
            const quantityAlreadyReceived = parseFloat(line.quantityReceived.toString());
            const remaining = quantityOrdered - quantityAlreadyReceived;
            
            return {
              purchaseOrderLineId: line.id,
              inventoryId: line.inventoryId,
              inventory: line.inventory,
              quantityOrdered,
              quantityAlreadyReceived,
              quantityReceived: remaining,
              unitPrice: parseFloat(line.unitPrice.toString()),
              notes: ''
            };
          });

        setLineItems(items.length > 0 ? items : [{ inventoryId: 0, quantityReceived: 0, notes: '' }]);
      }
    } catch (error) {
      console.error('Error fetching purchase order:', error);
    }
  };

  const handleAddLine = () => {
    setLineItems([
      ...lineItems,
      { inventoryId: 0, quantityReceived: 0, notes: '' }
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
    setLineItems(newLines);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!supplierId) {
      alert('Please select a supplier');
      return;
    }

    if (!warehouseName) {
      alert('Please select a warehouse');
      return;
    }

    if (lineItems.length === 0 || lineItems.some(line => !line.inventoryId || line.quantityReceived <= 0)) {
      alert('Please add at least one valid line item with quantity > 0');
      return;
    }

    // Validate quantities don't exceed ordered
    if (purchaseOrderId && selectedPO) {
      for (const line of lineItems) {
        if (line.purchaseOrderLineId) {
          const poLine = selectedPO.lineItems.find(l => l.id === line.purchaseOrderLineId);
          if (poLine) {
            const remaining = parseFloat(poLine.quantity.toString()) - parseFloat(poLine.quantityReceived.toString());
            if (line.quantityReceived > remaining) {
              alert(`Cannot receive more than remaining quantity (${remaining}) for ${line.inventory?.itemName}`);
              return;
            }
          }
        }
      }
    }

    setLoading(true);

    try {
      const payload = {
        supplierId: parseInt(supplierId),
        purchaseOrderId: purchaseOrderId ? parseInt(purchaseOrderId) : null,
        receiptDate,
        warehouseName,
        notes: notes || null,
        lineItems: lineItems.map(line => ({
          purchaseOrderLineId: line.purchaseOrderLineId || null,
          inventoryId: line.inventoryId,
          quantityOrdered: line.quantityOrdered || null,
          quantityReceived: line.quantityReceived,
          unitPrice: line.unitPrice || null,
          notes: line.notes || null
        }))
      };

      const response = await fetch('/api/procurement/grns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        const data = await response.json();
        alert('Goods received successfully! Inventory has been updated.');
        router.push(`/dashboard/procurement/grns/${data.id}`);
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Failed to create goods receipt note');
      }
    } catch (error) {
      console.error('Error creating GRN:', error);
      alert('Failed to create goods receipt note');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <Link
          href="/dashboard/procurement/grns"
          className="text-blue-600 hover:text-blue-800 mb-4 inline-block"
        >
          ← Back to Goods Receipt Notes
        </Link>
        <h1 className="text-3xl font-bold">Receive Goods</h1>
        <p className="text-gray-600 mt-1">Record goods received from supplier</p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-xl font-bold mb-4">Receipt Details</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Supplier <span className="text-red-500">*</span>
              </label>
              <select
                value={supplierId}
                onChange={(e) => {
                  setSupplierId(e.target.value);
                  setPurchaseOrderId('');
                }}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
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
                Purchase Order (Optional)
              </label>
              <select
                value={purchaseOrderId}
                onChange={(e) => setPurchaseOrderId(e.target.value)}
                disabled={!supplierId}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:bg-gray-100"
              >
                <option value="">Direct Receipt (No PO)</option>
                {purchaseOrders.map((po) => (
                  <option key={po.id} value={po.id}>
                    {po.orderNumber} - {new Date(po.orderDate).toLocaleDateString()}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                Select a purchase order to auto-fill items, or leave blank for direct receipt
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Receipt Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={receiptDate}
                onChange={(e) => setReceiptDate(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Warehouse <span className="text-red-500">*</span>
              </label>
              <select
                value={warehouseName}
                onChange={(e) => setWarehouseName(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="">Select Warehouse</option>
                {warehouses.map((warehouse) => (
                  <option key={warehouse} value={warehouse}>
                    {warehouse}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-6">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              placeholder="Delivery notes, condition of goods, etc."
            />
          </div>
        </div>

        {/* Line Items */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold">Items Received</h2>
            {!purchaseOrderId && (
              <button
                type="button"
                onClick={handleAddLine}
                className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
              >
                + Add Item
              </button>
            )}
          </div>

          {selectedPO && (
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>Purchase Order:</strong> {selectedPO.orderNumber} - {new Date(selectedPO.orderDate).toLocaleDateString()}
              </p>
              <p className="text-xs text-blue-600 mt-1">
                Only items with remaining quantities are shown below
              </p>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Item</th>
                  {purchaseOrderId && (
                    <>
                      <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Ordered</th>
                      <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Already Received</th>
                      <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Remaining</th>
                    </>
                  )}
                  <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Receiving Now</th>
                  <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Notes</th>
                  {!purchaseOrderId && (
                    <th className="text-left py-2 px-2 text-sm font-medium text-gray-700">Action</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {lineItems.map((line, index) => {
                  const remaining = line.quantityOrdered && line.quantityAlreadyReceived 
                    ? line.quantityOrdered - line.quantityAlreadyReceived 
                    : null;
                  
                  return (
                    <tr key={index} className="border-b">
                      <td className="py-2 px-2">
                        {purchaseOrderId ? (
                          <div>
                            <p className="font-medium text-sm">{line.inventory?.itemName}</p>
                            <p className="text-xs text-gray-500">{line.inventory?.barcode}</p>
                          </div>
                        ) : (
                          <select
                            value={line.inventoryId}
                            onChange={(e) => handleLineChange(index, 'inventoryId', parseInt(e.target.value))}
                            required
                            className="w-full px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500 text-sm"
                          >
                            <option value={0}>Select Item</option>
                            {inventoryItems.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.itemName} ({item.barcode})
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      {purchaseOrderId && (
                        <>
                          <td className="py-2 px-2 text-sm">
                            {line.quantityOrdered?.toFixed(2)} {line.inventory?.baseUnit}
                          </td>
                          <td className="py-2 px-2 text-sm text-gray-600">
                            {line.quantityAlreadyReceived?.toFixed(2)} {line.inventory?.baseUnit}
                          </td>
                          <td className="py-2 px-2 text-sm font-medium text-blue-600">
                            {remaining?.toFixed(2)} {line.inventory?.baseUnit}
                          </td>
                        </>
                      )}
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          value={line.quantityReceived}
                          onChange={(e) => handleLineChange(index, 'quantityReceived', parseFloat(e.target.value) || 0)}
                          step="0.01"
                          min="0"
                          max={remaining || undefined}
                          required
                          className="w-24 px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500 text-sm"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={line.notes}
                          onChange={(e) => handleLineChange(index, 'notes', e.target.value)}
                          placeholder="Condition notes"
                          className="w-32 px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500 text-sm"
                        />
                      </td>
                      {!purchaseOrderId && (
                        <td className="py-2 px-2">
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(index)}
                            className="text-red-600 hover:text-red-800 text-sm"
                          >
                            Remove
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-4">
          <Link
            href="/dashboard/procurement/grns"
            className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading}
            className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 disabled:bg-gray-400"
          >
            {loading ? 'Processing...' : 'Receive Goods'}
          </button>
        </div>
      </form>
    </div>
  );
}
