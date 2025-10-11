/**
 * Sales Summary API
 * Returns dashboard summary data
 */
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    // Get total customers
    const totalCustomers = await prisma.customer.count({
      where: { isActive: true }
    });

    // Get invoice statistics
    const invoices = await prisma.salesInvoice.findMany({
      select: {
        totalAmount: true,
        balanceAmount: true,
        paidAmount: true,
        status: true,
        paymentStatus: true,
        dueDate: true,
      }
    });

    const totalInvoices = invoices.length;
    const totalRevenue = invoices.reduce((sum: number, inv: any) => 
      sum + parseFloat(inv.totalAmount.toString()), 0
    );
    
    const pendingInvoices = invoices.filter((inv: any) => 
      inv.paymentStatus === 'pending'
    ).length;
    
    const paidInvoices = invoices.filter((inv: any) => 
      inv.paymentStatus === 'paid'
    ).length;
    
    const overdueInvoices = invoices.filter((inv: any) => {
      const dueDate = new Date(inv.dueDate);
      const today = new Date();
      return dueDate < today && inv.paymentStatus !== 'paid';
    }).length;

    // Get recent invoices
    const recentInvoices = await prisma.salesInvoice.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: {
          select: {
            customerName: true,
            customerCode: true,
          }
        }
      }
    });

    return NextResponse.json({
      totalRevenue,
      totalInvoices,
      totalCustomers,
      pendingInvoices,
      overdueInvoices,
      paidInvoices,
      recentInvoices,
    });
  } catch (error) {
    console.error('Sales summary error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch sales summary' },
      { status: 500 }
    );
  }
}
