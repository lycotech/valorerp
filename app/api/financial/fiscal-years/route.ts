import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get all fiscal years with periods
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const isActive = searchParams.get("isActive");

    const where: any = {};
    if (isActive !== null) {
      where.isClosed = isActive === "true" ? false : true;
    }

    const fiscalYears = await prisma.fiscalYear.findMany({
      where,
      include: {
        periods: {
          orderBy: {
            periodNumber: "asc",
          },
        },
        creator: {
          select: {
            id: true,
            username: true,
          },
        },
      },
      orderBy: {
        startDate: "desc",
      },
    });

    return NextResponse.json({ fiscalYears });
  } catch (error) {
    console.error("Error fetching fiscal years:", error);
    return NextResponse.json(
      { error: "Failed to fetch fiscal years" },
      { status: 500 }
    );
  }
}

// POST - Create a new fiscal year with periods
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only admins can create fiscal years
    if (session.user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const data = await req.json();

    // Validate required fields
    if (!data.yearName || !data.startDate || !data.endDate) {
      return NextResponse.json(
        { error: "Year name, start date, and end date are required" },
        { status: 400 }
      );
    }

    const startDate = new Date(data.startDate);
    const endDate = new Date(data.endDate);

    if (endDate <= startDate) {
      return NextResponse.json(
        { error: "End date must be after start date" },
        { status: 400 }
      );
    }

    // Check for overlapping fiscal years
    const overlapping = await prisma.fiscalYear.findFirst({
      where: {
        OR: [
          {
            AND: [
              { startDate: { lte: startDate } },
              { endDate: { gte: startDate } },
            ],
          },
          {
            AND: [
              { startDate: { lte: endDate } },
              { endDate: { gte: endDate } },
            ],
          },
        ],
      },
    });

    if (overlapping) {
      return NextResponse.json(
        { error: "Fiscal year overlaps with an existing fiscal year" },
        { status: 400 }
      );
    }

    // Generate periods (monthly by default)
    const periodsToCreate = [];
    let currentDate = new Date(startDate);
    let periodNumber = 1;

    while (currentDate < endDate) {
      const periodStart = new Date(currentDate);
      const periodEnd = new Date(currentDate);
      
      // Set to last day of month
      periodEnd.setMonth(periodEnd.getMonth() + 1);
      periodEnd.setDate(0);
      
      // Don't exceed fiscal year end date
      if (periodEnd > endDate) {
        periodEnd.setTime(endDate.getTime());
      }

      const monthNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
      ];

      periodsToCreate.push({
        periodNumber,
        periodName: `${monthNames[periodStart.getMonth()]} ${periodStart.getFullYear()}`,
        startDate: periodStart,
        endDate: periodEnd,
        status: "open" as const,
      });

      // Move to next month
      currentDate.setMonth(currentDate.getMonth() + 1);
      currentDate.setDate(1);
      periodNumber++;
    }

    // Create fiscal year with periods
    const fiscalYear = await prisma.fiscalYear.create({
      data: {
        yearName: data.yearName,
        startDate,
        endDate,
        isClosed: false,
        createdBy: session.user.id,
        periods: {
          create: periodsToCreate,
        },
      },
      include: {
        periods: {
          orderBy: {
            periodNumber: "asc",
          },
        },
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
      fiscalYear,
      message: `Fiscal year created with ${periodsToCreate.length} periods`,
    });
  } catch (error) {
    console.error("Error creating fiscal year:", error);
    return NextResponse.json(
      { error: "Failed to create fiscal year" },
      { status: 500 }
    );
  }
}