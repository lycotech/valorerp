/**
 * Credit Notes List Page
 * Displays all credit notes with filters and actions
 */
'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Search, Eye, FileText, DollarSign } from 'lucide-react';
import Link from 'next/link';
import { AccessControl } from '@/components/access-control';

interface CreditNote {
  id: number;
  creditNoteNumber: string;
  creditNoteDate: string;
  status: string;
  totalAmount: string;
  allocatedAmount: string;
  balanceAmount: string;
  customer: {
    customerName: string;
    customerCode: string;
  };
  invoice?: {
    invoiceNumber: string;
  };
  salesReturn?: {
    returnNumber: string;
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

function CreditNotesContent() {
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [filteredCreditNotes, setFilteredCreditNotes] = useState<CreditNote[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [baseCurrency, setBaseCurrency] = useState<BaseCurrency>({ code: 'USD', symbol: '$', name: 'US Dollar' });

  useEffect(() => {
    fetchBaseCurrency();
    fetchCreditNotes();
  }, []);

  useEffect(() => {
    let filtered = creditNotes;

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(cn =>
        cn.creditNoteNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        cn.customer.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        cn.customer.customerCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (cn.invoice?.invoiceNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (cn.salesReturn?.returnNumber || '').toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filter by status
    if (statusFilter !== 'all') {
      filtered = filtered.filter(cn => cn.status === statusFilter);
    }

    setFilteredCreditNotes(filtered);
  }, [searchTerm, statusFilter, creditNotes]);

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

  const fetchCreditNotes = async () => {
    try {
      const response = await fetch('/api/credit-notes');
      if (response.ok) {
        const data = await response.json();
        const cnList = Array.isArray(data) ? data : (data.creditNotes || []);
        setCreditNotes(cnList);
        setFilteredCreditNotes(cnList);
      }
    } catch (error) {
      console.error('Error fetching credit notes:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      draft: 'bg-gray-100 text-gray-800',
      confirmed: 'bg-green-100 text-green-800',
      allocated: 'bg-blue-100 text-blue-800',
      voided: 'bg-red-100 text-red-800',
    };

    return (
      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${styles[status as keyof typeof styles] || styles.draft}`}>
        {status}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading credit notes...</p>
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
            Credit Notes
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Manage customer credit notes and allocations
          </p>
        </div>
        <Link href="/dashboard/credit-notes/new">
          <Button className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            New Credit Note
          </Button>
        </Link>
      </div>

      {/* Filters Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search credit notes..."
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
              <option value="draft">Draft</option>
              <option value="confirmed">Confirmed</option>
              <option value="allocated">Allocated</option>
              <option value="voided">Voided</option>
            </select>

            {/* Results Count */}
            <div className="flex items-center justify-end">
              <p className="text-sm text-gray-600">
                {filteredCreditNotes.length} of {creditNotes.length} credit notes
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Credit Notes List */}
      <Card>
        <CardHeader>
          <CardTitle>Credit Notes List</CardTitle>
          <CardDescription>
            View and manage all customer credit notes
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredCreditNotes.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-2">No credit notes found</p>
              <p className="text-sm text-gray-500">Create your first credit note to get started</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium text-sm">Credit Note #</th>
                    <th className="text-left py-3 px-4 font-medium text-sm">Date</th>
                    <th className="text-left py-3 px-4 font-medium text-sm">Customer</th>
                    <th className="text-left py-3 px-4 font-medium text-sm">Reference</th>
                    <th className="text-right py-3 px-4 font-medium text-sm">Total Amount</th>
                    <th className="text-right py-3 px-4 font-medium text-sm">Allocated</th>
                    <th className="text-right py-3 px-4 font-medium text-sm">Balance</th>
                    <th className="text-center py-3 px-4 font-medium text-sm">Status</th>
                    <th className="text-center py-3 px-4 font-medium text-sm">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCreditNotes.map((cn) => (
                    <tr key={cn.id} className="border-b hover:bg-gray-50 dark:hover:bg-gray-900">
                      <td className="py-3 px-4">
                        <div className="font-medium">{cn.creditNoteNumber}</div>
                        <div className="text-xs text-gray-500">by {cn.createdBy.name}</div>
                      </td>
                      <td className="py-3 px-4 text-sm">
                        {new Date(cn.creditNoteDate).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-sm font-medium">{cn.customer.customerName}</div>
                        <div className="text-xs text-gray-500">{cn.customer.customerCode}</div>
                      </td>
                      <td className="py-3 px-4">
                        {cn.salesReturn ? (
                          <Link 
                            href={`/dashboard/sales-returns/${cn.salesReturn.returnNumber}`}
                            className="text-blue-600 hover:underline text-sm flex items-center gap-1"
                          >
                            <span>Return: {cn.salesReturn.returnNumber}</span>
                          </Link>
                        ) : cn.invoice ? (
                          <Link 
                            href={`/dashboard/sales/invoices/${cn.invoice.invoiceNumber}`}
                            className="text-blue-600 hover:underline text-sm flex items-center gap-1"
                          >
                            <span>Invoice: {cn.invoice.invoiceNumber}</span>
                          </Link>
                        ) : (
                          <span className="text-gray-400 text-sm">Manual</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-medium">
                        {baseCurrency.symbol}{parseFloat(cn.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right text-green-600">
                        {baseCurrency.symbol}{parseFloat(cn.allocatedAmount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right font-medium">
                        {baseCurrency.symbol}{parseFloat(cn.balanceAmount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {getStatusBadge(cn.status)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-2">
                          <Link href={`/dashboard/credit-notes/${cn.id}`}>
                            <Button variant="outline" size="sm" className="h-8 w-8 p-0">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </Link>
                          {parseFloat(cn.balanceAmount) > 0 && cn.status === 'confirmed' && (
                            <Link href={`/dashboard/credit-notes/${cn.id}/allocate`}>
                              <Button variant="outline" size="sm" className="h-8 px-2 text-xs">
                                <DollarSign className="h-3 w-3 mr-1" />
                                Allocate
                              </Button>
                            </Link>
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
            <CardTitle className="text-sm font-medium text-gray-600">Total Credit Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{creditNotes.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Amount</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {baseCurrency.symbol}{creditNotes.reduce((sum, cn) => sum + parseFloat(cn.totalAmount || '0'), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Allocated</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {baseCurrency.symbol}{creditNotes.reduce((sum, cn) => sum + parseFloat(cn.allocatedAmount || '0'), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Unallocated Balance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">
              {baseCurrency.symbol}{creditNotes.reduce((sum, cn) => sum + parseFloat(cn.balanceAmount || '0'), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function CreditNotesPage() {
  return (
    <AccessControl requiredRoles={['admin', 'manager']}>
      <CreditNotesContent />
    </AccessControl>
  );
}
