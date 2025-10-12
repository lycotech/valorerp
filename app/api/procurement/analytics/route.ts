/**
 * Procurement Analytics API
 * Provides comprehensive analytics data for procurement dashboard
 */

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const supplierId = searchParams.get('supplierId');

    // Build date filter
    const dateFilter: any = {};
    if (startDate) {
      dateFilter.gte = new Date(startDate);
    }
    if (endDate) {
      dateFilter.lte = new Date(endDate);
    }

    // Build supplier filter
    const supplierFilter = supplierId ? { supplierId: parseInt(supplierId) } : {};

    // 1. Purchase Orders Summary
    const purchaseOrdersStats = await prisma.purchaseOrder.aggregate({
      where: {
        createdAt: Object.keys(dateFilter).length > 0 ? dateFilter : undefined,
        ...supplierFilter,
      },
      _count: { id: true },
      _sum: { totalAmount: true },
    });

    const poByStatus = await prisma.purchaseOrder.groupBy({
      by: ['status'],
      where: {
        createdAt: Object.keys(dateFilter).length > 0 ? dateFilter : undefined,
        ...supplierFilter,
      },
      _count: { id: true },
      _sum: { totalAmount: true },
    });

    // 2. Purchase Invoices Summary
    const purchaseInvoicesStats = await prisma.purchaseInvoice.aggregate({
      where: {
        invoiceDate: Object.keys(dateFilter).length > 0 ? dateFilter : undefined,
        ...supplierFilter,
      },
      _count: { id: true },
      _sum: {
        totalAmount: true,
        paidAmount: true,
        balanceAmount: true,
      },
    });

    const invoicesByStatus = await prisma.purchaseInvoice.groupBy({
      by: ['status'],
      where: {
        invoiceDate: Object.keys(dateFilter).length > 0 ? dateFilter : undefined,
        ...supplierFilter,
      },
      _count: { id: true },
      _sum: { totalAmount: true },
    });

    const invoicesByPaymentStatus = await prisma.purchaseInvoice.groupBy({
      by: ['paymentStatus'],
      where: {
        invoiceDate: Object.keys(dateFilter).length > 0 ? dateFilter : undefined,
        ...supplierFilter,
      },
      _count: { id: true },
      _sum: { balanceAmount: true },
    });

    // 3. GRN Summary
    const grnStats = await prisma.goodsReceiptNote.aggregate({
      where: {
        receiptDate: Object.keys(dateFilter).length > 0 ? dateFilter : undefined,
        purchaseOrder: supplierId ? { supplierId: parseInt(supplierId) } : undefined,
      },
      _count: { id: true },
    });

    const grnByStatus = await prisma.goodsReceiptNote.groupBy({
      by: ['status'],
      where: {
        receiptDate: Object.keys(dateFilter).length > 0 ? dateFilter : undefined,
        purchaseOrder: supplierId ? { supplierId: parseInt(supplierId) } : undefined,
      },
      _count: { id: true },
    });

    // 4. Top Suppliers by Spend
    const topSuppliers = await prisma.purchaseInvoice.groupBy({
      by: ['supplierId'],
      where: {
        invoiceDate: Object.keys(dateFilter).length > 0 ? dateFilter : undefined,
      },
      _sum: { totalAmount: true },
      _count: { id: true },
      orderBy: {
        _sum: {
          totalAmount: 'desc',
        },
      },
      take: 10,
    });

    // Get supplier details
    const supplierIds = topSuppliers.map((s: any) => s.supplierId);
    const suppliers = await prisma.supplier.findMany({
      where: { id: { in: supplierIds } },
      select: {
        id: true,
        supplierCode: true,
        supplierName: true,
      },
    });

    const topSuppliersWithDetails = topSuppliers.map((stat: any) => {
      const supplier = suppliers.find((s: any) => s.id === stat.supplierId);
      return {
        supplierId: stat.supplierId,
        supplierCode: supplier?.supplierCode || 'N/A',
        supplierName: supplier?.supplierName || 'Unknown',
        totalSpend: stat._sum.totalAmount || 0,
        invoiceCount: stat._count.id,
      };
    });

    // 5. Monthly Purchase Trends (Last 12 months)
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

    const monthlyTrends = await prisma.$queryRaw<
      Array<{
        month: string;
        year: number;
        totalAmount: number;
        invoiceCount: bigint;
      }>
    >`
      SELECT 
        DATE_FORMAT(invoiceDate, '%Y-%m') as month,
        YEAR(invoiceDate) as year,
        SUM(totalAmount) as totalAmount,
        COUNT(*) as invoiceCount
      FROM purchase_invoices
      WHERE invoiceDate >= ${twelveMonthsAgo}
      ${supplierFilter.supplierId ? Prisma.sql`AND supplierId = ${supplierFilter.supplierId}` : Prisma.empty}
      GROUP BY DATE_FORMAT(invoiceDate, '%Y-%m'), YEAR(invoiceDate)
      ORDER BY month ASC
    `;

    // 6. Payment Performance
    const overdueInvoices = await prisma.purchaseInvoice.count({
      where: {
        paymentStatus: { in: ['pending', 'partial'] },
        dueDate: { lt: new Date() },
        ...supplierFilter,
      },
    });

    const overdueAmount = await prisma.purchaseInvoice.aggregate({
      where: {
        paymentStatus: { in: ['pending', 'partial'] },
        dueDate: { lt: new Date() },
        ...supplierFilter,
      },
      _sum: { balanceAmount: true },
    });

    // 7. Average Processing Times
    const avgProcessingTimes = await prisma.$queryRaw<
      Array<{
        avgPoToGrnDays: number;
        avgGrnToInvoiceDays: number;
        avgInvoiceToPaymentDays: number;
      }>
    >`
      SELECT 
        AVG(DATEDIFF(grn.receiptDate, po.orderDate)) as avgPoToGrnDays,
        AVG(DATEDIFF(pi.invoiceDate, grn.receiptDate)) as avgGrnToInvoiceDays,
        AVG(DATEDIFF(pp.paymentDate, pi.invoiceDate)) as avgInvoiceToPaymentDays
      FROM purchase_orders po
      LEFT JOIN goods_receipt_notes grn ON po.id = grn.purchaseOrderId
      LEFT JOIN purchase_invoices pi ON po.id = pi.purchaseOrderId
      LEFT JOIN supplier_payments pp ON pi.id = pp.invoiceId
      WHERE po.createdAt >= ${twelveMonthsAgo}
      ${supplierFilter.supplierId ? Prisma.sql`AND po.supplierId = ${supplierFilter.supplierId}` : Prisma.empty}
    `;

    // 8. Top Purchased Items
    const topItems = await prisma.$queryRaw<
      Array<{
        itemId: number;
        itemCode: string;
        itemName: string;
        totalQuantity: number;
        totalAmount: number;
        orderCount: bigint;
      }>
    >`
      SELECT 
        i.id as itemId,
        i.barcode as itemCode,
        i.itemName,
        SUM(pil.quantity) as totalQuantity,
        SUM(pil.lineTotal) as totalAmount,
        COUNT(DISTINCT pil.invoiceId) as orderCount
      FROM purchase_invoice_lines pil
      JOIN Inventory i ON pil.inventoryId = i.id
      JOIN purchase_invoices pi ON pil.invoiceId = pi.id
      WHERE pi.invoiceDate >= ${twelveMonthsAgo}
      ${supplierFilter.supplierId ? Prisma.sql`AND pi.supplierId = ${supplierFilter.supplierId}` : Prisma.empty}
      GROUP BY i.id, i.barcode, i.itemName
      ORDER BY totalAmount DESC
      LIMIT 10
    `;

    // 9. Supplier Performance Metrics
    const supplierPerformance = await prisma.$queryRaw<
      Array<{
        supplierId: number;
        supplierName: string;
        totalOrders: bigint;
        onTimeDeliveries: bigint;
        onTimePercentage: number;
        avgDeliveryDays: number;
      }>
    >`
      SELECT 
        s.id as supplierId,
        s.supplierName,
        COUNT(DISTINCT po.id) as totalOrders,
        SUM(CASE WHEN grn.receiptDate <= COALESCE(po.requiredDate, DATE_ADD(po.orderDate, INTERVAL 7 DAY)) THEN 1 ELSE 0 END) as onTimeDeliveries,
        (SUM(CASE WHEN grn.receiptDate <= COALESCE(po.requiredDate, DATE_ADD(po.orderDate, INTERVAL 7 DAY)) THEN 1 ELSE 0 END) / NULLIF(COUNT(DISTINCT po.id), 0) * 100) as onTimePercentage,
        AVG(DATEDIFF(grn.receiptDate, po.orderDate)) as avgDeliveryDays
      FROM suppliers s
      LEFT JOIN purchase_orders po ON s.id = po.supplierId
      LEFT JOIN goods_receipt_notes grn ON po.id = grn.purchaseOrderId
      WHERE po.createdAt >= ${twelveMonthsAgo}
      ${supplierFilter.supplierId ? Prisma.sql`AND s.id = ${supplierFilter.supplierId}` : Prisma.empty}
      GROUP BY s.id, s.supplierName
      HAVING totalOrders > 0
      ORDER BY onTimePercentage DESC
      LIMIT 10
    `;

    return NextResponse.json({
      summary: {
        purchaseOrders: {
          count: purchaseOrdersStats._count.id,
          totalValue: purchaseOrdersStats._sum.totalAmount || 0,
          byStatus: poByStatus.map((s: any) => ({
            status: s.status,
            count: s._count.id,
            totalValue: s._sum.totalAmount || 0,
          })),
        },
        purchaseInvoices: {
          count: purchaseInvoicesStats._count.id,
          totalValue: purchaseInvoicesStats._sum.totalAmount || 0,
          paidAmount: purchaseInvoicesStats._sum.paidAmount || 0,
          balanceAmount: purchaseInvoicesStats._sum.balanceAmount || 0,
          byStatus: invoicesByStatus.map((s: any) => ({
            status: s.status,
            count: s._count.id,
            totalValue: s._sum.totalAmount || 0,
          })),
          byPaymentStatus: invoicesByPaymentStatus.map((s: any) => ({
            status: s.paymentStatus,
            count: s._count.id,
            balanceAmount: s._sum.balanceAmount || 0,
          })),
        },
        goodsReceiptNotes: {
          count: grnStats._count.id,
          byStatus: grnByStatus.map((s: any) => ({
            status: s.status,
            count: s._count.id,
          })),
        },
        paymentPerformance: {
          overdueInvoices,
          overdueAmount: overdueAmount._sum?.balanceAmount || 0,
        },
      },
      topSuppliers: topSuppliersWithDetails,
      monthlyTrends: monthlyTrends.map((t: any) => ({
        month: t.month,
        year: t.year,
        totalAmount: Number(t.totalAmount),
        invoiceCount: Number(t.invoiceCount),
      })),
      processingTimes: avgProcessingTimes[0] || {
        avgPoToGrnDays: 0,
        avgGrnToInvoiceDays: 0,
        avgInvoiceToPaymentDays: 0,
      },
      topItems: topItems.map((item: any) => ({
        ...item,
        totalQuantity: Number(item.totalQuantity),
        totalAmount: Number(item.totalAmount),
        orderCount: Number(item.orderCount),
      })),
      supplierPerformance: supplierPerformance.map((sp: any) => ({
        ...sp,
        totalOrders: Number(sp.totalOrders),
        onTimeDeliveries: Number(sp.onTimeDeliveries),
        onTimePercentage: Number(sp.onTimePercentage || 0).toFixed(2),
        avgDeliveryDays: Number(sp.avgDeliveryDays || 0).toFixed(1),
      })),
    });
  } catch (error) {
    console.error('Error fetching procurement analytics:', error);
    return NextResponse.json(
      { error: 'Failed to fetch procurement analytics' },
      { status: 500 }
    );
  }
}
