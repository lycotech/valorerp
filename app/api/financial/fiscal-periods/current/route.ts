import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/financial/fiscal-periods/current - Get current fiscal period
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const today = new Date();

    // Find the current open period
    const currentPeriod = await prisma.fiscalPeriod.findFirst({
      where: {
        startDate: { lte: today },
        endDate: { gte: today },
        status: "open",
      },
      include: {
        fiscalYear: true,
      },
    });

    if (!currentPeriod) {
      return NextResponse.json(
        { error: "No open fiscal period found for current date" },
        { status: 404 }
      );
    }

    return NextResponse.json({ period: currentPeriod });
  } catch (error) {
    console.error("Error fetching current fiscal period:", error);
    return NextResponse.json(
      { error: "Failed to fetch current fiscal period" },
      { status: 500 }
    );
  }
}