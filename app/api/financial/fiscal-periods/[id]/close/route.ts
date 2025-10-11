import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/financial/fiscal-periods/[id]/close - Close a fiscal period
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only admins can close periods
    if (session.user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const periodId = parseInt(id);

    if (isNaN(periodId)) {
      return NextResponse.json({ error: "Invalid period ID" }, { status: 400 });
    }

    // Get the period
    const period = await prisma.fiscalPeriod.findUnique({
      where: { id: periodId },
      include: {
        fiscalYear: true,
      },
    });

    if (!period) {
      return NextResponse.json({ error: "Fiscal period not found" }, { status: 404 });
    }

    // Validate status
    if (period.status !== "open") {
      return NextResponse.json(
        { error: "Only open periods can be closed" },
        { status: 400 }
      );
    }

    // Check if all journal entries for this period are posted
    const draftEntries = await prisma.journalEntry.count({
      where: {
        fiscalPeriodId: periodId,
        status: "draft",
      },
    });

    if (draftEntries > 0) {
      return NextResponse.json(
        { 
          error: "Cannot close period with draft journal entries",
          draftEntriesCount: draftEntries,
        },
        { status: 400 }
      );
    }

    // Close the period
    const updatedPeriod = await prisma.fiscalPeriod.update({
      where: { id: periodId },
      data: {
        status: "closed",
      },
    });

    return NextResponse.json({
      success: true,
      period: updatedPeriod,
      message: "Fiscal period closed successfully",
    });
  } catch (error) {
    console.error("Error closing fiscal period:", error);
    return NextResponse.json(
      { error: "Failed to close fiscal period" },
      { status: 500 }
    );
  }
}