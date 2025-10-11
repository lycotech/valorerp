import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/financial/general-ledger/trial-balance - Get trial balance
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const asOfDate = searchParams.get("asOfDate");
    const fiscalPeriodId = searchParams.get("fiscalPeriodId");

    const where: any = {};

    if (asOfDate) {
      where.entryDate = {
        lte: new Date(asOfDate),
      };
    }

    if (fiscalPeriodId) {
      where.fiscalPeriodId = parseInt(fiscalPeriodId);
    }

    // Get all accounts with their balances
    const accounts = await prisma.account.findMany({
      where: {
        isActive: true,
      },
      include: {
        parentAccount: {
          select: {
            id: true,
            accountCode: true,
            accountName: true,
          },
        },
      },
      orderBy: [
        { accountType: "asc" },
        { accountCode: "asc" },
      ],
    });

    // Calculate balance for each account based on GL entries
    const trialBalance = await Promise.all(
      accounts.map(async (account) => {
        const ledgerWhere = {
          ...where,
          accountId: account.id,
        };

        const totals = await prisma.generalLedger.aggregate({
          where: ledgerWhere,
          _sum: {
            debitAmount: true,
            creditAmount: true,
          },
        });

        const totalDebit = totals._sum.debitAmount || 0;
        const totalCredit = totals._sum.creditAmount || 0;

        // Calculate balance based on account type
        let balance = 0;
        if (
          account.accountType === "asset" ||
          account.accountType === "expense" ||
          account.accountType === "cost_of_goods_sold"
        ) {
          // Debit balance accounts
          balance = Number(totalDebit) - Number(totalCredit);
        } else {
          // Credit balance accounts (liability, equity, revenue)
          balance = Number(totalCredit) - Number(totalDebit);
        }

        return {
          accountId: account.id,
          accountCode: account.accountCode,
          accountName: account.accountName,
          accountType: account.accountType,
          accountSubType: account.accountSubType,
          parentAccount: account.parentAccount,
          level: account.level,
          totalDebit,
          totalCredit,
          balance,
        };
      })
    );

    // Filter out accounts with zero balance if requested
    const includeZeroBalance = searchParams.get("includeZeroBalance") === "true";
    const filteredBalance = includeZeroBalance
      ? trialBalance
      : trialBalance.filter((acc) => acc.balance !== 0);

    // Calculate totals
    const grandTotals = filteredBalance.reduce(
      (acc, curr) => ({
        totalDebit: acc.totalDebit + Number(curr.totalDebit),
        totalCredit: acc.totalCredit + Number(curr.totalCredit),
        totalDebitBalance: acc.totalDebitBalance + (curr.balance > 0 ? curr.balance : 0),
        totalCreditBalance: acc.totalCreditBalance + (curr.balance < 0 ? Math.abs(curr.balance) : 0),
      }),
      {
        totalDebit: 0,
        totalCredit: 0,
        totalDebitBalance: 0,
        totalCreditBalance: 0,
      }
    );

    return NextResponse.json({
      trialBalance: filteredBalance,
      totals: grandTotals,
      asOfDate: asOfDate || new Date().toISOString().split("T")[0],
    });
  } catch (error) {
    console.error("Error generating trial balance:", error);
    return NextResponse.json(
      { error: "Failed to generate trial balance" },
      { status: 500 }
    );
  }
}