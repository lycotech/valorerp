import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get a single quotation by ID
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
    const quotationId = parseInt(id);

    if (isNaN(quotationId)) {
      return NextResponse.json({ error: "Invalid quotation ID" }, { status: 400 });
    }

    const quotation = await prisma.salesQuotation.findUnique({
      where: { id: quotationId },
      include: {
        customer: {
          select: {
            id: true,
            customerCode: true,
            customerName: true,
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
        salesOrders: {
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

    if (!quotation) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    return NextResponse.json({ quotation });
  } catch (error) {
    console.error("Error fetching quotation:", error);
    return NextResponse.json(
      { error: "Failed to fetch quotation" },
      { status: 500 }
    );
  }
}

// PATCH - Update a quotation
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
    const quotationId = parseInt(id);

    if (isNaN(quotationId)) {
      return NextResponse.json({ error: "Invalid quotation ID" }, { status: 400 });
    }

    const data = await req.json();

    // Check if quotation exists
    const existing = await prisma.salesQuotation.findUnique({
      where: { id: quotationId },
      include: { lineItems: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    // Can only edit draft quotations
    if (existing.status !== "draft") {
      return NextResponse.json(
        { error: "Only draft quotations can be edited" },
        { status: 400 }
      );
    }

    let updatedData: any = {};

    // Update basic fields if provided
    if (data.customerId) updatedData.customerId = parseInt(data.customerId);
    if (data.quotationDate) updatedData.quotationDate = new Date(data.quotationDate);
    if (data.validUntil !== undefined) {
      updatedData.validUntil = data.validUntil ? new Date(data.validUntil) : null;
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
      await prisma.salesQuotationLine.deleteMany({
        where: { quotationId },
      });

      updatedData.lineItems = {
        create: processedLineItems,
      };
    }

    // Update quotation
    const quotation = await prisma.salesQuotation.update({
      where: { id: quotationId },
      data: updatedData,
      include: {
        customer: {
          select: {
            id: true,
            customerCode: true,
            customerName: true,
            email: true,
            phone: true,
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
      quotation,
      message: "Quotation updated successfully",
    });
  } catch (error) {
    console.error("Error updating quotation:", error);
    return NextResponse.json(
      { error: "Failed to update quotation" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a quotation
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only admins can delete quotations
    if (session.user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const quotationId = parseInt(id);

    if (isNaN(quotationId)) {
      return NextResponse.json({ error: "Invalid quotation ID" }, { status: 400 });
    }

    // Check if quotation exists and has no linked orders
    const existing = await prisma.salesQuotation.findUnique({
      where: { id: quotationId },
      include: { salesOrders: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    if (existing.salesOrders.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete quotation with linked sales orders" },
        { status: 400 }
      );
    }

    // Delete quotation (will cascade delete line items)
    await prisma.salesQuotation.delete({
      where: { id: quotationId },
    });

    return NextResponse.json({
      success: true,
      message: "Quotation deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting quotation:", error);
    return NextResponse.json(
      { error: "Failed to delete quotation" },
      { status: 500 }
    );
  }
}