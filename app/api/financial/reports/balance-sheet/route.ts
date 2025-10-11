import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { Decimal } from "@prisma/client/runtime/library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/financial/reports/balance-sheet - Generate Balance Sheet
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const asOfDate = searchParams.get("asOfDate");

    if (!asOfDate) {
      return NextResponse.json(
        { error: "As of date is required" },
        { status: 400 }
      );
    }

    const date = new Date(asOfDate);

    // Build where clause for entries up to the as-of date
    const where: any = {
      entryDate: {
        lte: date,
      },
    };

    // Get all asset accounts
    const assetAccounts = await prisma.account.findMany({
      where: {
        accountType: "asset",
        isActive: true,
      },
      orderBy: {
        accountCode: "asc",
      },
    });

    // Get all liability accounts
    const liabilityAccounts = await prisma.account.findMany({
      where: {
        accountType: "liability",
        isActive: true,
      },
      orderBy: {
        accountCode: "asc",
      },
    });

    // Get all equity accounts
    const equityAccounts = await prisma.account.findMany({
      where: {
        accountType: "equity",
        isActive: true,
      },
      orderBy: {
        accountCode: "asc",
      },
    });

    // Calculate asset balances
    const assetData = await Promise.all(
      assetAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: {
            ...where,
            accountId: account.id,
          },
          _sum: {
            debitAmount: true,
            creditAmount: true,
          },
        });

        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        const balance = debit.minus(credit); // Assets increase with debits

        return {
          accountId: account.id,
          accountCode: account.accountCode,
          accountName: account.accountName,
          accountSubType: account.accountSubType,
          balance: balance.toNumber(),
        };
      })
    );

    // Calculate liability balances
    const liabilityData = await Promise.all(
      liabilityAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: {
            ...where,
            accountId: account.id,
          },
          _sum: {
            debitAmount: true,
            creditAmount: true,
          },
        });

        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        const balance = credit.minus(debit); // Liabilities increase with credits

        return {
          accountId: account.id,
          accountCode: account.accountCode,
          accountName: account.accountName,
          accountSubType: account.accountSubType,
          balance: balance.toNumber(),
        };
      })
    );

    // Calculate equity balances
    const equityData = await Promise.all(
      equityAccounts.map(async (account) => {
        const totals = await prisma.generalLedger.aggregate({
          where: {
            ...where,
            accountId: account.id,
          },
          _sum: {
            debitAmount: true,
            creditAmount: true,
          },
        });

        const debit = new Decimal(totals._sum.debitAmount || 0);
        const credit = new Decimal(totals._sum.creditAmount || 0);
        const balance = credit.minus(debit); // Equity increases with credits

        return {
          accountId: account.id,
          accountCode: account.accountCode,
          accountName: account.accountName,
          accountSubType: account.accountSubType,
          balance: balance.toNumber(),
        };
      })
    );

    // Calculate net income/loss for the period
    // Get all revenue accounts
    const revenueAccounts = await prisma.account.findMany({
      where: { accountType: "revenue", isActive: true },
    });

    const expenseAccounts = await prisma.account.findMany({
      where: { accountType: "expense", isActive: true },
    });

    const cogsAccounts = await prisma.account.findMany({
      where: { accountType: "cost_of_goods_sold", isActive: true },
    });

    // Calculate revenue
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

    // Calculate COGS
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

    // Calculate expenses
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

    // Group assets by sub-type
    const currentAssets = assetData.filter(
      (a) => a.accountSubType === "current_asset" && a.balance !== 0
    );
    const fixedAssets = assetData.filter(
      (a) => a.accountSubType === "fixed_asset" && a.balance !== 0
    );
    const otherAssets = assetData.filter(
      (a) => a.accountSubType === "other_asset" && a.balance !== 0
    );

    const totalCurrentAssets = currentAssets.reduce((sum, item) => sum + item.balance, 0);
    const totalFixedAssets = fixedAssets.reduce((sum, item) => sum + item.balance, 0);
    const totalOtherAssets = otherAssets.reduce((sum, item) => sum + item.balance, 0);
    const totalAssets = totalCurrentAssets + totalFixedAssets + totalOtherAssets;

    // Group liabilities by sub-type
    const currentLiabilities = liabilityData.filter(
      (l) => l.accountSubType === "current_liability" && l.balance !== 0
    );
    const longTermLiabilities = liabilityData.filter(
      (l) => l.accountSubType === "long_term_liability" && l.balance !== 0
    );

    const totalCurrentLiabilities = currentLiabilities.reduce(
      (sum, item) => sum + item.balance,
      0
    );
    const totalLongTermLiabilities = longTermLiabilities.reduce(
      (sum, item) => sum + item.balance,
      0
    );
    const totalLiabilities = totalCurrentLiabilities + totalLongTermLiabilities;

    // Group equity by sub-type
    const ownersEquity = equityData.filter(
      (e) => e.accountSubType === "owner_equity" && e.balance !== 0
    );
    const retainedEarnings = equityData.filter(
      (e) => e.accountSubType === "retained_earnings" && e.balance !== 0
    );

    const totalOwnersEquity = ownersEquity.reduce((sum, item) => sum + item.balance, 0);
    const totalRetainedEarnings = retainedEarnings.reduce(
      (sum, item) => sum + item.balance,
      0
    );
    const totalEquity = totalOwnersEquity + totalRetainedEarnings + netIncome;

    const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;

    // Calculate working capital and ratios
    const workingCapital = totalCurrentAssets - totalCurrentLiabilities;
    const currentRatio =
      totalCurrentLiabilities > 0 ? totalCurrentAssets / totalCurrentLiabilities : 0;
    const debtToEquityRatio = totalEquity > 0 ? totalLiabilities / totalEquity : 0;

    const response = {
      asOfDate: asOfDate,
      assets: {
        current: {
          items: currentAssets,
          total: totalCurrentAssets,
        },
        fixed: {
          items: fixedAssets,
          total: totalFixedAssets,
        },
        other: {
          items: otherAssets,
          total: totalOtherAssets,
        },
        total: totalAssets,
      },
      liabilities: {
        current: {
          items: currentLiabilities,
          total: totalCurrentLiabilities,
        },
        longTerm: {
          items: longTermLiabilities,
          total: totalLongTermLiabilities,
        },
        total: totalLiabilities,
      },
      equity: {
        ownersEquity: {
          items: ownersEquity,
          total: totalOwnersEquity,
        },
        retainedEarnings: {
          items: retainedEarnings,
          total: totalRetainedEarnings,
        },
        netIncome: {
          amount: netIncome,
          description: "Current period net income",
        },
        total: totalEquity,
      },
      totals: {
        totalAssets,
        totalLiabilitiesAndEquity,
        difference: totalAssets - totalLiabilitiesAndEquity,
        isBalanced: Math.abs(totalAssets - totalLiabilitiesAndEquity) < 0.01,
      },
      ratios: {
        workingCapital,
        currentRatio,
        debtToEquityRatio,
      },
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error generating balance sheet:", error);
    return NextResponse.json(
      { error: "Failed to generate balance sheet" },
      { status: 500 }
    );
  }
}
