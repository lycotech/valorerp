import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/financial/journal-entries/[id]/approve - Approve a journal entry
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only certain roles can approve
    if (session.user.role !== "admin" && session.user.role !== "manager") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const entryId = parseInt(id);

    if (isNaN(entryId)) {
      return NextResponse.json({ error: "Invalid entry ID" }, { status: 400 });
    }

    // Get the journal entry
    const entry = await prisma.journalEntry.findUnique({
      where: { id: entryId },
    });

    if (!entry) {
      return NextResponse.json({ error: "Journal entry not found" }, { status: 404 });
    }

    // Validate status
    if (entry.status !== "draft") {
      return NextResponse.json(
        { error: "Only draft entries can be approved" },
        { status: 400 }
      );
    }

    // Update status to approved
    const updatedEntry = await prisma.journalEntry.update({
      where: { id: entryId },
      data: {
        status: "approved",
        approvedAt: new Date(),
        approvedBy: session.user.id,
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
        approver: {
          select: {
            id: true,
            username: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      entry: updatedEntry,
      message: "Journal entry approved successfully",
    });
  } catch (error) {
    console.error("Error approving journal entry:", error);
    return NextResponse.json(
      { error: "Failed to approve journal entry" },
      { status: 500 }
    );
  }
}