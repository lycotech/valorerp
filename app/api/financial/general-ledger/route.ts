import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/financial/general-ledger - Get general ledger entries with filters
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const accountId = searchParams.get("accountId");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const fiscalPeriodId = searchParams.get("fiscalPeriodId");
    const customerId = searchParams.get("customerId");
    const supplierId = searchParams.get("supplierId");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "100");

    const skip = (page - 1) * limit;

    const where: any = {};

    if (accountId) {
      where.accountId = parseInt(accountId);
    }

    if (fiscalPeriodId) {
      where.fiscalPeriodId = parseInt(fiscalPeriodId);
    }

    if (customerId) {
      where.customerId = parseInt(customerId);
    }

    if (supplierId) {
      where.supplierId = parseInt(supplierId);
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

    const [entries, total] = await Promise.all([
      prisma.generalLedger.findMany({
        where,
        include: {
          account: {
            select: {
              id: true,
              accountCode: true,
              accountName: true,
              accountType: true,
            },
          },
          journalEntry: {
            select: {
              id: true,
              entryNumber: true,
              description: true,
              status: true,
            },
          },
        },
        orderBy: [{ entryDate: "asc" }, { id: "asc" }],
        skip,
        take: limit,
      }),
      prisma.generalLedger.count({ where }),
    ]);

    // Calculate totals
    const totals = await prisma.generalLedger.aggregate({
      where,
      _sum: {
        debitAmount: true,
        creditAmount: true,
      },
    });

    return NextResponse.json({
      entries,
      totals: {
        totalDebit: totals._sum.debitAmount || 0,
        totalCredit: totals._sum.creditAmount || 0,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching general ledger:", error);
    return NextResponse.json(
      { error: "Failed to fetch general ledger" },
      { status: 500 }
    );
  }
}