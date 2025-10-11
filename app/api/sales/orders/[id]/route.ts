import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get a single sales order by ID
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

    const order = await prisma.salesOrder.findUnique({
      where: { id: orderId },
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
        quotation: {
          select: {
            id: true,
            quotationNumber: true,
            quotationDate: true,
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
      return NextResponse.json({ error: "Sales order not found" }, { status: 404 });
    }

    return NextResponse.json({ order });
  } catch (error) {
    console.error("Error fetching sales order:", error);
    return NextResponse.json(
      { error: "Failed to fetch sales order" },
      { status: 500 }
    );
  }
}

// PATCH - Update a sales order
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
    const existing = await prisma.salesOrder.findUnique({
      where: { id: orderId },
      include: { lineItems: true, invoices: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Sales order not found" }, { status: 404 });
    }

    // Prevent modification of completed orders or orders with invoices
    if (existing.status === "completed" || existing.invoices.length > 0) {
      return NextResponse.json(
        { error: "Cannot modify completed orders or orders with invoices" },
        { status: 400 }
      );
    }

    let updatedData: any = {};

    // Update basic fields if provided
    if (data.customerId) updatedData.customerId = parseInt(data.customerId);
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
          quantityDelivered: item.quantityDelivered || 0,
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
      await prisma.salesOrderLine.deleteMany({
        where: { orderId },
      });

      updatedData.lineItems = {
        create: processedLineItems,
      };
    }

    // Update order
    const order = await prisma.salesOrder.update({
      where: { id: orderId },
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
        quotation: {
          select: {
            id: true,
            quotationNumber: true,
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
      message: "Sales order updated successfully",
    });
  } catch (error) {
    console.error("Error updating sales order:", error);
    return NextResponse.json(
      { error: "Failed to update sales order" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a sales order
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

    // Check if order exists and has no linked invoices
    const existing = await prisma.salesOrder.findUnique({
      where: { id: orderId },
      include: { invoices: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Sales order not found" }, { status: 404 });
    }

    if (existing.invoices.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete order with linked invoices" },
        { status: 400 }
      );
    }

    // Delete order (will cascade delete line items)
    await prisma.salesOrder.delete({
      where: { id: orderId },
    });

    return NextResponse.json({
      success: true,
      message: "Sales order deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting sales order:", error);
    return NextResponse.json(
      { error: "Failed to delete sales order" },
      { status: 500 }
    );
  }
}

// POST - Convert order to invoice or update delivery status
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
    const orderId = parseInt(id);
    const { action, deliveryData } = await req.json();

    if (isNaN(orderId)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const order = await prisma.salesOrder.findUnique({
      where: { id: orderId },
      include: { lineItems: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Sales order not found" }, { status: 404 });
    }

    if (action === "update_delivery") {
      // Update delivery quantities for line items
      if (!deliveryData || !Array.isArray(deliveryData)) {
        return NextResponse.json(
          { error: "Invalid delivery data" },
          { status: 400 }
        );
      }

      // Update each line item's delivered quantity
      for (const delivery of deliveryData) {
        await prisma.salesOrderLine.update({
          where: { id: delivery.lineItemId },
          data: { quantityDelivered: parseFloat(delivery.deliveredQty) },
        });
      }

      // Check if order is fully delivered
      const updatedOrder = await prisma.salesOrder.findUnique({
        where: { id: orderId },
        include: { lineItems: true },
      });

      const isFullyDelivered = updatedOrder!.lineItems.every(
        (item) => item.quantityDelivered >= item.quantity
      );

      // Update order status if fully delivered
      if (isFullyDelivered && updatedOrder!.status !== "completed") {
        await prisma.salesOrder.update({
          where: { id: orderId },
          data: { status: "completed" },
        });
      }

      return NextResponse.json({
        success: true,
        message: "Delivery status updated successfully",
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Error processing sales order action:", error);
    return NextResponse.json(
      { error: "Failed to process action" },
      { status: 500 }
    );
  }
}