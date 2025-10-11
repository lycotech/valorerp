import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get a single purchase invoice by ID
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
    const invoiceId = parseInt(id);

    if (isNaN(invoiceId)) {
      return NextResponse.json({ error: "Invalid invoice ID" }, { status: 400 });
    }

    const invoice = await prisma.purchaseInvoice.findUnique({
      where: { id: invoiceId },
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
        purchaseOrder: {
          select: {
            id: true,
            orderNumber: true,
            orderDate: true,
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
              },
            },
            purchaseOrderLine: {
              select: {
                id: true,
                quantity: true,
                quantityReceived: true,
              },
            },
          },
          orderBy: { id: "asc" },
        },
        payments: {
          select: {
            id: true,
            paymentDate: true,
            amount: true,
            paymentMethod: true,
            reference: true,
            notes: true,
          },
          orderBy: { paymentDate: "desc" },
        },
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: "Purchase invoice not found" }, { status: 404 });
    }

    return NextResponse.json({ invoice });
  } catch (error) {
    console.error("Error fetching purchase invoice:", error);
    return NextResponse.json(
      { error: "Failed to fetch purchase invoice" },
      { status: 500 }
    );
  }
}

// PATCH - Update a purchase invoice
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
    const invoiceId = parseInt(id);

    if (isNaN(invoiceId)) {
      return NextResponse.json({ error: "Invalid invoice ID" }, { status: 400 });
    }

    const data = await req.json();

    // Check if invoice exists
    const existing = await prisma.purchaseInvoice.findUnique({
      where: { id: invoiceId },
      include: { lineItems: true, payments: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Purchase invoice not found" }, { status: 404 });
    }

    // Prevent modification of paid invoices
    if (existing.paymentStatus === "paid" || existing.payments.length > 0) {
      return NextResponse.json(
        { error: "Cannot modify invoices with payments" },
        { status: 400 }
      );
    }

    let updatedData: any = {};

    // Update basic fields if provided
    if (data.supplierId) updatedData.supplierId = parseInt(data.supplierId);
    if (data.invoiceDate) updatedData.invoiceDate = new Date(data.invoiceDate);
    if (data.dueDate) updatedData.dueDate = new Date(data.dueDate);
    if (data.status) updatedData.status = data.status;
    if (data.notes !== undefined) updatedData.notes = data.notes;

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
          purchaseOrderLineId: item.purchaseOrderLineId ? parseInt(item.purchaseOrderLineId) : null,
          quantity,
          unitPrice,
          discountPercent,
          lineTotal,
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
      updatedData.balanceAmount = totalAmount - parseFloat(existing.paidAmount.toString());

      // Delete existing line items and create new ones
      await prisma.purchaseInvoiceLine.deleteMany({
        where: { invoiceId },
      });

      updatedData.lineItems = {
        create: processedLineItems,
      };
    }

    // Update invoice
    const invoice = await prisma.purchaseInvoice.update({
      where: { id: invoiceId },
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
        purchaseOrder: {
          select: {
            id: true,
            orderNumber: true,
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
      invoice,
      message: "Purchase invoice updated successfully",
    });
  } catch (error) {
    console.error("Error updating purchase invoice:", error);
    return NextResponse.json(
      { error: "Failed to update purchase invoice" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a purchase invoice
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only admins can delete invoices
    if (session.user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const invoiceId = parseInt(id);

    if (isNaN(invoiceId)) {
      return NextResponse.json({ error: "Invalid invoice ID" }, { status: 400 });
    }

    // Check if invoice exists and has no payments
    const existing = await prisma.purchaseInvoice.findUnique({
      where: { id: invoiceId },
      include: { payments: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Purchase invoice not found" }, { status: 404 });
    }

    if (existing.payments.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete invoice with payments" },
        { status: 400 }
      );
    }

    // Delete invoice (will cascade delete line items)
    await prisma.purchaseInvoice.delete({
      where: { id: invoiceId },
    });

    return NextResponse.json({
      success: true,
      message: "Purchase invoice deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting purchase invoice:", error);
    return NextResponse.json(
      { error: "Failed to delete purchase invoice" },
      { status: 500 }
    );
  }
}