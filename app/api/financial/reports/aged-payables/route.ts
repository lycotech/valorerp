import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/financial/reports/aged-payables - Generate Aged Payables Report
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const asOfDate = searchParams.get("asOfDate") || new Date().toISOString().split("T")[0];
    const supplierId = searchParams.get("supplierId");

    const date = new Date(asOfDate);

    // Get all suppliers or specific supplier
    const supplierWhere: any = { isActive: true };
    if (supplierId) {
      supplierWhere.id = parseInt(supplierId);
    }

    const suppliers = await prisma.supplier.findMany({
      where: supplierWhere,
      orderBy: {
        supplierName: "asc",
      },
    });

    // Get AP account
    const apAccounts = await prisma.account.findMany({
      where: {
        accountType: "liability",
        OR: [
          { accountCode: { startsWith: "2000" } }, // Accounts Payable
          { accountName: { contains: "payable" } },
        ],
      },
    });

    if (apAccounts.length === 0) {
      return NextResponse.json(
        { error: "No Accounts Payable account found. Please create one with code starting with 2000." },
        { status: 404 }
      );
    }

    // Calculate aging for each supplier
    const agingData = await Promise.all(
      suppliers.map(async (supplier) => {
        // Get all AP transactions for this supplier up to the as-of date
        const transactions = await prisma.journalEntryLine.findMany({
          where: {
            supplierId: supplier.id,
            accountId: { in: apAccounts.map((a) => a.id) },
            journalEntry: {
              status: "posted",
              entryDate: { lte: date },
            },
          },
          include: {
            journalEntry: {
              select: {
                entryDate: true,
                entryNumber: true,
                description: true,
                referenceNumber: true,
              },
            },
          },
          orderBy: {
            journalEntry: {
              entryDate: "asc",
            },
          },
        });

        // Calculate balance and aging
        let balance = 0;

        const agingBuckets = {
          current: 0,
          days31to60: 0,
          days61to90: 0,
          days91to120: 0,
          over120: 0,
        };

        const invoiceDetails: any[] = [];

        // Process each transaction
        for (const txn of transactions) {
          const debit = Number(txn.debitAmount);
          const credit = Number(txn.creditAmount);
          const amount = credit - debit; // AP increases with credits

          if (amount !== 0) {
            const daysPastDue = Math.floor(
              (date.getTime() - txn.journalEntry.entryDate.getTime()) / (1000 * 60 * 60 * 24)
            );

            // Determine aging bucket
            let bucket = "current";
            if (daysPastDue > 120) {
              agingBuckets.over120 += amount;
              bucket = "over120";
            } else if (daysPastDue > 90) {
              agingBuckets.days91to120 += amount;
              bucket = "days91to120";
            } else if (daysPastDue > 60) {
              agingBuckets.days61to90 += amount;
              bucket = "days61to90";
            } else if (daysPastDue > 30) {
              agingBuckets.days31to60 += amount;
              bucket = "days31to60";
            } else {
              agingBuckets.current += amount;
            }

            if (amount > 0) {
              // Only show outstanding credits (bills)
              invoiceDetails.push({
                entryNumber: txn.journalEntry.entryNumber,
                entryDate: txn.journalEntry.entryDate,
                description: txn.journalEntry.description,
                reference: txn.journalEntry.referenceNumber,
                amount,
                daysPastDue,
                bucket,
              });
            }

            balance += amount;
          }
        }

        return {
          supplierId: supplier.id,
          supplierCode: supplier.supplierCode,
          supplierName: supplier.supplierName,
          contactPerson: supplier.contactPerson,
          phone: supplier.phone,
          email: supplier.email,
          paymentTerms: supplier.paymentTerms,
          balance,
          aging: agingBuckets,
          invoices: invoiceDetails.filter((inv) => inv.amount > 0),
        };
      })
    );

    // Filter out suppliers with zero balance
    const suppliersWithBalance = agingData.filter((s) => s.balance !== 0);

    // Calculate totals
    const totals = suppliersWithBalance.reduce(
      (acc, supplier) => ({
        totalBalance: acc.totalBalance + supplier.balance,
        current: acc.current + supplier.aging.current,
        days31to60: acc.days31to60 + supplier.aging.days31to60,
        days61to90: acc.days61to90 + supplier.aging.days61to90,
        days91to120: acc.days91to120 + supplier.aging.days91to120,
        over120: acc.over120 + supplier.aging.over120,
      }),
      {
        totalBalance: 0,
        current: 0,
        days31to60: 0,
        days61to90: 0,
        days91to120: 0,
        over120: 0,
      }
    );

    // Sort by balance descending
    suppliersWithBalance.sort((a, b) => b.balance - a.balance);

    const response = {
      asOfDate: asOfDate,
      reportType: "Aged Payables",
      suppliers: suppliersWithBalance,
      totals,
      summary: {
        totalSuppliers: suppliersWithBalance.length,
        percentages: {
          current: totals.totalBalance > 0 ? (totals.current / totals.totalBalance) * 100 : 0,
          days31to60: totals.totalBalance > 0 ? (totals.days31to60 / totals.totalBalance) * 100 : 0,
          days61to90: totals.totalBalance > 0 ? (totals.days61to90 / totals.totalBalance) * 100 : 0,
          days91to120: totals.totalBalance > 0 ? (totals.days91to120 / totals.totalBalance) * 100 : 0,
          over120: totals.totalBalance > 0 ? (totals.over120 / totals.totalBalance) * 100 : 0,
        },
      },
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error generating aged payables report:", error);
    return NextResponse.json(
      { error: "Failed to generate aged payables report" },
      { status: 500 }
    );
  }
}
