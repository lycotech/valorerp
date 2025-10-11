import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get all sales invoices or filter by status/customer
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const paymentStatus = searchParams.get("paymentStatus");
    const customerId = searchParams.get("customerId");
    const search = searchParams.get("search");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const skip = (page - 1) * limit;

    // Build filter conditions
    const where: any = {};
    
    if (status) {
      where.status = status;
    }
    
    if (paymentStatus) {
      where.paymentStatus = paymentStatus;
    }
    
    if (customerId) {
      where.customerId = parseInt(customerId);
    }
    
    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: "insensitive" } },
        { customer: { customerName: { contains: search, mode: "insensitive" } } },
        { customer: { customerCode: { contains: search, mode: "insensitive" } } },
        { notes: { contains: search, mode: "insensitive" } },
      ];
    }

    // Get total count for pagination
    const totalCount = await prisma.salesInvoice.count({ where });

    // Get invoices with pagination
    const invoices = await prisma.salesInvoice.findMany({
      where,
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
        order: {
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
          select: {
            id: true,
            quantity: true,
            unitPrice: true,
            lineTotal: true,
          },
        },
        payments: {
          select: {
            id: true,
            paymentDate: true,
            amount: true,
            paymentMethod: true,
          },
        },
      },
      orderBy: [
        { id: "desc" },
      ],
      skip,
      take: limit,
    });

    return NextResponse.json({
      invoices,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching sales invoices:", error);
    return NextResponse.json(
      { error: "Failed to fetch sales invoices" },
      { status: 500 }
    );
  }
}

// POST - Create a new sales invoice
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await req.json();

    // Validate required fields
    const requiredFields = ["customerId", "invoiceDate", "dueDate", "lineItems"];
    for (const field of requiredFields) {
      if (!data[field]) {
        return NextResponse.json(
          { error: `${field} is required` },
          { status: 400 }
        );
      }
    }

    if (!Array.isArray(data.lineItems) || data.lineItems.length === 0) {
      return NextResponse.json(
        { error: "At least one line item is required" },
        { status: 400 }
      );
    }

    // Validate customer exists
    const customer = await prisma.customer.findUnique({
      where: { id: parseInt(data.customerId) },
    });

    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    // If order ID provided, validate it exists and belongs to the customer
    let order = null;
    if (data.orderId) {
      order = await prisma.salesOrder.findFirst({
        where: {
          id: parseInt(data.orderId),
          customerId: parseInt(data.customerId),
        },
        include: { lineItems: true },
      });

      if (!order) {
        return NextResponse.json(
          { error: "Order not found or doesn't belong to customer" },
          { status: 404 }
        );
      }
    }

    // Generate invoice number
    const lastInvoice = await prisma.salesInvoice.findFirst({
      orderBy: { id: "desc" },
      select: { invoiceNumber: true },
    });

    let nextNumber = 1;
    if (lastInvoice?.invoiceNumber) {
      const match = lastInvoice.invoiceNumber.match(/INV(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1]) + 1;
      }
    }
    const invoiceNumber = `INV${nextNumber.toString().padStart(6, "0")}`;

    // Validate and process line items
    const processedLineItems = [];
    let subtotal = 0;

    for (const item of data.lineItems) {
      if (!item.inventoryId || !item.quantity || !item.unitPrice) {
        return NextResponse.json(
          { error: "Each line item must have inventoryId, quantity, and unitPrice" },
          { status: 400 }
        );
      }

      // Check if inventory item exists
      const inventory = await prisma.inventory.findUnique({
        where: { id: parseInt(item.inventoryId) },
      });

      if (!inventory) {
        return NextResponse.json(
          { error: `Inventory item with ID ${item.inventoryId} not found` },
          { status: 404 }
        );
      }

      const quantity = parseFloat(item.quantity);
      const unitPrice = parseFloat(item.unitPrice);
      const discountPercent = parseFloat(item.discountPercent || 0);
      const lineTotal = quantity * unitPrice * (1 - discountPercent / 100);

      subtotal += lineTotal;

      processedLineItems.push({
        inventoryId: parseInt(item.inventoryId),
        orderLineId: item.orderLineId ? parseInt(item.orderLineId) : null,
        quantity,
        unitPrice,
        discountPercent,
        lineTotal,
        notes: item.notes || null,
      });
    }

    // Calculate totals
    const discountAmount = parseFloat(data.discountAmount || 0);
    const taxAmount = parseFloat(data.taxAmount || 0);
    const totalAmount = subtotal - discountAmount + taxAmount;

    // Create sales invoice
    const invoice = await prisma.salesInvoice.create({
      data: {
        invoiceNumber,
        customerId: parseInt(data.customerId),
        orderId: data.orderId ? parseInt(data.orderId) : null,
        invoiceDate: new Date(data.invoiceDate),
        dueDate: new Date(data.dueDate),
        status: "sent",
        paymentStatus: "pending",
        subtotal,
        discountAmount,
        taxAmount,
        totalAmount,
        paidAmount: 0,
        balanceAmount: totalAmount,
        notes: data.notes || null,
        terms: data.terms || null,
        createdBy: session.user.id,
        lineItems: {
          create: processedLineItems,
        },
      },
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
        order: {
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

    // If created from order, update order line quantities invoiced
    if (order) {
      for (const lineItem of processedLineItems) {
        if (lineItem.orderLineId) {
          const orderLine = order.lineItems.find(ol => ol.id === lineItem.orderLineId);
          if (orderLine) {
            const newQuantityInvoiced = parseFloat(orderLine.quantityInvoiced.toString()) + lineItem.quantity;
            await prisma.salesOrderLine.update({
              where: { id: lineItem.orderLineId },
              data: { quantityInvoiced: newQuantityInvoiced },
            });
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      invoice,
      message: "Sales invoice created successfully",
    });
  } catch (error) {
    console.error("Error creating sales invoice:", error);
    return NextResponse.json(
      { error: "Failed to create sales invoice" },
      { status: 500 }
    );
  }
}