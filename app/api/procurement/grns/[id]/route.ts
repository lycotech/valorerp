import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get a single goods receipt note by ID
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
    const grnId = parseInt(id);

    if (isNaN(grnId)) {
      return NextResponse.json({ error: "Invalid GRN ID" }, { status: 400 });
    }

    const grn = await prisma.goodsReceiptNote.findUnique({
      where: { id: grnId },
      include: {
        supplier: {
          select: {
            id: true,
            supplierCode: true,
            supplierName: true,
            contactPerson: true,
            email: true,
            phone: true,
            address: true,
          },
        },
        purchaseOrder: {
          select: {
            id: true,
            orderNumber: true,
            orderDate: true,
            totalAmount: true,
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
        lineItems: {
          include: {
            inventory: {
              select: {
                id: true,
                itemName: true,
                barcode: true,
                unit: true,
                stockQty: true,
              },
            },
            purchaseOrderLine: {
              select: {
                id: true,
                quantity: true,
                quantityReceived: true,
                unitPrice: true,
              },
            },
          },
          orderBy: { id: "asc" },
        },
      },
    });

    if (!grn) {
      return NextResponse.json({ error: "Goods receipt note not found" }, { status: 404 });
    }

    return NextResponse.json({ grn });
  } catch (error) {
    console.error("Error fetching goods receipt note:", error);
    return NextResponse.json(
      { error: "Failed to fetch goods receipt note" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a goods receipt note
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only admins can delete GRNs
    if (session.user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const grnId = parseInt(id);

    if (isNaN(grnId)) {
      return NextResponse.json({ error: "Invalid GRN ID" }, { status: 400 });
    }

    // Check if GRN exists
    const existing = await prisma.goodsReceiptNote.findUnique({
      where: { id: grnId },
      include: { lineItems: true, purchaseOrder: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Goods receipt note not found" }, { status: 404 });
    }

    // If linked to PO, reverse the received quantities
    if (existing.purchaseOrder) {
      for (const lineItem of existing.lineItems) {
        if (lineItem.purchaseOrderLineId) {
          const orderLine = await prisma.purchaseOrderLine.findUnique({
            where: { id: lineItem.purchaseOrderLineId },
          });

          if (orderLine) {
            const newQuantityReceived = parseFloat(orderLine.quantityReceived.toString()) - parseFloat(lineItem.quantityReceived.toString());
            await prisma.purchaseOrderLine.update({
              where: { id: lineItem.purchaseOrderLineId },
              data: { quantityReceived: Math.max(0, newQuantityReceived) },
            });
          }
        }
      }
    }

    // Delete GRN (will cascade delete line items)
    await prisma.goodsReceiptNote.delete({
      where: { id: grnId },
    });

    return NextResponse.json({
      success: true,
      message: "Goods receipt note deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting goods receipt note:", error);
    return NextResponse.json(
      { error: "Failed to delete goods receipt note" },
      { status: 500 }
    );
  }
}