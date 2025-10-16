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

    // Financial Overview - with fallbacks if tables don't exist
    let salesRevenue: any = { _sum: { paidAmount: null } };
    let purchaseExpenses: any = { _sum: { paidAmount: null } };
    let totalInvoices = 0;
    let totalPurchaseInvoices = 0;
    
    try {
      [salesRevenue, purchaseExpenses, totalInvoices, totalPurchaseInvoices] = await Promise.all([
        // Sales Revenue (paid + partial via paymentStatus)
        prisma.salesInvoice.aggregate({
          where: {
            paymentStatus: { in: ['paid', 'partial'] },
            invoiceDate: { gte: startOfMonth }
          },
          _sum: { paidAmount: true }
        }).catch(() => ({ _sum: { paidAmount: null } })),
        
        // Purchase Expenses (paid + partial)
        prisma.purchaseInvoice.aggregate({
          where: {
            paymentStatus: { in: ['paid', 'partial'] },
            invoiceDate: { gte: startOfMonth }
          },
          _sum: { paidAmount: true }
        }).catch(() => ({ _sum: { paidAmount: null } })),

        // Total invoices this month
        prisma.salesInvoice.count({
          where: { invoiceDate: { gte: startOfMonth } }
        }).catch(() => 0),

        // Total purchase invoices this month
        prisma.purchaseInvoice.count({
          where: { invoiceDate: { gte: startOfMonth } }
        }).catch(() => 0)
      ]);
    } catch (error) {
      console.log('Financial tables not available');
    }

    const revenue = Number(salesRevenue._sum?.paidAmount || 0);
    const expenses = Number(purchaseExpenses._sum?.paidAmount || 0);
    const profit = revenue - expenses;

    // Sales Overview - with fallbacks if tables don't exist
    let pendingQuotations = 0, activeOrders = 0, overdueInvoices = 0, customersCount = 0;
    
    try {
      [pendingQuotations, activeOrders, overdueInvoices, customersCount] = await Promise.all([
        prisma.salesQuotation.count({
          where: { status: 'pending' }
        }).catch(() => 0),
        
        prisma.salesOrder.count({
          where: { status: { in: ['pending', 'confirmed'] } }
        }).catch(() => 0),

        prisma.salesInvoice.count({
          where: { 
            paymentStatus: { in: ['pending', 'partial'] },
            dueDate: { lt: now }
          }
        }).catch(() => 0),

        prisma.customer.count({
          where: { isActive: true }
        }).catch(() => 0)
      ]);
    } catch (error) {
      console.log('Some sales tables not available');
    }

    // Procurement Overview - with fallbacks if tables don't exist
    let pendingPOs = 0, pendingGRNs = 0, overduePayments = 0, suppliersCount = 0;
    
    try {
      [pendingPOs, pendingGRNs, overduePayments, suppliersCount] = await Promise.all([
        prisma.purchaseOrder.count({
          where: { status: { in: ['pending', 'approved'] } }
        }).catch(() => 0),

        prisma.goodsReceiptNote.count({
          where: { status: 'pending' }
        }).catch(() => 0),

        prisma.purchaseInvoice.count({
          where: {
            paymentStatus: { in: ['pending', 'partial'] },
            dueDate: { lt: now }
          }
        }).catch(() => 0),

        prisma.supplier.count({
          where: { isActive: true }
        }).catch(() => 0)
      ]);
    } catch (error) {
      console.log('Some procurement tables not available');
    }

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

    // Outstanding balances - with fallbacks if tables don't exist
    let receivables: any = { _sum: { balanceAmount: null } };
    let payables: any = { _sum: { balanceAmount: null } };
    
    try {
      [receivables, payables] = await Promise.all([
        prisma.salesInvoice.aggregate({
          where: { paymentStatus: { in: ['pending', 'partial'] } },
          _sum: { balanceAmount: true }
        }).catch(() => ({ _sum: { balanceAmount: null } })),
        
        prisma.purchaseInvoice.aggregate({
          where: { paymentStatus: { in: ['pending', 'partial'] } },
          _sum: { balanceAmount: true }
        }).catch(() => ({ _sum: { balanceAmount: null } }))
      ]);
    } catch (error) {
      console.log('Invoice tables not available for receivables/payables');
    }

    // Top customers by revenue (this month) - Optional if tables don't exist
    let topCustomers: Array<{
      customerId: number;
      customerName: string;
      totalRevenue: number;
      invoiceCount: number;
    }> = [];
    
    try {
      topCustomers = await prisma.$queryRaw<Array<{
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
    } catch (error) {
      console.log('Customer/SalesInvoice tables not available for topCustomers query');
    }

    // Top suppliers by spend (this month) - Optional if tables don't exist
    let topSuppliers: Array<{
      supplierId: number;
      supplierName: string;
      totalSpend: number;
      invoiceCount: number;
    }> = [];
    
    try {
      topSuppliers = await prisma.$queryRaw<Array<{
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
    } catch (error) {
      console.log('Supplier/PurchaseInvoice tables not available for topSuppliers query');
    }

    // Recent activities across all modules - Optional if tables don't exist
    let recentActivities: Array<{
      type: string;
      description: string;
      amount: number;
      date: Date;
      module: string;
    }> = [];
    
    try {
      recentActivities = await prisma.$queryRaw<Array<{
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
    } catch (error) {
      console.log('ERP tables not available for recentActivities query');
    }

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
