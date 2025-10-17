import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/sales-returns/[id] - Get single sales return
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: idStr } = await params;
    const id = parseInt(idStr);
    
    const salesReturn = await prisma.salesReturn.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            id: true,
            customerCode: true,
            customerName: true,
            email: true,
            phone: true,
            address: true,
          },
        },
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            invoiceDate: true,
            totalAmount: true,
            status: true,
            paymentStatus: true,
          },
        },
        currency: {
          select: {
            code: true,
            symbol: true,
            name: true,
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
        approver: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
          },
        },
        processor: {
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
                warehouseName: true,
              },
            },
            invoiceLine: {
              select: {
                id: true,
                quantity: true,
                unitPrice: true,
              },
            },
            warehouse: {
              select: {
                id: true,
                warehouseName: true,
                warehouseCode: true,
              },
            },
          },
        },
        creditNotes: {
          select: {
            id: true,
            creditNoteNumber: true,
            issueDate: true,
            totalAmount: true,
            status: true,
          },
        },
      },
    });

    if (!salesReturn) {
      return NextResponse.json(
        { error: "Sales return not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(salesReturn);
  } catch (error) {
    console.error("Error fetching sales return:", error);
    return NextResponse.json(
      { error: "Failed to fetch sales return" },
      { status: 500 }
    );
  }
}

// PUT /api/sales-returns/[id] - Update sales return
export async function PUT(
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
    const {
      status,
      reason,
      refundType,
      notes,
      inspectionNotes,
      approvedBy,
      processedBy,
      inventoryRestocked,
      creditNoteGenerated,
      lineItems,
    } = body;

    // Check if return exists
    const existingReturn = await prisma.salesReturn.findUnique({
      where: { id },
      include: { lineItems: true },
    });

    if (!existingReturn) {
      return NextResponse.json(
        { error: "Sales return not found" },
        { status: 404 }
      );
    }

    // Prepare update data
    const updateData: any = {};
    
    if (status) updateData.status = status;
    if (reason) updateData.reason = reason;
    if (refundType) updateData.refundType = refundType;
    if (notes !== undefined) updateData.notes = notes;
    if (inspectionNotes !== undefined) updateData.inspectionNotes = inspectionNotes;
    if (inventoryRestocked !== undefined) updateData.inventoryRestocked = inventoryRestocked;
    if (creditNoteGenerated !== undefined) updateData.creditNoteGenerated = creditNoteGenerated;
    
    if (approvedBy !== undefined) {
      updateData.approvedBy = approvedBy;
      updateData.approvedAt = approvedBy ? new Date() : null;
    }
    
    if (processedBy !== undefined) {
      updateData.processedBy = processedBy;
      updateData.processedAt = processedBy ? new Date() : null;
    }

    // Update line items if provided
    if (lineItems && lineItems.length > 0) {
      // Delete existing line items and create new ones
      await prisma.salesReturnLine.deleteMany({
        where: { returnId: id },
      });

      // Recalculate totals
      let subtotal = 0;
      let taxAmount = 0;

      const processedLineItems = lineItems.map((item: any) => {
        const lineTotal = parseFloat(item.unitPrice) * parseFloat(item.quantityReturned);
        subtotal += lineTotal;
        
        // Estimate tax
        taxAmount += lineTotal * 0.1; // Assuming 10% tax rate

        return {
          inventoryId: item.inventoryId,
          invoiceLineId: item.invoiceLineId,
          quantityReturned: item.quantityReturned,
          quantityAccepted: item.quantityAccepted || 0,
          quantityRejected: item.quantityRejected || 0,
          unitPrice: item.unitPrice,
          lineTotal,
          condition: item.condition,
          notes: item.notes,
          restockedToWarehouse: item.restockedToWarehouse,
        };
      });

      updateData.subtotal = subtotal;
      updateData.taxAmount = taxAmount;
      updateData.totalAmount = subtotal + taxAmount;
      
      updateData.lineItems = {
        create: processedLineItems,
      };
    }

    // Update sales return
    const updatedReturn = await prisma.salesReturn.update({
      where: { id },
      data: updateData,
      include: {
        customer: true,
        invoice: true,
        currency: true,
        lineItems: {
          include: {
            inventory: true,
            warehouse: true,
          },
        },
      },
    });

    return NextResponse.json(updatedReturn);
  } catch (error) {
    console.error("Error updating sales return:", error);
    return NextResponse.json(
      { error: "Failed to update sales return" },
      { status: 500 }
    );
  }
}

// DELETE /api/sales-returns/[id] - Delete sales return
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: idStr } = await params;
    const id = parseInt(idStr);

    // Check if return exists
    const existingReturn = await prisma.salesReturn.findUnique({
      where: { id },
      include: {
        creditNotes: true,
      },
    });

    if (!existingReturn) {
      return NextResponse.json(
        { error: "Sales return not found" },
        { status: 404 }
      );
    }

    // Check if return can be deleted
    if (existingReturn.status === "completed" || existingReturn.status === "approved") {
      return NextResponse.json(
        { error: "Cannot delete completed or approved returns" },
        { status: 400 }
      );
    }

    if (existingReturn.creditNotes.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete return with associated credit notes" },
        { status: 400 }
      );
    }

    // Delete sales return (cascade will delete line items)
    await prisma.salesReturn.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Sales return deleted successfully" });
  } catch (error) {
    console.error("Error deleting sales return:", error);
    return NextResponse.json(
      { error: "Failed to delete sales return" },
      { status: 500 }
    );
  }
}
