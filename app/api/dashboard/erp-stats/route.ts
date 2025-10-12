import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Financial Overview
    const [salesRevenue, purchaseExpenses, totalInvoices, totalPurchaseInvoices] = await Promise.all([
      // Sales Revenue (paid + partial via paymentStatus)
      prisma.salesInvoice.aggregate({
        where: {
          paymentStatus: { in: ['paid', 'partial'] },
          invoiceDate: { gte: startOfMonth }
        },
        _sum: { paidAmount: true }
      }),
      
      // Purchase Expenses (paid + partial)
      prisma.purchaseInvoice.aggregate({
        where: {
          paymentStatus: { in: ['paid', 'partial'] },
          invoiceDate: { gte: startOfMonth }
        },
        _sum: { paidAmount: true }
      }),

      // Total invoices this month
      prisma.salesInvoice.count({
        where: { invoiceDate: { gte: startOfMonth } }
      }),

      // Total purchase invoices this month
      prisma.purchaseInvoice.count({
        where: { invoiceDate: { gte: startOfMonth } }
      })
    ]);

    const revenue = Number(salesRevenue._sum?.paidAmount || 0);
    const expenses = Number(purchaseExpenses._sum?.paidAmount || 0);
    const profit = revenue - expenses;

    // Sales Overview
    const [pendingQuotations, activeOrders, overdueInvoices, customersCount] = await Promise.all([
      prisma.salesQuotation.count({
        where: { status: 'pending' }
      }),
      
      prisma.salesOrder.count({
        where: { status: { in: ['pending', 'confirmed'] } }
      }),

      prisma.salesInvoice.count({
        where: { 
          paymentStatus: { in: ['pending', 'partial'] },
          dueDate: { lt: now }
        }
      }),

      prisma.customer.count({
        where: { isActive: true }
      })
    ]);

    // Procurement Overview
    const [pendingPOs, pendingGRNs, overduePayments, suppliersCount] = await Promise.all([
      prisma.purchaseOrder.count({
        where: { status: { in: ['pending', 'approved'] } }
      }),

      prisma.goodsReceiptNote.count({
        where: { status: 'pending' }
      }),

      prisma.purchaseInvoice.count({
        where: {
          paymentStatus: { in: ['pending', 'partial'] },
          dueDate: { lt: now }
        }
      }),

      prisma.supplier.count({
        where: { isActive: true }
      })
    ]);

    // Inventory Overview
    const [itemsCount, lowStockCount, expiringSoonCount, todayTransactions] = await Promise.all([
      prisma.inventory.count(),
      
      prisma.$queryRaw<{ c: bigint }[]>`
        SELECT COUNT(*) AS c
        FROM Inventory
        WHERE stockAlertLevel > 0 AND stockQty <= stockAlertLevel
      `.then(rows => Number(rows[0]?.c ?? 0)),

      prisma.$queryRaw<{ c: bigint }[]>`
        SELECT COUNT(*) AS c
        FROM Batch
        WHERE expiryDate IS NOT NULL
          AND expireDateAlert > 0
          AND DATEDIFF(expiryDate, NOW()) <= expireDateAlert
          AND isActive = 1
          AND quantityRemaining > 0
      `.then(rows => Number(rows[0]?.c ?? 0)),

      prisma.stockTransaction.count({
        where: { transactionDate: { gte: startOfDay } }
      })
    ]);

    // Calculate total inventory value (sum of stock quantities as a proxy)
    // Note: Actual cost calculation would require purchase price tracking
    const inventoryValueResult = await prisma.inventory.aggregate({
      where: { stockQty: { gt: 0 } },
      _sum: { stockQty: true }
    });
    const inventoryValue = Number(inventoryValueResult._sum?.stockQty || 0);

    // Outstanding balances
    const [receivables, payables] = await Promise.all([
      prisma.salesInvoice.aggregate({
        where: { paymentStatus: { in: ['pending', 'partial'] } },
        _sum: { balanceAmount: true }
      }),
      
      prisma.purchaseInvoice.aggregate({
        where: { paymentStatus: { in: ['pending', 'partial'] } },
        _sum: { balanceAmount: true }
      })
    ]);

    // Top customers by revenue (this month)
    const topCustomers = await prisma.$queryRaw<Array<{
      customerId: number;
      customerName: string;
      totalRevenue: number;
      invoiceCount: number;
    }>>`
      SELECT 
        c.id as customerId,
        c.customerName,
        COALESCE(SUM(si.totalAmount), 0) as totalRevenue,
        COUNT(si.id) as invoiceCount
      FROM Customer c
      LEFT JOIN SalesInvoice si ON c.id = si.customerId 
        AND si.invoiceDate >= ${startOfMonth}
        AND si.status != 'cancelled'
      WHERE c.isActive = 1
      GROUP BY c.id, c.customerName
      ORDER BY totalRevenue DESC
      LIMIT 5
    `;

    // Top suppliers by spend (this month)
    const topSuppliers = await prisma.$queryRaw<Array<{
      supplierId: number;
      supplierName: string;
      totalSpend: number;
      invoiceCount: number;
    }>>`
      SELECT 
        s.id as supplierId,
        s.supplierName,
        COALESCE(SUM(pi.totalAmount), 0) as totalSpend,
        COUNT(pi.id) as invoiceCount
      FROM Supplier s
      LEFT JOIN PurchaseInvoice pi ON s.id = pi.supplierId
        AND pi.invoiceDate >= ${startOfMonth}
        AND pi.status != 'cancelled'
      WHERE s.isActive = 1
      GROUP BY s.id, s.supplierName
      ORDER BY totalSpend DESC
      LIMIT 5
    `;

    // Recent activities across all modules
    const recentActivities = await prisma.$queryRaw<Array<{
      type: string;
      description: string;
      amount: number;
      date: Date;
      module: string;
    }>>`
      SELECT 'sales_invoice' as type, 
             CONCAT('Invoice #', invoiceNumber) as description,
             totalAmount as amount,
             invoiceDate as date,
             'Sales' as module
      FROM SalesInvoice
      WHERE invoiceDate >= DATE_SUB(NOW(), INTERVAL 7 DAYS)
      
      UNION ALL
      
      SELECT 'purchase_order' as type,
             CONCAT('PO #', poNumber) as description,
             totalAmount as amount,
             orderDate as date,
             'Procurement' as module
      FROM PurchaseOrder
      WHERE orderDate >= DATE_SUB(NOW(), INTERVAL 7 DAYS)
      
      UNION ALL
      
      SELECT 'stock_transaction' as type,
             CONCAT(type, ' - ', i.itemName) as description,
             0 as amount,
             transactionDate as date,
             'Inventory' as module
      FROM StockTransaction st
      JOIN Inventory i ON st.itemId = i.id
      WHERE transactionDate >= DATE_SUB(NOW(), INTERVAL 7 DAYS)
      
      ORDER BY date DESC
      LIMIT 10
    `;

    return NextResponse.json({
      financial: {
        revenue,
        expenses,
        profit,
        profitMargin: revenue > 0 ? ((profit / revenue) * 100).toFixed(2) : 0,
        receivables: Number(receivables._sum?.balanceAmount || 0),
        payables: Number(payables._sum?.balanceAmount || 0)
      },
      sales: {
        totalInvoices,
        pendingQuotations,
        activeOrders,
        overdueInvoices,
        customersCount,
        topCustomers: topCustomers.map(c => ({
          ...c,
          totalRevenue: Number(c.totalRevenue),
          invoiceCount: Number(c.invoiceCount)
        }))
      },
      procurement: {
        totalPurchaseInvoices,
        pendingPOs,
        pendingGRNs,
        overduePayments,
        suppliersCount,
        topSuppliers: topSuppliers.map(s => ({
          ...s,
          totalSpend: Number(s.totalSpend),
          invoiceCount: Number(s.invoiceCount)
        }))
      },
      inventory: {
        itemsCount,
        lowStockCount,
        expiringSoonCount,
        todayTransactions,
        inventoryValue
      },
      recentActivities: recentActivities.map(a => ({
        ...a,
        amount: Number(a.amount)
      }))
    });

  } catch (error) {
    console.error("Error fetching ERP dashboard stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard statistics" },
      { status: 500 }
    );
  }
}
