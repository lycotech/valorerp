import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { Decimal } from "@prisma/client/runtime/library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/financial/journal-entries/[id]/post - Post a journal entry to general ledger
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const entryId = parseInt(id);

    if (isNaN(entryId)) {
      return NextResponse.json({ error: "Invalid entry ID" }, { status: 400 });
    }

    // Get the journal entry
    const entry = await prisma.journalEntry.findUnique({
      where: { id: entryId },
      include: {
        lines: {
          include: {
            account: true,
          },
        },
        fiscalPeriod: true,
      },
    });

    if (!entry) {
      return NextResponse.json({ error: "Journal entry not found" }, { status: 404 });
    }

    // Validate status
    if (entry.status !== "draft" && entry.status !== "approved") {
      return NextResponse.json(
        { error: "Only draft or approved entries can be posted" },
        { status: 400 }
      );
    }

    // Validate fiscal period is open
    if (entry.fiscalPeriod.status !== "open") {
      return NextResponse.json(
        { error: "Cannot post to a closed fiscal period" },
        { status: 400 }
      );
    }

    // Use transaction to post to general ledger and update accounts
    const result = await prisma.$transaction(async (tx) => {
      // Get current balance for each account before posting
      const accountBalances = new Map<number, Decimal>();
      
      for (const line of entry.lines) {
        if (!accountBalances.has(line.accountId)) {
          const account = await tx.account.findUnique({
            where: { id: line.accountId },
          });
          if (account) {
            accountBalances.set(line.accountId, new Decimal(account.currentBalance));
          }
        }
      }

      // Post each line to general ledger with running balance
      for (const line of entry.lines) {
        const currentBalance = accountBalances.get(line.accountId) || new Decimal(0);
        
        // Calculate new balance based on account type
        let newBalance = new Decimal(currentBalance);
        const debit = new Decimal(line.debitAmount);
        const credit = new Decimal(line.creditAmount);

        // Debit increases: Asset, Expense, COGS
        // Credit increases: Liability, Equity, Revenue
        if (
          line.account.accountType === "asset" ||
          line.account.accountType === "expense" ||
          line.account.accountType === "cost_of_goods_sold"
        ) {
          newBalance = newBalance.plus(debit).minus(credit);
        } else {
          newBalance = newBalance.plus(credit).minus(debit);
        }

        // Create general ledger entry
        await tx.generalLedger.create({
          data: {
            journalEntryId: entry.id,
            accountId: line.accountId,
            entryDate: entry.entryDate,
            fiscalYearId: entry.fiscalYearId,
            fiscalPeriodId: entry.fiscalPeriodId,
            description: line.description || entry.description,
            debitAmount: debit,
            creditAmount: credit,
            runningBalance: newBalance,
            referenceNumber: entry.referenceNumber,
          },
        });

        // Update account balance
        await tx.account.update({
          where: { id: line.accountId },
          data: { currentBalance: newBalance },
        });

        // Update map for next line
        accountBalances.set(line.accountId, newBalance);
      }

      // Update journal entry status
      const updatedEntry = await tx.journalEntry.update({
        where: { id: entryId },
        data: {
          status: "posted",
          postedAt: new Date(),
          postedBy: session.user.id,
        },
        include: {
          lines: {
            include: {
              account: {
                select: {
                  id: true,
                  accountCode: true,
                  accountName: true,
                },
              },
            },
          },
          poster: {
            select: {
              id: true,
              username: true,
            },
          },
        },
      });

      return updatedEntry;
    });

    return NextResponse.json({
      success: true,
      entry: result,
      message: "Journal entry posted successfully",
    });
  } catch (error) {
    console.error("Error posting journal entry:", error);
    return NextResponse.json(
      { error: "Failed to post journal entry" },
      { status: 500 }
    );
  }
}