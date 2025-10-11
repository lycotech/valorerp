'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatCurrency } from '@/lib/currency';

interface GoodsReceiptNote {
  id: number;
  grnNumber: string;
  receiptDate: string;
  warehouseName: string;
  status: string;
  notes: string | null;
  supplier: {
    id: number;
    supplierCode: string;
    supplierName: string;
  };
  purchaseOrder: {
    id: number;
    orderNumber: string;
    orderDate: string;
  } | null;
  creator: {
    username: string;
    email: string;
  };
  lineItems: Array<{
    id: number;
    quantityReceived: number;
  }>;
  createdAt: string;
}

export default function GoodsReceiptNotesPage() {
  const [grns, setGrns] = useState<GoodsReceiptNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [suppliers, setSuppliers] = useState<Array<{ id: number; supplierName: string }>>([]);

  useEffect(() => {
    fetchSuppliers();
    fetchGRNs();
  }, [search, supplierFilter, startDate, endDate]);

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

  const fetchGRNs = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (supplierFilter) params.append('supplierId', supplierFilter);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const response = await fetch(`/api/procurement/grns?${params}`);
      if (response.ok) {
        const data = await response.json();
        setGrns(data.grns || []);
      }
    } catch (error) {
      console.error('Error fetching GRNs:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      draft: 'bg-gray-100 text-gray-800',
      completed: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800'
    };

    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${styles[status] || 'bg-gray-100 text-gray-800'}`}>
        {status}
      </span>
    );
  };

  const handleDelete = async (grnId: number, grnNumber: string) => {
    if (!confirm(`Are you sure you want to delete GRN ${grnNumber}? This will reverse inventory quantities.`)) {
      return;
    }

    try {
      const response = await fetch(`/api/procurement/grns/${grnId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        alert('Goods receipt note deleted successfully');
        fetchGRNs();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to delete goods receipt note');
      }
    } catch (error) {
      console.error('Error deleting GRN:', error);
      alert('Failed to delete goods receipt note');
    }
  };

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Goods Receipt Notes</h1>
          <p className="text-gray-600 mt-1">Track received goods from suppliers</p>
        </div>
        <Link
          href="/dashboard/procurement/grns/new"
          className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors"
        >
          + Receive Goods
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Search
            </label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="GRN number, supplier, warehouse..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Supplier
            </label>
            <select
              value={supplierFilter}
              onChange={(e) => setSupplierFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="">All Suppliers</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.supplierName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>
      </div>

      {/* GRNs Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading goods receipt notes...</div>
        ) : grns.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No goods receipt notes found. Receive goods from a purchase order or create a standalone GRN.
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  GRN Number
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Supplier
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Purchase Order
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Receipt Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Warehouse
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Items
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {grns.map((grn) => (
                <tr key={grn.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <Link
                      href={`/dashboard/procurement/grns/${grn.id}`}
                      className="text-blue-600 hover:text-blue-800 font-medium"
                    >
                      {grn.grnNumber}
                    </Link>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <Link
                      href={`/dashboard/procurement/suppliers/${grn.supplier.id}`}
                      className="text-gray-900 hover:text-blue-600"
                    >
                      {grn.supplier.supplierName}
                    </Link>
                    <div className="text-xs text-gray-500">{grn.supplier.supplierCode}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {grn.purchaseOrder ? (
                      <Link
                        href={`/dashboard/procurement/orders/${grn.purchaseOrder.id}`}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        {grn.purchaseOrder.orderNumber}
                      </Link>
                    ) : (
                      <span className="text-gray-400">Direct Receipt</span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {new Date(grn.receiptDate).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {grn.warehouseName}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {grn.lineItems.length}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {getStatusBadge(grn.status)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex gap-2">
                      <Link
                        href={`/dashboard/procurement/grns/${grn.id}`}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        View
                      </Link>
                      <span className="text-gray-300">|</span>
                      <button
                        onClick={() => handleDelete(grn.id, grn.grnNumber)}
                        className="text-red-600 hover:text-red-800"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Summary Stats */}
      {grns.length > 0 && (
        <div className="mt-6 bg-white rounded-lg shadow p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-gray-600">Total GRNs</p>
              <p className="text-2xl font-bold text-gray-900">{grns.length}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">From Purchase Orders</p>
              <p className="text-2xl font-bold text-blue-600">
                {grns.filter(grn => grn.purchaseOrder !== null).length}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Direct Receipts</p>
              <p className="text-2xl font-bold text-purple-600">
                {grns.filter(grn => grn.purchaseOrder === null).length}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
