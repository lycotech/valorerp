import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get a single purchase requisition by ID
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
    const requisitionId = parseInt(id);

    if (isNaN(requisitionId)) {
      return NextResponse.json({ error: "Invalid requisition ID" }, { status: 400 });
    }

    const requisition = await prisma.purchaseRequisition.findUnique({
      where: { id: requisitionId },
      include: {
        requester: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        approver: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        lineItems: {
          include: {
            inventory: {
              select: {
                id: true,
                itemName: true,
                barcode: true,
                unit: true,
                stockQty: true,
                warehouseName: true,
              },
            },
          },
          orderBy: { id: "asc" },
        },
        purchaseOrders: {
          select: {
            id: true,
            orderNumber: true,
            orderDate: true,
            status: true,
            totalAmount: true,
          },
        },
      },
    });

    if (!requisition) {
      return NextResponse.json({ error: "Purchase requisition not found" }, { status: 404 });
    }

    return NextResponse.json({ requisition });
  } catch (error) {
    console.error("Error fetching purchase requisition:", error);
    return NextResponse.json(
      { error: "Failed to fetch purchase requisition" },
      { status: 500 }
    );
  }
}

// PATCH - Update a purchase requisition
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
    const requisitionId = parseInt(id);

    if (isNaN(requisitionId)) {
      return NextResponse.json({ error: "Invalid requisition ID" }, { status: 400 });
    }

    const data = await req.json();

    // Check if requisition exists
    const existing = await prisma.purchaseRequisition.findUnique({
      where: { id: requisitionId },
      include: { lineItems: true, purchaseOrders: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Purchase requisition not found" }, { status: 404 });
    }

    // Can only edit draft or pending requisitions
    if (existing.status === "approved" && data.lineItems) {
      return NextResponse.json(
        { error: "Cannot modify line items of approved requisitions" },
        { status: 400 }
      );
    }

    let updatedData: any = {};

    // Update basic fields if provided
    if (data.requisitionDate) updatedData.requisitionDate = new Date(data.requisitionDate);
    if (data.requiredDate !== undefined) {
      updatedData.requiredDate = data.requiredDate ? new Date(data.requiredDate) : null;
    }
    if (data.status) updatedData.status = data.status;
    if (data.priority) updatedData.priority = data.priority;
    if (data.notes !== undefined) updatedData.notes = data.notes;

    // Update line items if provided
    if (data.lineItems) {
      // Calculate new total
      let totalAmount = 0;
      const processedLineItems = data.lineItems.map((item: any) => {
        const quantity = parseFloat(item.quantity);
        const estimatedPrice = item.estimatedPrice ? parseFloat(item.estimatedPrice) : null;
        const lineTotal = estimatedPrice ? quantity * estimatedPrice : null;
        
        if (lineTotal) {
          totalAmount += lineTotal;
        }

        return {
          inventoryId: parseInt(item.inventoryId),
          quantity,
          estimatedPrice,
          lineTotal,
          notes: item.notes || null,
        };
      });

      updatedData.totalAmount = totalAmount;

      // Delete existing line items and create new ones
      await prisma.purchaseRequisitionLine.deleteMany({
        where: { requisitionId },
      });

      updatedData.lineItems = {
        create: processedLineItems,
      };
    }

    // Update requisition
    const requisition = await prisma.purchaseRequisition.update({
      where: { id: requisitionId },
      data: updatedData,
      include: {
        requester: {
          select: {
            id: true,
            username: true,
          },
        },
        approver: {
          select: {
            id: true,
            username: true,
          },
        },
        lineItems: {
          include: {
            inventory: {
              select: {
                id: true,
                itemName: true,
                barcode: true,
                unit: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      requisition,
      message: "Purchase requisition updated successfully",
    });
  } catch (error) {
    console.error("Error updating purchase requisition:", error);
    return NextResponse.json(
      { error: "Failed to update purchase requisition" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a purchase requisition
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only admins can delete requisitions
    if (session.user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const requisitionId = parseInt(id);

    if (isNaN(requisitionId)) {
      return NextResponse.json({ error: "Invalid requisition ID" }, { status: 400 });
    }

    // Check if requisition exists and has no linked purchase orders
    const existing = await prisma.purchaseRequisition.findUnique({
      where: { id: requisitionId },
      include: { purchaseOrders: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Purchase requisition not found" }, { status: 404 });
    }

    if (existing.purchaseOrders.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete requisition with linked purchase orders" },
        { status: 400 }
      );
    }

    // Delete requisition (will cascade delete line items)
    await prisma.purchaseRequisition.delete({
      where: { id: requisitionId },
    });

    return NextResponse.json({
      success: true,
      message: "Purchase requisition deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting purchase requisition:", error);
    return NextResponse.json(
      { error: "Failed to delete purchase requisition" },
      { status: 500 }
    );
  }
}

// POST - Approve/Reject requisition
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const requisitionId = parseInt(id);
    const { action } = await req.json();

    if (isNaN(requisitionId)) {
      return NextResponse.json({ error: "Invalid requisition ID" }, { status: 400 });
    }

    const requisition = await prisma.purchaseRequisition.findUnique({
      where: { id: requisitionId },
    });

    if (!requisition) {
      return NextResponse.json({ error: "Purchase requisition not found" }, { status: 404 });
    }

    if (action === "approve") {
      // Update requisition status to approved
      const updated = await prisma.purchaseRequisition.update({
        where: { id: requisitionId },
        data: {
          status: "approved",
          approvedBy: session.user.id,
        },
        include: {
          requester: { select: { id: true, username: true } },
          approver: { select: { id: true, username: true } },
        },
      });

      return NextResponse.json({
        success: true,
        requisition: updated,
        message: "Purchase requisition approved successfully",
      });
    } else if (action === "reject") {
      // Update requisition status to rejected
      const updated = await prisma.purchaseRequisition.update({
        where: { id: requisitionId },
        data: {
          status: "rejected",
          approvedBy: session.user.id,
        },
        include: {
          requester: { select: { id: true, username: true } },
          approver: { select: { id: true, username: true } },
        },
      });

      return NextResponse.json({
        success: true,
        requisition: updated,
        message: "Purchase requisition rejected",
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Error processing purchase requisition action:", error);
    return NextResponse.json(
      { error: "Failed to process action" },
      { status: 500 }
    );
  }
}