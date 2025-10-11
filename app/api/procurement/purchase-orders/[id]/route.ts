import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get a single purchase order by ID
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
    const orderId = parseInt(id);

    if (isNaN(orderId)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const order = await prisma.purchaseOrder.findUnique({
      where: { id: orderId },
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
            city: true,
            state: true,
            country: true,
            postalCode: true,
            paymentTerms: true,
          },
        },
        requisition: {
          select: {
            id: true,
            requisitionNumber: true,
            requisitionDate: true,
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
                warehouseName: true,
              },
            },
          },
          orderBy: { id: "asc" },
        },
        goodsReceipts: {
          select: {
            id: true,
            grnNumber: true,
            receiptDate: true,
            status: true,
          },
        },
        invoices: {
          select: {
            id: true,
            invoiceNumber: true,
            invoiceDate: true,
            status: true,
            totalAmount: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Purchase order not found" }, { status: 404 });
    }

    return NextResponse.json({ order });
  } catch (error) {
    console.error("Error fetching purchase order:", error);
    return NextResponse.json(
      { error: "Failed to fetch purchase order" },
      { status: 500 }
    );
  }
}

// PATCH - Update a purchase order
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
    const orderId = parseInt(id);

    if (isNaN(orderId)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const data = await req.json();

    // Check if order exists
    const existing = await prisma.purchaseOrder.findUnique({
      where: { id: orderId },
      include: { lineItems: true, goodsReceipts: true, invoices: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Purchase order not found" }, { status: 404 });
    }

    // Prevent modification of received or invoiced orders
    if (existing.status === "completed" || existing.goodsReceipts.length > 0) {
      return NextResponse.json(
        { error: "Cannot modify orders with goods receipts" },
        { status: 400 }
      );
    }

    let updatedData: any = {};

    // Update basic fields if provided
    if (data.supplierId) updatedData.supplierId = parseInt(data.supplierId);
    if (data.orderDate) updatedData.orderDate = new Date(data.orderDate);
    if (data.requiredDate !== undefined) {
      updatedData.requiredDate = data.requiredDate ? new Date(data.requiredDate) : null;
    }
    if (data.status) updatedData.status = data.status;
    if (data.notes !== undefined) updatedData.notes = data.notes;
    if (data.terms !== undefined) updatedData.terms = data.terms;

    // Update line items if provided
    if (data.lineItems) {
      // Calculate new totals
      let subtotal = 0;
      const processedLineItems = data.lineItems.map((item: any) => {
        const quantity = parseFloat(item.quantity);
        const unitPrice = parseFloat(item.unitPrice);
        const discountPercent = parseFloat(item.discountPercent || 0);
        const lineTotal = quantity * unitPrice * (1 - discountPercent / 100);
        subtotal += lineTotal;

        return {
          inventoryId: parseInt(item.inventoryId),
          quantity,
          unitPrice,
          discountPercent,
          lineTotal,
          quantityReceived: item.quantityReceived || 0,
          quantityInvoiced: item.quantityInvoiced || 0,
          notes: item.notes || null,
        };
      });

      const discountAmount = parseFloat(data.discountAmount || 0);
      const taxAmount = parseFloat(data.taxAmount || 0);
      const totalAmount = subtotal - discountAmount + taxAmount;

      updatedData.subtotal = subtotal;
      updatedData.taxAmount = taxAmount;
      updatedData.discountAmount = discountAmount;
      updatedData.totalAmount = totalAmount;

      // Delete existing line items and create new ones
      await prisma.purchaseOrderLine.deleteMany({
        where: { orderId },
      });

      updatedData.lineItems = {
        create: processedLineItems,
      };
    }

    // Update order
    const order = await prisma.purchaseOrder.update({
      where: { id: orderId },
      data: updatedData,
      include: {
        supplier: {
          select: {
            id: true,
            supplierCode: true,
            supplierName: true,
            email: true,
            phone: true,
          },
        },
        requisition: {
          select: {
            id: true,
            requisitionNumber: true,
          },
        },
        creator: {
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
      order,
      message: "Purchase order updated successfully",
    });
  } catch (error) {
    console.error("Error updating purchase order:", error);
    return NextResponse.json(
      { error: "Failed to update purchase order" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a purchase order
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only admins can delete orders
    if (session.user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const orderId = parseInt(id);

    if (isNaN(orderId)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    // Check if order exists and has no linked receipts or invoices
    const existing = await prisma.purchaseOrder.findUnique({
      where: { id: orderId },
      include: { goodsReceipts: true, invoices: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Purchase order not found" }, { status: 404 });
    }

    if (existing.goodsReceipts.length > 0 || existing.invoices.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete order with linked receipts or invoices" },
        { status: 400 }
      );
    }

    // Delete order (will cascade delete line items)
    await prisma.purchaseOrder.delete({
      where: { id: orderId },
    });

    return NextResponse.json({
      success: true,
      message: "Purchase order deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting purchase order:", error);
    return NextResponse.json(
      { error: "Failed to delete purchase order" },
      { status: 500 }
    );
  }
}