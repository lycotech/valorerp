import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { processReturnInventory } from "@/lib/services/inventory-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/sales-returns/[id]/approve - Approve sales return
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || !session.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: idStr } = await params;
    const id = parseInt(idStr);
    const body = await request.json();
    const { action, notes } = body; // action: "approve" or "reject"

    // Fetch sales return
    const salesReturn = await prisma.salesReturn.findUnique({
      where: { id },
      include: {
        lineItems: {
          include: {
            inventory: true,
          },
        },
        invoice: true,
      },
    });

    if (!salesReturn) {
      return NextResponse.json(
        { error: "Sales return not found" },
        { status: 404 }
      );
    }

    if (salesReturn.status !== "draft" && salesReturn.status !== "pending") {
      return NextResponse.json(
        { error: "Only draft or pending returns can be approved/rejected" },
        { status: 400 }
      );
    }

    const updateData: any = {
      approvedBy: session.user.id,
      approvedAt: new Date(),
    };

    if (action === "approve") {
      updateData.status = "approved";
      if (notes) updateData.inspectionNotes = notes;
    } else if (action === "reject") {
      updateData.status = "rejected";
      if (notes) updateData.notes = notes;
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    // Update sales return
    const updatedReturn = await prisma.salesReturn.update({
      where: { id },
      data: updateData,
      include: {
        customer: true,
        invoice: true,
        lineItems: {
          include: {
            inventory: true,
            warehouse: true,
          },
        },
      },
    });

    // If approved, process inventory replenishment
    if (action === "approve") {
      try {
        const inventoryResult = await processReturnInventory(id);
        console.log('Inventory processed:', inventoryResult);
      } catch (inventoryError) {
        console.error('Error processing return inventory:', inventoryError);
        // Note: Return was already approved, but inventory update failed
        // You may want to handle this differently (e.g., rollback the approval)
        return NextResponse.json({
          ...updatedReturn,
          inventoryWarning: 'Return approved but inventory update failed. Please check manually.',
        });
      }
    }

    return NextResponse.json(updatedReturn);
  } catch (error) {
    console.error("Error approving/rejecting sales return:", error);
    return NextResponse.json(
      { error: "Failed to process sales return" },
      { status: 500 }
    );
  }
}
