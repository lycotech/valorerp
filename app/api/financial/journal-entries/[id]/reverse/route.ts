import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { Decimal } from "@prisma/client/runtime/library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/financial/journal-entries/[id]/reverse - Reverse a posted journal entry
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only certain roles can reverse entries
    if (session.user.role !== "admin" && session.user.role !== "manager") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const entryId = parseInt(id);

    if (isNaN(entryId)) {
      return NextResponse.json({ error: "Invalid entry ID" }, { status: 400 });
    }

    const data = await req.json();
    const reversalDate = data.reversalDate ? new Date(data.reversalDate) : new Date();
    const reversalReason = data.reason || "Reversal entry";

    // Get the journal entry to reverse
    const entry = await prisma.journalEntry.findUnique({
      where: { id: entryId },
      include: {
        lines: {
          include: {
            account: true,
          },
        },
        fiscalPeriod: true,
        reversedEntries: true,
      },
    });

    if (!entry) {
      return NextResponse.json({ error: "Journal entry not found" }, { status: 404 });
    }

    // Validate status - only posted entries can be reversed
    if (entry.status !== "posted") {
      return NextResponse.json(
        { error: "Only posted entries can be reversed" },
        { status: 400 }
      );
    }

    // Check if already reversed
    if (entry.reversedEntries && entry.reversedEntries.length > 0) {
      return NextResponse.json(
        { error: "Entry has already been reversed" },
        { status: 400 }
      );
    }

    // Determine fiscal period for reversal date
    const reversalPeriod = await prisma.fiscalPeriod.findFirst({
      where: {
        startDate: { lte: reversalDate },
        endDate: { gte: reversalDate },
        status: "open",
      },
    });

    if (!reversalPeriod) {
      return NextResponse.json(
        { error: "No open fiscal period found for reversal date" },
        { status: 400 }
      );
    }

    // Generate reversal entry number
    const dateStr = reversalDate.toISOString().split("T")[0].replace(/-/g, "");
    const lastEntry = await prisma.journalEntry.findFirst({
      where: {
        entryNumber: {
          startsWith: `JE-${dateStr}`,
        },
      },
      orderBy: {
        entryNumber: "desc",
      },
    });

    let sequence = 1;
    if (lastEntry) {
      const lastSequence = parseInt(lastEntry.entryNumber.split("-")[2]);
      sequence = lastSequence + 1;
    }

    const reversalEntryNumber = `JE-${dateStr}-${sequence.toString().padStart(6, "0")}`;

    // Use transaction to create reversal entry and update accounts
    const result = await prisma.$transaction(async (tx) => {
      // Create reversal journal entry with swapped debits/credits
      const reversalEntry = await tx.journalEntry.create({
        data: {
          entryNumber: reversalEntryNumber,
          entryDate: reversalDate,
          fiscalYearId: reversalPeriod.fiscalYearId,
          fiscalPeriodId: reversalPeriod.id,
          description: `REVERSAL: ${entry.description}`,
          referenceNumber: `REV-${entry.entryNumber}`,
          sourceModule: entry.sourceModule,
          sourceDocumentId: entry.sourceDocumentId,
          totalDebit: entry.totalCredit, // Swapped
          totalCredit: entry.totalDebit, // Swapped
          status: "posted",
          reversingEntryId: entry.id,
          createdBy: session.user.id,
          postedBy: session.user.id,
          postedAt: new Date(),
          lines: {
            create: entry.lines.map((line: any, index: number) => ({
              lineNumber: index + 1,
              accountId: line.accountId,
              description: `REVERSAL: ${line.description || reversalReason}`,
              debitAmount: line.creditAmount, // Swapped
              creditAmount: line.debitAmount, // Swapped
              customerId: line.customerId,
              supplierId: line.supplierId,
            })),
          },
        },
        include: {
          lines: {
            include: {
              account: true,
            },
          },
        },
      });

      // Get current balance for each account
      const accountBalances = new Map<number, Decimal>();
      
      for (const line of reversalEntry.lines) {
        if (!accountBalances.has(line.accountId)) {
          const account = await tx.account.findUnique({
            where: { id: line.accountId },
          });
          if (account) {
            accountBalances.set(line.accountId, new Decimal(account.currentBalance));
          }
        }
      }

      // Post reversal lines to general ledger
      for (const line of reversalEntry.lines) {
        const currentBalance = accountBalances.get(line.accountId) || new Decimal(0);
        
        let newBalance = new Decimal(currentBalance);
        const debit = new Decimal(line.debitAmount);
        const credit = new Decimal(line.creditAmount);

        if (
          line.account.accountType === "asset" ||
          line.account.accountType === "expense" ||
          line.account.accountType === "cost_of_goods_sold"
        ) {
          newBalance = newBalance.plus(debit).minus(credit);
        } else {
          newBalance = newBalance.plus(credit).minus(debit);
        }

        await tx.generalLedger.create({
          data: {
            journalEntryId: reversalEntry.id,
            accountId: line.accountId,
            entryDate: reversalDate,
            fiscalYearId: reversalPeriod.fiscalYearId,
            fiscalPeriodId: reversalPeriod.id,
            description: line.description || "",
            debitAmount: debit,
            creditAmount: credit,
            runningBalance: newBalance,
            referenceNumber: `REV-${entry.entryNumber}`,
          },
        });

        await tx.account.update({
          where: { id: line.accountId },
          data: { currentBalance: newBalance },
        });

        accountBalances.set(line.accountId, newBalance);
      }

      // Mark original entry as reversed
      const updatedOriginal = await tx.journalEntry.update({
        where: { id: entryId },
        data: {
          status: "reversed",
        },
      });

      return { reversalEntry, originalEntry: updatedOriginal };
    });

    return NextResponse.json({
      success: true,
      reversalEntry: result.reversalEntry,
      originalEntry: result.originalEntry,
      message: "Journal entry reversed successfully",
    });
  } catch (error) {
    console.error("Error reversing journal entry:", error);
    return NextResponse.json(
      { error: "Failed to reverse journal entry" },
      { status: 500 }
    );
  }
}