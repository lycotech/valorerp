import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get a single journal entry by ID
export async function GET(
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

    const entry = await prisma.journalEntry.findUnique({
      where: { id: entryId },
      include: {
        lines: {
          include: {
            account: {
              select: {
                id: true,
                accountCode: true,
                accountName: true,
                accountType: true,
              },
            },
            customer: {
              select: {
                id: true,
                customerName: true,
                customerCode: true,
              },
            },
            supplier: {
              select: {
                id: true,
                supplierName: true,
                supplierCode: true,
              },
            },
          },
          orderBy: { lineNumber: "asc" },
        },
        fiscalPeriod: {
          select: {
            id: true,
            periodName: true,
            startDate: true,
            endDate: true,
            status: true,
          },
        },
        reversingEntry: {
          select: {
            id: true,
            entryNumber: true,
            entryDate: true,
          },
        },
        reversedEntries: {
          select: {
            id: true,
            entryNumber: true,
            entryDate: true,
          },
        },
        creator: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
          },
        },
        poster: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
          },
        },
        approver: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    if (!entry) {
      return NextResponse.json({ error: "Journal entry not found" }, { status: 404 });
    }

    return NextResponse.json({ entry });
  } catch (error) {
    console.error("Error fetching journal entry:", error);
    return NextResponse.json(
      { error: "Failed to fetch journal entry" },
      { status: 500 }
    );
  }
}

// PATCH - Update a journal entry (only draft entries can be updated)
export async function PATCH(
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

    const data = await req.json();

    // Check if entry exists and is in draft status
    const existing = await prisma.journalEntry.findUnique({
      where: { id: entryId },
      include: { lines: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Journal entry not found" }, { status: 404 });
    }

    if (existing.status !== "draft") {
      return NextResponse.json(
        { error: "Only draft entries can be updated" },
        { status: 400 }
      );
    }

    // If updating lines, validate double-entry
    if (data.lines) {
      if (data.lines.length < 2) {
        return NextResponse.json(
          { error: "At least 2 lines are required" },
          { status: 400 }
        );
      }

      let totalDebit = 0;
      let totalCredit = 0;

      for (const line of data.lines) {
        const debit = parseFloat(line.debitAmount || 0);
        const credit = parseFloat(line.creditAmount || 0);

        if (debit > 0 && credit > 0) {
          return NextResponse.json(
            { error: "Each line must have either debit or credit, not both" },
            { status: 400 }
          );
        }

        if (debit === 0 && credit === 0) {
          return NextResponse.json(
            { error: "Each line must have either debit or credit amount" },
            { status: 400 }
          );
        }

        totalDebit += debit;
        totalCredit += credit;
      }

      if (Math.abs(totalDebit - totalCredit) > 0.01) {
        return NextResponse.json(
          { error: "Total debits must equal total credits" },
          { status: 400 }
        );
      }
    }

    const updatedData: any = {};
    if (data.entryDate) updatedData.entryDate = new Date(data.entryDate);
    if (data.description !== undefined) updatedData.description = data.description;
    if (data.reference !== undefined) updatedData.reference = data.reference;

    // If updating entry date, validate fiscal period
    if (data.entryDate) {
      const entryDate = new Date(data.entryDate);
      const fiscalPeriod = await prisma.fiscalPeriod.findFirst({
        where: {
          startDate: { lte: entryDate },
          endDate: { gte: entryDate },
          status: "open",
        },
      });

      if (!fiscalPeriod) {
        return NextResponse.json(
          { error: "No open fiscal period found for this date" },
          { status: 400 }
        );
      }

      updatedData.fiscalPeriodId = fiscalPeriod.id;
    }

    // Update entry with lines
    const entry = await prisma.journalEntry.update({
      where: { id: entryId },
      data: {
        ...updatedData,
        lines: data.lines
          ? {
              deleteMany: {},
              create: data.lines.map((line: any, index: number) => ({
                lineNumber: index + 1,
                accountId: parseInt(line.accountId),
                description: line.description || "",
                debitAmount: parseFloat(line.debitAmount || 0),
                creditAmount: parseFloat(line.creditAmount || 0),
                customerId: line.customerId ? parseInt(line.customerId) : null,
                supplierId: line.supplierId ? parseInt(line.supplierId) : null,
                reference: line.reference || null,
              })),
            }
          : undefined,
      },
      include: {
        lines: {
          include: {
            account: {
              select: {
                id: true,
                accountCode: true,
                accountName: true,
                accountType: true,
              },
            },
          },
        },
        fiscalPeriod: true,
        creator: {
          select: {
            id: true,
            username: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      entry,
      message: "Journal entry updated successfully",
    });
  } catch (error) {
    console.error("Error updating journal entry:", error);
    return NextResponse.json(
      { error: "Failed to update journal entry" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a journal entry (only draft entries can be deleted)
export async function DELETE(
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

    // Check if entry exists and is in draft status
    const existing = await prisma.journalEntry.findUnique({
      where: { id: entryId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Journal entry not found" }, { status: 404 });
    }

    if (existing.status !== "draft") {
      return NextResponse.json(
        { error: "Only draft entries can be deleted" },
        { status: 400 }
      );
    }

    // Delete entry (lines will be deleted via cascade)
    await prisma.journalEntry.delete({
      where: { id: entryId },
    });

    return NextResponse.json({
      success: true,
      message: "Journal entry deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting journal entry:", error);
    return NextResponse.json(
      { error: "Failed to delete journal entry" },
      { status: 500 }
    );
  }
}