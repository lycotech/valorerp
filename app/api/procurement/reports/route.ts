/**
 * Procurement Reports API
 * Generate downloadable reports for procurement data
 */

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import ExcelJS from 'exceljs';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const format = searchParams.get('format') || 'xlsx';

    let workbook: ExcelJS.Workbook;
    let filename: string;

    switch (type) {
      case 'purchase_orders':
        ({ workbook, filename } = await generatePurchaseOrdersReport(searchParams));
        break;
      case 'purchase_orders_by_status':
        ({ workbook, filename } = await generatePOByStatusReport(searchParams));
        break;
      case 'overdue_purchase_orders':
        ({ workbook, filename } = await generateOverduePOReport(searchParams));
        break;
      case 'purchase_orders_timeline':
        ({ workbook, filename } = await generatePOTimelineReport(searchParams));
        break;
      case 'purchase_invoices':
        ({ workbook, filename } = await generatePurchaseInvoicesReport(searchParams));
        break;
      case 'payment_status':
        ({ workbook, filename } = await generatePaymentStatusReport(searchParams));
        break;
      case 'overdue_invoices':
        ({ workbook, filename } = await generateOverdueInvoicesReport(searchParams));
        break;
      case 'invoice_aging':
        ({ workbook, filename } = await generateInvoiceAgingReport(searchParams));
        break;
      case 'supplier_spend':
        ({ workbook, filename } = await generateSupplierSpendReport(searchParams));
        break;
      case 'supplier_performance':
        ({ workbook, filename } = await generateSupplierPerformanceReport(searchParams));
        break;
      case 'supplier_list':
        ({ workbook, filename } = await generateSupplierListReport(searchParams));
        break;
      case 'supplier_delivery':
        ({ workbook, filename } = await generateSupplierDeliveryReport(searchParams));
        break;
      case 'grn_report':
        ({ workbook, filename } = await generateGRNReport(searchParams));
        break;
      case 'grn_by_status':
        ({ workbook, filename } = await generateGRNByStatusReport(searchParams));
        break;
      case 'grn_quality':
        ({ workbook, filename } = await generateGRNQualityReport(searchParams));
        break;
      case 'grn_timeline':
        ({ workbook, filename } = await generateGRNTimelineReport(searchParams));
        break;
      case 'spend_analysis':
        ({ workbook, filename } = await generateSpendAnalysisReport(searchParams));
        break;
      case 'procurement_trends':
        ({ workbook, filename } = await generateProcurementTrendsReport(searchParams));
        break;
      case 'top_items':
        ({ workbook, filename } = await generateTopItemsReport(searchParams));
        break;
      case 'cost_savings':
        ({ workbook, filename } = await generateCostSavingsReport(searchParams));
        break;
      default:
        return NextResponse.json({ error: 'Invalid report type' }, { status: 400 });
    }

    // Generate file based on format
    const buffer = await workbook.xlsx.writeBuffer();

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('Error generating procurement report:', error);
    return NextResponse.json(
      { error: 'Failed to generate report' },
      { status: 500 }
    );
  }
}

async function generatePurchaseOrdersReport(searchParams: URLSearchParams) {
  const startDate = searchParams.get('startDate');
  const endDate = searchParams.get('endDate');
  const supplierId = searchParams.get('supplierId');

  const where: any = {};
  if (startDate) where.orderDate = { ...where.orderDate, gte: new Date(startDate) };
  if (endDate) where.orderDate = { ...where.orderDate, lte: new Date(endDate) };
  if (supplierId) where.supplierId = parseInt(supplierId);

  const orders = await prisma.purchaseOrder.findMany({
    where,
    include: {
      supplier: true,
      creator: { select: { username: true } },
    },
    orderBy: { orderDate: 'desc' },
  });

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Purchase Orders');

  // Add header
  worksheet.columns = [
    { header: 'Order Number', key: 'orderNumber', width: 15 },
    { header: 'Order Date', key: 'orderDate', width: 12 },
    { header: 'Expected Date', key: 'expectedDate', width: 12 },
    { header: 'Supplier', key: 'supplier', width: 30 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Subtotal', key: 'subtotal', width: 12 },
    { header: 'Tax', key: 'tax', width: 12 },
    { header: 'Total', key: 'total', width: 12 },
    { header: 'Created By', key: 'createdBy', width: 15 },
  ];

  // Style header
  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4472C4' },
  };
  worksheet.getRow(1).font = { color: { argb: 'FFFFFFFF' }, bold: true };

  // Add data
  orders.forEach((order: any) => {
    worksheet.addRow({
      orderNumber: order.orderNumber,
      orderDate: new Date(order.orderDate).toLocaleDateString(),
      expectedDate: order.requiredDate ? new Date(order.requiredDate).toLocaleDateString() : 'N/A',
      supplier: order.supplier.supplierName,
      status: order.status,
      subtotal: Number(order.subtotal),
      tax: Number(order.taxAmount),
      total: Number(order.totalAmount),
      createdBy: order.creator.username,
    });
  });

  // Format numbers
  worksheet.getColumn('subtotal').numFmt = '"$"#,##0.00';
  worksheet.getColumn('tax').numFmt = '"$"#,##0.00';
  worksheet.getColumn('total').numFmt = '"$"#,##0.00';

  const filename = `purchase_orders_${new Date().toISOString().split('T')[0]}`;
  return { workbook, filename };
}

async function generatePOByStatusReport(searchParams: URLSearchParams) {
  const status = searchParams.get('status');

  const where: any = {};
  if (status) where.status = status;

  const ordersByStatus = await prisma.purchaseOrder.groupBy({
    by: ['status'],
    where,
    _count: { id: true },
    _sum: { totalAmount: true },
  });

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('PO by Status');

  worksheet.columns = [
    { header: 'Status', key: 'status', width: 15 },
    { header: 'Count', key: 'count', width: 12 },
    { header: 'Total Value', key: 'totalValue', width: 15 },
  ];

  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4472C4' },
  };
  worksheet.getRow(1).font = { color: { argb: 'FFFFFFFF' }, bold: true };

  ordersByStatus.forEach((item: any) => {
    worksheet.addRow({
      status: item.status,
      count: item._count.id,
      totalValue: Number(item._sum.totalAmount || 0),
    });
  });

  worksheet.getColumn('totalValue').numFmt = '"$"#,##0.00';

  const filename = `po_by_status_${new Date().toISOString().split('T')[0]}`;
  return { workbook, filename };
}

async function generateOverduePOReport(searchParams: URLSearchParams) {
  const today = new Date();

  const orders = await prisma.purchaseOrder.findMany({
    where: {
      requiredDate: { lt: today },
      status: { not: 'completed' },
    },
    include: {
      supplier: true,
    },
    orderBy: { requiredDate: 'asc' },
  });

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Overdue Purchase Orders');

  worksheet.columns = [
    { header: 'Order Number', key: 'orderNumber', width: 15 },
    { header: 'Order Date', key: 'orderDate', width: 12 },
    { header: 'Required Date', key: 'requiredDate', width: 12 },
    { header: 'Days Overdue', key: 'daysOverdue', width: 12 },
    { header: 'Supplier', key: 'supplier', width: 30 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Total Amount', key: 'total', width: 15 },
  ];

  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFF0000' },
  };
  worksheet.getRow(1).font = { color: { argb: 'FFFFFFFF' }, bold: true };

  orders.forEach((order: any) => {
    const daysOverdue = order.requiredDate ? Math.floor(
      (today.getTime() - new Date(order.requiredDate).getTime()) / (1000 * 60 * 60 * 24)
    ) : 0;
    worksheet.addRow({
      orderNumber: order.orderNumber,
      orderDate: new Date(order.orderDate).toLocaleDateString(),
      requiredDate: order.requiredDate ? new Date(order.requiredDate).toLocaleDateString() : 'N/A',
      daysOverdue,
      supplier: order.supplier.supplierName,
      status: order.status,
      total: Number(order.totalAmount),
    });
  });

  worksheet.getColumn('total').numFmt = '"$"#,##0.00';

  const filename = `overdue_purchase_orders_${new Date().toISOString().split('T')[0]}`;
  return { workbook, filename };
}

async function generatePOTimelineReport(searchParams: URLSearchParams) {
  const months = parseInt(searchParams.get('months') || '12');
  const startDate = new Date();
  startDate.setMonth(startDate.getMonth() - months);

  const orders = await prisma.$queryRaw<
    Array<{
      month: string;
      orderCount: bigint;
      totalAmount: number;
    }>
  >`
    SELECT 
      DATE_FORMAT(orderDate, '%Y-%m') as month,
      COUNT(*) as orderCount,
      SUM(totalAmount) as totalAmount
    FROM purchase_orders
    WHERE orderDate >= ${startDate}
    GROUP BY DATE_FORMAT(orderDate, '%Y-%m')
    ORDER BY month ASC
  `;

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('PO Timeline');

  worksheet.columns = [
    { header: 'Month', key: 'month', width: 12 },
    { header: 'Order Count', key: 'orderCount', width: 12 },
    { header: 'Total Amount', key: 'totalAmount', width: 15 },
  ];

  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4472C4' },
  };
  worksheet.getRow(1).font = { color: { argb: 'FFFFFFFF' }, bold: true };

  orders.forEach((item: any) => {
    worksheet.addRow({
      month: item.month,
      orderCount: Number(item.orderCount),
      totalAmount: Number(item.totalAmount),
    });
  });

  worksheet.getColumn('totalAmount').numFmt = '"$"#,##0.00';

  const filename = `po_timeline_${months}months_${new Date().toISOString().split('T')[0]}`;
  return { workbook, filename };
}

// Similar patterns for other report types...
async function generatePurchaseInvoicesReport(searchParams: URLSearchParams) {
  const startDate = searchParams.get('startDate');
  const endDate = searchParams.get('endDate');
  const supplierId = searchParams.get('supplierId');

  const where: any = {};
  if (startDate) where.invoiceDate = { ...where.invoiceDate, gte: new Date(startDate) };
  if (endDate) where.invoiceDate = { ...where.invoiceDate, lte: new Date(endDate) };
  if (supplierId) where.supplierId = parseInt(supplierId);

  const invoices = await prisma.purchaseInvoice.findMany({
    where,
    include: {
      supplier: true,
    },
    orderBy: { invoiceDate: 'desc' },
  });

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Purchase Invoices');

  worksheet.columns = [
    { header: 'Invoice Number', key: 'invoiceNumber', width: 15 },
    { header: 'Invoice Date', key: 'invoiceDate', width: 12 },
    { header: 'Due Date', key: 'dueDate', width: 12 },
    { header: 'Supplier', key: 'supplier', width: 30 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Payment Status', key: 'paymentStatus', width: 15 },
    { header: 'Total Amount', key: 'total', width: 15 },
    { header: 'Paid Amount', key: 'paid', width: 15 },
    { header: 'Balance', key: 'balance', width: 15 },
  ];

  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4472C4' },
  };
  worksheet.getRow(1).font = { color: { argb: 'FFFFFFFF' }, bold: true };

  invoices.forEach((invoice: any) => {
    worksheet.addRow({
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: new Date(invoice.invoiceDate).toLocaleDateString(),
      dueDate: new Date(invoice.dueDate).toLocaleDateString(),
      supplier: invoice.supplier.supplierName,
      status: invoice.status,
      paymentStatus: invoice.paymentStatus,
      total: Number(invoice.totalAmount),
      paid: Number(invoice.paidAmount),
      balance: Number(invoice.balanceAmount),
    });
  });

  worksheet.getColumn('total').numFmt = '"$"#,##0.00';
  worksheet.getColumn('paid').numFmt = '"$"#,##0.00';
  worksheet.getColumn('balance').numFmt = '"$"#,##0.00';

  const filename = `purchase_invoices_${new Date().toISOString().split('T')[0]}`;
  return { workbook, filename };
}

// Stub implementations for remaining reports
async function generatePaymentStatusReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Payment Status');
  worksheet.addRow(['Report Type', 'Payment Status']);
  worksheet.addRow(['Status', 'This report is under construction']);
  return { workbook, filename: 'payment_status_report' };
}

async function generateOverdueInvoicesReport(searchParams: URLSearchParams) {
  const today = new Date();

  const invoices = await prisma.purchaseInvoice.findMany({
    where: {
      dueDate: { lt: today },
      paymentStatus: { in: ['pending', 'partial'] },
    },
    include: {
      supplier: true,
    },
    orderBy: { dueDate: 'asc' },
  });

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Overdue Invoices');

  worksheet.columns = [
    { header: 'Invoice Number', key: 'invoiceNumber', width: 15 },
    { header: 'Invoice Date', key: 'invoiceDate', width: 12 },
    { header: 'Due Date', key: 'dueDate', width: 12 },
    { header: 'Days Overdue', key: 'daysOverdue', width: 12 },
    { header: 'Supplier', key: 'supplier', width: 30 },
    { header: 'Payment Status', key: 'paymentStatus', width: 15 },
    { header: 'Balance Amount', key: 'balance', width: 15 },
  ];

  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFF0000' },
  };
  worksheet.getRow(1).font = { color: { argb: 'FFFFFFFF' }, bold: true };

  invoices.forEach((invoice: any) => {
    const daysOverdue = Math.floor(
      (today.getTime() - new Date(invoice.dueDate).getTime()) / (1000 * 60 * 60 * 24)
    );
    worksheet.addRow({
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: new Date(invoice.invoiceDate).toLocaleDateString(),
      dueDate: new Date(invoice.dueDate).toLocaleDateString(),
      daysOverdue,
      supplier: invoice.supplier.supplierName,
      paymentStatus: invoice.paymentStatus,
      balance: Number(invoice.balanceAmount),
    });
  });

  worksheet.getColumn('balance').numFmt = '"$"#,##0.00';

  const filename = `overdue_invoices_${new Date().toISOString().split('T')[0]}`;
  return { workbook, filename };
}

// Stub implementations for remaining reports (to keep response size manageable)
async function generateInvoiceAgingReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Invoice Aging');
  worksheet.addRow(['Invoice Aging Report - Under Construction']);
  return { workbook, filename: 'invoice_aging_report' };
}

async function generateSupplierSpendReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Supplier Spend');
  worksheet.addRow(['Supplier Spend Report - Under Construction']);
  return { workbook, filename: 'supplier_spend_report' };
}

async function generateSupplierPerformanceReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Supplier Performance');
  worksheet.addRow(['Supplier Performance Report - Under Construction']);
  return { workbook, filename: 'supplier_performance_report' };
}

async function generateSupplierListReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Supplier List');
  worksheet.addRow(['Supplier List Report - Under Construction']);
  return { workbook, filename: 'supplier_list_report' };
}

async function generateSupplierDeliveryReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Supplier Delivery');
  worksheet.addRow(['Supplier Delivery Report - Under Construction']);
  return { workbook, filename: 'supplier_delivery_report' };
}

async function generateGRNReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('GRN Report');
  worksheet.addRow(['GRN Report - Under Construction']);
  return { workbook, filename: 'grn_report' };
}

async function generateGRNByStatusReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('GRN by Status');
  worksheet.addRow(['GRN by Status Report - Under Construction']);
  return { workbook, filename: 'grn_by_status_report' };
}

async function generateGRNQualityReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('GRN Quality');
  worksheet.addRow(['GRN Quality Report - Under Construction']);
  return { workbook, filename: 'grn_quality_report' };
}

async function generateGRNTimelineReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('GRN Timeline');
  worksheet.addRow(['GRN Timeline Report - Under Construction']);
  return { workbook, filename: 'grn_timeline_report' };
}

async function generateSpendAnalysisReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Spend Analysis');
  worksheet.addRow(['Spend Analysis Report - Under Construction']);
  return { workbook, filename: 'spend_analysis_report' };
}

async function generateProcurementTrendsReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Procurement Trends');
  worksheet.addRow(['Procurement Trends Report - Under Construction']);
  return { workbook, filename: 'procurement_trends_report' };
}

async function generateTopItemsReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Top Items');
  worksheet.addRow(['Top Items Report - Under Construction']);
  return { workbook, filename: 'top_items_report' };
}

async function generateCostSavingsReport(searchParams: URLSearchParams) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Cost Savings');
  worksheet.addRow(['Cost Savings Report - Under Construction']);
  return { workbook, filename: 'cost_savings_report' };
}
