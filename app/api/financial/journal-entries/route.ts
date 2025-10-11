import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { Decimal } from "@prisma/client/runtime/library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get all journal entries with filters
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const status = searchParams.get("status");
    const fiscalPeriodId = searchParams.get("fiscalPeriodId");
    const search = searchParams.get("search");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const sourceModule = searchParams.get("sourceModule");

    const skip = (page - 1) * limit;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (fiscalPeriodId) {
      where.fiscalPeriodId = parseInt(fiscalPeriodId);
    }

    if (sourceModule) {
      where.sourceModule = sourceModule;
    }

    if (startDate || endDate) {
      where.entryDate = {};
      if (startDate) {
        where.entryDate.gte = new Date(startDate);
      }
      if (endDate) {
        where.entryDate.lte = new Date(endDate);
      }
    }

    if (search) {
      where.OR = [
        { entryNumber: { contains: search } },
        { description: { contains: search } },
        { reference: { contains: search } },
      ];
    }

    const [entries, total] = await Promise.all([
      prisma.journalEntry.findMany({
        where,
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
        },
        orderBy: [{ entryDate: "desc" }, { entryNumber: "desc" }],
        skip,
        take: limit,
      }),
      prisma.journalEntry.count({ where }),
    ]);

    return NextResponse.json({
      entries,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching journal entries:", error);
    return NextResponse.json(
      { error: "Failed to fetch journal entries" },
      { status: 500 }
    );
  }
}

// POST - Create a new journal entry
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await req.json();

    // Validate required fields
    if (!data.entryDate || !data.lines || data.lines.length < 2) {
      return NextResponse.json(
        { error: "Entry date and at least 2 lines are required" },
        { status: 400 }
      );
    }

    // Validate double-entry: total debits must equal total credits
    let totalDebit = new Decimal(0);
    let totalCredit = new Decimal(0);

    for (const line of data.lines) {
      if (!line.accountId) {
        return NextResponse.json(
          { error: "Each line must have an account" },
          { status: 400 }
        );
      }

      const debit = new Decimal(line.debitAmount || 0);
      const credit = new Decimal(line.creditAmount || 0);

      // Each line must have either debit or credit, but not both
      if (debit.gt(0) && credit.gt(0)) {
        return NextResponse.json(
          { error: "Each line must have either debit or credit, not both" },
          { status: 400 }
        );
      }

      if (debit.isZero() && credit.isZero()) {
        return NextResponse.json(
          { error: "Each line must have either debit or credit amount" },
          { status: 400 }
        );
      }

      totalDebit = totalDebit.plus(debit);
      totalCredit = totalCredit.plus(credit);
    }

    // Verify debits equal credits
    if (!totalDebit.equals(totalCredit)) {
      return NextResponse.json(
        { 
          error: "Total debits must equal total credits",
          totalDebit: totalDebit.toString(),
          totalCredit: totalCredit.toString()
        },
        { status: 400 }
      );
    }

    // Determine fiscal period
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

    // Generate entry number (JE-YYYYMMDD-000001)
    const dateStr = entryDate.toISOString().split("T")[0].replace(/-/g, "");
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

    const entryNumber = `JE-${dateStr}-${sequence.toString().padStart(6, "0")}`;

    // Create journal entry with lines
    const entry = await prisma.journalEntry.create({
      data: {
        entryNumber,
        entryDate,
        fiscalYearId: fiscalPeriod.fiscalYearId,
        fiscalPeriodId: fiscalPeriod.id,
        description: data.description || "",
        referenceNumber: data.reference || null,
        sourceModule: data.sourceModule || null,
        sourceDocumentId: data.sourceDocumentId || null,
        totalDebit,
        totalCredit,
        status: "draft",
        createdBy: session.user.id,
        lines: {
          create: data.lines.map((line: any, index: number) => ({
            lineNumber: index + 1,
            accountId: parseInt(line.accountId),
            description: line.description || "",
            debitAmount: new Decimal(line.debitAmount || 0),
            creditAmount: new Decimal(line.creditAmount || 0),
            customerId: line.customerId ? parseInt(line.customerId) : null,
            supplierId: line.supplierId ? parseInt(line.supplierId) : null,
            reference: line.reference || null,
          })),
        },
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
      message: "Journal entry created successfully",
    });
  } catch (error) {
    console.error("Error creating journal entry:", error);
    return NextResponse.json(
      { error: "Failed to create journal entry" },
      { status: 500 }
    );
  }
}