/**
 * Sales Returns List Page
 * Displays all sales returns with filters and actions
 */
'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Search, Eye, CheckCircle, XCircle, Package, FileText } from 'lucide-react';
import Link from 'next/link';
import { AccessControl } from '@/components/access-control';

interface SalesReturn {
  id: number;
  returnNumber: string;
  returnDate: string;
  status: string;
  reason: string;
  refundType: string;
  invoice?: {
    invoiceNumber: string;
  };
  customer: {
    customerName: string;
    customerCode: string;
  };
  totalAmount: string;
  refundedAmount: string;
  approvedBy?: {
    name: string;
  };
  createdBy: {
    name: string;
  };
}

interface BaseCurrency {
  code: string;
  symbol: string;
  name: string;
}

function SalesReturnsContent() {
  const [returns, setReturns] = useState<SalesReturn[]>([]);
  const [filteredReturns, setFilteredReturns] = useState<SalesReturn[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [reasonFilter, setReasonFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [baseCurrency, setBaseCurrency] = useState<BaseCurrency>({ code: 'USD', symbol: '$', name: 'US Dollar' });

  useEffect(() => {
    fetchBaseCurrency();
    fetchReturns();
  }, []);

  useEffect(() => {
    let filtered = returns;

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(ret =>
        ret.returnNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ret.customer.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ret.customer.customerCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (ret.invoice?.invoiceNumber || '').toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filter by status
    if (statusFilter !== 'all') {
      filtered = filtered.filter(ret => ret.status === statusFilter);
    }

    // Filter by reason
    if (reasonFilter !== 'all') {
      filtered = filtered.filter(ret => ret.reason === reasonFilter);
    }

    setFilteredReturns(filtered);
  }, [searchTerm, statusFilter, reasonFilter, returns]);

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

  const fetchReturns = async () => {
    try {
      const response = await fetch('/api/sales-returns');
      if (response.ok) {
        const data = await response.json();
        const returnsList = Array.isArray(data) ? data : (data.returns || []);
        setReturns(returnsList);
        setFilteredReturns(returnsList);
      }
    } catch (error) {
      console.error('Error fetching returns:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (returnId: number) => {
    if (!confirm('Approve this return? Items will be restocked to inventory.')) return;

    try {
      const response = await fetch(`/api/sales-returns/${returnId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve' }),
      });

      if (response.ok) {
        alert('Return approved successfully!');
        fetchReturns();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to approve return');
      }
    } catch (error) {
      console.error('Error approving return:', error);
      alert('Error approving return');
    }
  };

  const handleReject = async (returnId: number) => {
    const reason = prompt('Enter rejection reason:');
    if (!reason) return;

    try {
      const response = await fetch(`/api/sales-returns/${returnId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject', rejectionReason: reason }),
      });

      if (response.ok) {
        alert('Return rejected successfully!');
        fetchReturns();
      } else {
        const data = await response.json();
        alert(data.error || 'Failed to reject return');
      }
    } catch (error) {
      console.error('Error rejecting return:', error);
      alert('Error rejecting return');
    }
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      pending: 'bg-yellow-100 text-yellow-800',
      inspection: 'bg-blue-100 text-blue-800',
      approved: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800',
      completed: 'bg-purple-100 text-purple-800',
      cancelled: 'bg-gray-100 text-gray-800',
    };

    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${styles[status as keyof typeof styles] || styles.pending}`}>
        {status}
      </span>
    );
  };

  const getReasonBadge = (reason: string) => {
    const formatted = reason.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    const styles = {
      defective: 'bg-red-50 text-red-700',
      wrong_item: 'bg-orange-50 text-orange-700',
      damaged: 'bg-red-50 text-red-700',
      not_as_described: 'bg-yellow-50 text-yellow-700',
      customer_request: 'bg-blue-50 text-blue-700',
      expired: 'bg-purple-50 text-purple-700',
      quality_issue: 'bg-red-50 text-red-700',
      other: 'bg-gray-50 text-gray-700',
    };

    return (
      <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${styles[reason as keyof typeof styles] || styles.other}`}>
        {formatted}
      </span>
    );
  };

  const getRefundTypeBadge = (refundType: string) => {
    const formatted = refundType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    return (
      <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-indigo-50 text-indigo-700">
        {formatted}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading returns...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 dark:from-gray-100 dark:to-gray-400 bg-clip-text text-transparent">
            Sales Returns
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Manage customer returns and refunds
          </p>
        </div>
        <Link href="/dashboard/sales-returns/new">
          <Button className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            New Return
          </Button>
        </Link>
      </div>

      {/* Filters Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search returns..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="inspection">Inspection</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>

            {/* Reason Filter */}
            <select
              value={reasonFilter}
              onChange={(e) => setReasonFilter(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All Reasons</option>
              <option value="defective">Defective</option>
              <option value="wrong_item">Wrong Item</option>
              <option value="damaged">Damaged</option>
              <option value="not_as_described">Not As Described</option>
              <option value="customer_request">Customer Request</option>
              <option value="expired">Expired</option>
              <option value="quality_issue">Quality Issue</option>
              <option value="other">Other</option>
            </select>

            {/* Results Count */}
            <div className="flex items-center justify-end">
              <p className="text-sm text-gray-600">
                {filteredReturns.length} of {returns.length} returns
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Returns List */}
      <Card>
        <CardHeader>
          <CardTitle>Returns List</CardTitle>
          <CardDescription>
            View and manage all customer returns
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredReturns.length === 0 ? (
            <div className="text-center py-12">
              <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-2">No returns found</p>
              <p className="text-sm text-gray-500">Create your first return to get started</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium text-sm">Return #</th>
                    <th className="text-left py-3 px-4 font-medium text-sm">Date</th>
                    <th className="text-left py-3 px-4 font-medium text-sm">Invoice #</th>
                    <th className="text-left py-3 px-4 font-medium text-sm">Customer</th>
                    <th className="text-left py-3 px-4 font-medium text-sm">Reason</th>
                    <th className="text-left py-3 px-4 font-medium text-sm">Refund Type</th>
                    <th className="text-right py-3 px-4 font-medium text-sm">Amount</th>
                    <th className="text-center py-3 px-4 font-medium text-sm">Status</th>
                    <th className="text-center py-3 px-4 font-medium text-sm">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReturns.map((ret) => (
                    <tr key={ret.id} className="border-b hover:bg-gray-50 dark:hover:bg-gray-900">
                      <td className="py-3 px-4">
                        <div className="font-medium">{ret.returnNumber}</div>
                        <div className="text-xs text-gray-500">by {ret.createdBy.name}</div>
                      </td>
                      <td className="py-3 px-4 text-sm">
                        {new Date(ret.returnDate).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4">
                        {ret.invoice ? (
                          <Link 
                            href={`/dashboard/sales/invoices/${ret.invoice.invoiceNumber}`}
                            className="text-blue-600 hover:underline text-sm"
                          >
                            {ret.invoice.invoiceNumber}
                          </Link>
                        ) : (
                          <span className="text-gray-400 text-sm">N/A</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-sm font-medium">{ret.customer.customerName}</div>
                        <div className="text-xs text-gray-500">{ret.customer.customerCode}</div>
                      </td>
                      <td className="py-3 px-4">
                        {getReasonBadge(ret.reason)}
                      </td>
                      <td className="py-3 px-4">
                        {getRefundTypeBadge(ret.refundType)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="font-medium">
                          {baseCurrency.symbol}{parseFloat(ret.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        {parseFloat(ret.refundedAmount) > 0 && (
                          <div className="text-xs text-green-600">
                            Refunded: {baseCurrency.symbol}{parseFloat(ret.refundedAmount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {getStatusBadge(ret.status)}
                        {ret.approvedBy && (
                          <div className="text-xs text-gray-500 mt-1">
                            by {ret.approvedBy.name}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-2">
                          <Link href={`/dashboard/sales-returns/${ret.id}`}>
                            <Button variant="outline" size="sm" className="h-8 w-8 p-0">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </Link>
                          {ret.status === 'pending' && (
                            <>
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="h-8 w-8 p-0 text-green-600 hover:text-green-700"
                                onClick={() => handleApprove(ret.id)}
                              >
                                <CheckCircle className="h-4 w-4" />
                              </Button>
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                                onClick={() => handleReject(ret.id)}
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Returns</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{returns.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {returns.filter(r => r.status === 'pending').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Approved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {returns.filter(r => r.status === 'approved').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Refunded</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {baseCurrency.symbol}{returns.reduce((sum, r) => sum + parseFloat(r.refundedAmount || '0'), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function SalesReturnsPage() {
  return (
    <AccessControl requiredRoles={['admin', 'manager']}>
      <SalesReturnsContent />
    </AccessControl>
  );
}
