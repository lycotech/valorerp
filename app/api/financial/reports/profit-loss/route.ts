import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { Decimal } from "@prisma/client/runtime/library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/financial/reports/profit-loss - Generate Profit & Loss Statement
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const fiscalPeriodId = searchParams.get("fiscalPeriodId");
    const compareWithPrevious = searchParams.get("compareWithPrevious") === "true";

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: "Start date and end date are required" },
        { status: 400 }
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    // Build where clause for current period
    const currentWhere: any = {
      entryDate: {
        gte: start,
        lte: end,
      },
    };

    if (fiscalPeriodId) {
      currentWhere.fiscalPeriodId = parseInt(fiscalPeriodId);
    }

    // Get all revenue accounts
    const revenueAccounts = await prisma.account.findMany({
      where: {
        accountType: "revenue",
        isActive: true,
      },
      orderBy: {
        accountCode: "asc",
      },
    });

    // Get all expense accounts
    const expenseAccounts = await prisma.account.findMany({
      where: {
        accountType: "expense",
        isActive: true,
      },
      orderBy: {
        accountCode: "asc",
      },
    });

    // Get all COGS accounts
    const cogsAccounts = await prisma.account.findMany({
      where: {
        accountType: "cost_of_goods_sold",
        isActive: true,
      },
      orderBy: {
        accountCode: "asc",
      },
    });

    // Calculate revenue for current period
    const revenueData = await Promise.all(
      revenueAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: {
            ...currentWhere,
            accountId: account.id,
          },
          _sum: {
            debitAmount: true,
            creditAmount: true,
          },
        });

        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        const amount = credit.minus(debit); // Revenue increases with credits

        return {
          accountId: account.id,
          accountCode: account.accountCode,
          accountName: account.accountName,
          accountSubType: account.accountSubType,
          amount: amount.toNumber(),
        };
      })
    );

    // Calculate COGS for current period
    const cogsData = await Promise.all(
      cogsAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: {
            ...currentWhere,
            accountId: account.id,
          },
          _sum: {
            debitAmount: true,
            creditAmount: true,
          },
        });

        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        const amount = debit.minus(credit); // COGS increases with debits

        return {
          accountId: account.id,
          accountCode: account.accountCode,
          accountName: account.accountName,
          accountSubType: account.accountSubType,
          amount: amount.toNumber(),
        };
      })
    );

    // Calculate expenses for current period
    const expenseData = await Promise.all(
      expenseAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: {
            ...currentWhere,
            accountId: account.id,
          },
          _sum: {
            debitAmount: true,
            creditAmount: true,
          },
        });

        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        const amount = debit.minus(credit); // Expenses increase with debits

        return {
          accountId: account.id,
          accountCode: account.accountCode,
          accountName: account.accountName,
          accountSubType: account.accountSubType,
          amount: amount.toNumber(),
        };
      })
    );

    // Calculate totals
    const totalRevenue = revenueData.reduce((sum, item) => sum + item.amount, 0);
    const totalCOGS = cogsData.reduce((sum, item) => sum + item.amount, 0);
    const grossProfit = totalRevenue - totalCOGS;
    const grossProfitMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

    // Group expenses by sub-type
    const operatingExpenses = expenseData.filter(
      (e) => e.accountSubType === "operating_expense"
    );
    const administrativeExpenses: typeof expenseData = []; // No administrative_expense in AccountSubType enum
    const financialExpenses = expenseData.filter(
      (e) => e.accountSubType === "financial_expense"
    );

    const totalOperatingExpenses = operatingExpenses.reduce(
      (sum, item) => sum + item.amount,
      0
    );
    const totalAdministrativeExpenses = administrativeExpenses.reduce(
      (sum, item) => sum + item.amount,
      0
    );
    const totalFinancialExpenses = financialExpenses.reduce(
      (sum, item) => sum + item.amount,
      0
    );
    const totalExpenses =
      totalOperatingExpenses + totalAdministrativeExpenses + totalFinancialExpenses;

    const operatingProfit = grossProfit - totalOperatingExpenses - totalAdministrativeExpenses;
    const netProfitBeforeTax = operatingProfit - totalFinancialExpenses;
    const netProfit = netProfitBeforeTax; // Tax calculation can be added later
    const netProfitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

    // Prepare response
    const response: any = {
      period: {
        startDate: startDate,
        endDate: endDate,
      },
      revenue: {
        items: revenueData.filter((r) => r.amount !== 0),
        total: totalRevenue,
      },
      costOfGoodsSold: {
        items: cogsData.filter((c) => c.amount !== 0),
        total: totalCOGS,
      },
      grossProfit: {
        amount: grossProfit,
        margin: grossProfitMargin,
      },
      expenses: {
        operating: {
          items: operatingExpenses.filter((e) => e.amount !== 0),
          total: totalOperatingExpenses,
        },
        administrative: {
          items: administrativeExpenses.filter((e) => e.amount !== 0),
          total: totalAdministrativeExpenses,
        },
        financial: {
          items: financialExpenses.filter((e) => e.amount !== 0),
          total: totalFinancialExpenses,
        },
        total: totalExpenses,
      },
      operatingProfit: {
        amount: operatingProfit,
        margin: totalRevenue > 0 ? (operatingProfit / totalRevenue) * 100 : 0,
      },
      netProfitBeforeTax: {
        amount: netProfitBeforeTax,
        margin: totalRevenue > 0 ? (netProfitBeforeTax / totalRevenue) * 100 : 0,
      },
      netProfit: {
        amount: netProfit,
        margin: netProfitMargin,
      },
    };

    // If comparison requested, calculate previous period
    if (compareWithPrevious) {
      const periodLength = end.getTime() - start.getTime();
      const previousStart = new Date(start.getTime() - periodLength);
      const previousEnd = new Date(start.getTime() - 1);

      const previousWhere: any = {
        entryDate: {
          gte: previousStart,
          lte: previousEnd,
        },
      };

      // Calculate previous period totals (simplified)
      const previousRevenue = await Promise.all(
        revenueAccounts.map(async (account) => {
          const totals = await prisma.generalLedger.aggregate({
            where: { ...previousWhere, accountId: account.id },
            _sum: { debitAmount: true, creditAmount: true },
          });
          const debit = new Decimal(totals._sum.debitAmount || 0);
          const credit = new Decimal(totals._sum.creditAmount || 0);
          return credit.minus(debit).toNumber();
        })
      );

      const previousCOGS = await Promise.all(
        cogsAccounts.map(async (account) => {
          const totals = await prisma.generalLedger.aggregate({
            where: { ...previousWhere, accountId: account.id },
            _sum: { debitAmount: true, creditAmount: true },
          });
          const debit = new Decimal(totals._sum.debitAmount || 0);
          const credit = new Decimal(totals._sum.creditAmount || 0);
          return debit.minus(credit).toNumber();
        })
      );

      const previousExpenseAmounts = await Promise.all(
        expenseAccounts.map(async (account) => {
          const totals = await prisma.generalLedger.aggregate({
            where: { ...previousWhere, accountId: account.id },
            _sum: { debitAmount: true, creditAmount: true },
          });
          const debit = new Decimal(totals._sum.debitAmount || 0);
          const credit = new Decimal(totals._sum.creditAmount || 0);
          return debit.minus(credit).toNumber();
        })
      );

      const prevTotalRevenue = previousRevenue.reduce((sum, amt) => sum + amt, 0);
      const prevTotalCOGS = previousCOGS.reduce((sum, amt) => sum + amt, 0);
      const prevTotalExpenses = previousExpenseAmounts.reduce((sum, amt) => sum + amt, 0);
      const prevGrossProfit = prevTotalRevenue - prevTotalCOGS;
      const prevNetProfit = prevGrossProfit - prevTotalExpenses;

      response.comparison = {
        previousPeriod: {
          startDate: previousStart.toISOString().split("T")[0],
          endDate: previousEnd.toISOString().split("T")[0],
        },
        revenue: {
          current: totalRevenue,
          previous: prevTotalRevenue,
          change: totalRevenue - prevTotalRevenue,
          changePercent:
            prevTotalRevenue > 0
              ? ((totalRevenue - prevTotalRevenue) / prevTotalRevenue) * 100
              : 0,
        },
        grossProfit: {
          current: grossProfit,
          previous: prevGrossProfit,
          change: grossProfit - prevGrossProfit,
          changePercent:
            prevGrossProfit > 0
              ? ((grossProfit - prevGrossProfit) / prevGrossProfit) * 100
              : 0,
        },
        netProfit: {
          current: netProfit,
          previous: prevNetProfit,
          change: netProfit - prevNetProfit,
          changePercent:
            prevNetProfit > 0 ? ((netProfit - prevNetProfit) / prevNetProfit) * 100 : 0,
        },
      };
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error generating P&L statement:", error);
    return NextResponse.json(
      { error: "Failed to generate P&L statement" },
      { status: 500 }
    );
  }
}
