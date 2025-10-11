import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/financial/fiscal-periods/[id]/reopen - Reopen a closed fiscal period
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only admins can reopen periods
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
    });

    if (!period) {
      return NextResponse.json({ error: "Fiscal period not found" }, { status: 404 });
    }

    // Validate status
    if (period.status !== "closed") {
      return NextResponse.json(
        { error: "Only closed periods can be reopened" },
        { status: 400 }
      );
    }

    // Reopen the period
    const updatedPeriod = await prisma.fiscalPeriod.update({
      where: { id: periodId },
      data: {
        status: "open",
      },
    });

    return NextResponse.json({
      success: true,
      period: updatedPeriod,
      message: "Fiscal period reopened successfully",
    });
  } catch (error) {
    console.error("Error reopening fiscal period:", error);
    return NextResponse.json(
      { error: "Failed to reopen fiscal period" },
      { status: 500 }
    );
  }
}