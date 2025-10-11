import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/financial/reports/aged-receivables - Generate Aged Receivables Report
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const asOfDate = searchParams.get("asOfDate") || new Date().toISOString().split("T")[0];
    const customerId = searchParams.get("customerId");

    const date = new Date(asOfDate);

    // Get all customers or specific customer
    const customerWhere: any = { isActive: true };
    if (customerId) {
      customerWhere.id = parseInt(customerId);
    }

    const customers = await prisma.customer.findMany({
      where: customerWhere,
      orderBy: {
        customerName: "asc",
      },
    });

    // Get AR account
    const arAccounts = await prisma.account.findMany({
      where: {
        accountType: "asset",
        OR: [
          { accountCode: { startsWith: "1200" } }, // Accounts Receivable
          { accountName: { contains: "receivable" } },
        ],
      },
    });

    if (arAccounts.length === 0) {
      return NextResponse.json(
        { error: "No Accounts Receivable account found. Please create one with code starting with 1200." },
        { status: 404 }
      );
    }

    // Calculate aging for each customer
    const agingData = await Promise.all(
      customers.map(async (customer) => {
        // Get all AR transactions for this customer up to the as-of date
        const transactions = await prisma.journalEntryLine.findMany({
          where: {
            customerId: customer.id,
            accountId: { in: arAccounts.map((a) => a.id) },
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
        const current = 0; // 0-30 days
        const days31to60 = 0;
        const days61to90 = 0;
        const days91to120 = 0;
        const over120 = 0;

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
          const amount = debit - credit; // AR increases with debits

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
              // Only show outstanding debits (invoices)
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
          customerId: customer.id,
          customerCode: customer.customerCode,
          customerName: customer.customerName,
          contactPerson: customer.contactPerson,
          phone: customer.phone,
          email: customer.email,
          creditLimit: customer.creditLimit ? Number(customer.creditLimit) : null,
          balance,
          aging: agingBuckets,
          invoices: invoiceDetails.filter((inv) => inv.amount > 0),
        };
      })
    );

    // Filter out customers with zero balance
    const customersWithBalance = agingData.filter((c) => c.balance !== 0);

    // Calculate totals
    const totals = customersWithBalance.reduce(
      (acc, customer) => ({
        totalBalance: acc.totalBalance + customer.balance,
        current: acc.current + customer.aging.current,
        days31to60: acc.days31to60 + customer.aging.days31to60,
        days61to90: acc.days61to90 + customer.aging.days61to90,
        days91to120: acc.days91to120 + customer.aging.days91to120,
        over120: acc.over120 + customer.aging.over120,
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
    customersWithBalance.sort((a, b) => b.balance - a.balance);

    const response = {
      asOfDate: asOfDate,
      reportType: "Aged Receivables",
      customers: customersWithBalance,
      totals,
      summary: {
        totalCustomers: customersWithBalance.length,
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
    console.error("Error generating aged receivables report:", error);
    return NextResponse.json(
      { error: "Failed to generate aged receivables report" },
      { status: 500 }
    );
  }
}
