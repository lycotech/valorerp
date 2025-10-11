import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { Decimal } from "@prisma/client/runtime/library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/financial/reports/cash-flow - Generate Cash Flow Statement (Indirect Method)
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: "Start date and end date are required" },
        { status: 400 }
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const where: any = {
      entryDate: {
        gte: start,
        lte: end,
      },
    };

    // Get cash/bank accounts
    const cashAccounts = await prisma.account.findMany({
      where: {
        accountType: "asset",
        accountSubType: "current_asset",
        OR: [
          { accountCode: { startsWith: "1000" } }, // Cash
          { accountCode: { startsWith: "1010" } }, // Petty Cash
          { accountCode: { startsWith: "1020" } }, // Bank
          { accountName: { contains: "cash" } },
          { accountName: { contains: "bank" } },
        ],
      },
    });

    // Calculate net income from P&L
    const revenueAccounts = await prisma.account.findMany({
      where: { accountType: "revenue", isActive: true },
    });

    const expenseAccounts = await prisma.account.findMany({
      where: { accountType: "expense", isActive: true },
    });

    const cogsAccounts = await prisma.account.findMany({
      where: { accountType: "cost_of_goods_sold", isActive: true },
    });

    // Calculate net income
    const revenueAmounts = await Promise.all(
      revenueAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: { ...where, accountId: account.id },
          _sum: { debitAmount: true, creditAmount: true },
        });
        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        return credit.minus(debit).toNumber();
      })
    );

    const cogsAmounts = await Promise.all(
      cogsAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: { ...where, accountId: account.id },
          _sum: { debitAmount: true, creditAmount: true },
        });
        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        return debit.minus(credit).toNumber();
      })
    );

    const expenseAmounts = await Promise.all(
      expenseAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: { ...where, accountId: account.id },
          _sum: { debitAmount: true, creditAmount: true },
        });
        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        return debit.minus(credit).toNumber();
      })
    );

    const totalRevenue = revenueAmounts.reduce((sum, amt) => sum + amt, 0);
    const totalCOGS = cogsAmounts.reduce((sum, amt) => sum + amt, 0);
    const totalExpenses = expenseAmounts.reduce((sum, amt) => sum + amt, 0);
    const netIncome = totalRevenue - totalCOGS - totalExpenses;

    // Get changes in current assets and liabilities (working capital)
    const currentAssetAccounts = await prisma.account.findMany({
      where: {
        accountType: "asset",
        accountSubType: "current_asset",
        isActive: true,
        // Exclude cash accounts as they're calculated separately
        id: { notIn: cashAccounts.map((a) => a.id) },
      },
    });

    const currentLiabilityAccounts = await prisma.account.findMany({
      where: {
        accountType: "liability",
        accountSubType: "current_liability",
        isActive: true,
      },
    });

    // Calculate changes in current assets (excluding cash)
    const currentAssetChanges = await Promise.all(
      currentAssetAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: { ...where, accountId: account.id },
          _sum: { debitAmount: true, creditAmount: true },
        });
        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        const change = debit.minus(credit).toNumber();

        return {
          accountCode: account.accountCode,
          accountName: account.accountName,
          change: -change, // Increase in assets = use of cash (negative)
        };
      })
    );

    // Calculate changes in current liabilities
    const currentLiabilityChanges = await Promise.all(
      currentLiabilityAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: { ...where, accountId: account.id },
          _sum: { debitAmount: true, creditAmount: true },
        });
        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        const change = credit.minus(debit).toNumber();

        return {
          accountCode: account.accountCode,
          accountName: account.accountName,
          change: change, // Increase in liabilities = source of cash (positive)
        };
      })
    );

    // Operating Activities
    const totalCurrentAssetChanges = currentAssetChanges.reduce(
      (sum, item) => sum + item.change,
      0
    );
    const totalCurrentLiabilityChanges = currentLiabilityChanges.reduce(
      (sum, item) => sum + item.change,
      0
    );

    const cashFromOperations =
      netIncome + totalCurrentAssetChanges + totalCurrentLiabilityChanges;

    // Investing Activities (Fixed Assets)
    const fixedAssetAccounts = await prisma.account.findMany({
      where: {
        accountType: "asset",
        accountSubType: "fixed_asset",
        isActive: true,
      },
    });

    const investingActivities = await Promise.all(
      fixedAssetAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: { ...where, accountId: account.id },
          _sum: { debitAmount: true, creditAmount: true },
        });
        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        const change = debit.minus(credit).toNumber();

        return {
          accountCode: account.accountCode,
          accountName: account.accountName,
          change: -change, // Purchase of assets = use of cash (negative)
        };
      })
    );

    const cashFromInvesting = investingActivities.reduce(
      (sum, item) => sum + item.change,
      0
    );

    // Financing Activities (Long-term Liabilities and Equity)
    const longTermLiabilityAccounts = await prisma.account.findMany({
      where: {
        accountType: "liability",
        accountSubType: "long_term_liability",
        isActive: true,
      },
    });

    const equityAccounts = await prisma.account.findMany({
      where: {
        accountType: "equity",
        isActive: true,
      },
    });

    const financingFromLiabilities = await Promise.all(
      longTermLiabilityAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: { ...where, accountId: account.id },
          _sum: { debitAmount: true, creditAmount: true },
        });
        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        const change = credit.minus(debit).toNumber();

        return {
          accountCode: account.accountCode,
          accountName: account.accountName,
          change: change, // Increase in long-term debt = source of cash
        };
      })
    );

    const financingFromEquity = await Promise.all(
      equityAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: { ...where, accountId: account.id },
          _sum: { debitAmount: true, creditAmount: true },
        });
        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        const change = credit.minus(debit).toNumber();

        return {
          accountCode: account.accountCode,
          accountName: account.accountName,
          change: change, // Increase in equity = source of cash
        };
      })
    );

    const cashFromFinancing =
      financingFromLiabilities.reduce((sum, item) => sum + item.change, 0) +
      financingFromEquity.reduce((sum, item) => sum + item.change, 0);

    // Net change in cash
    const netCashChange = cashFromOperations + cashFromInvesting + cashFromFinancing;

    // Calculate opening and closing cash balances
    const openingCashBalances = await Promise.all(
      cashAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: {
            accountId: account.id,
            entryDate: { lt: start },
          },
          _sum: { debitAmount: true, creditAmount: true },
        });
        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        return debit.minus(credit).toNumber();
      })
    );

    const openingCash = openingCashBalances.reduce((sum, amt) => sum + amt, 0);
    const closingCash = openingCash + netCashChange;

    const response = {
      period: {
        startDate: startDate,
        endDate: endDate,
      },
      operatingActivities: {
        netIncome,
        adjustments: {
          currentAssets: {
            items: currentAssetChanges.filter((c) => c.change !== 0),
            total: totalCurrentAssetChanges,
          },
          currentLiabilities: {
            items: currentLiabilityChanges.filter((c) => c.change !== 0),
            total: totalCurrentLiabilityChanges,
          },
        },
        netCashFromOperations: cashFromOperations,
      },
      investingActivities: {
        items: investingActivities.filter((i) => i.change !== 0),
        netCashFromInvesting: cashFromInvesting,
      },
      financingActivities: {
        liabilities: {
          items: financingFromLiabilities.filter((f) => f.change !== 0),
          total: financingFromLiabilities.reduce((sum, item) => sum + item.change, 0),
        },
        equity: {
          items: financingFromEquity.filter((f) => f.change !== 0),
          total: financingFromEquity.reduce((sum, item) => sum + item.change, 0),
        },
        netCashFromFinancing: cashFromFinancing,
      },
      summary: {
        openingCash,
        netCashChange,
        closingCash,
        cashAccounts: cashAccounts.map((a) => ({
          accountCode: a.accountCode,
          accountName: a.accountName,
        })),
      },
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error generating cash flow statement:", error);
    return NextResponse.json(
      { error: "Failed to generate cash flow statement" },
      { status: 500 }
    );
  }
}
