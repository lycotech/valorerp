import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get all sales orders or filter by status/customer
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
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
    
    if (customerId) {
      where.customerId = parseInt(customerId);
    }
    
    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: "insensitive" } },
        { customer: { customerName: { contains: search, mode: "insensitive" } } },
        { customer: { customerCode: { contains: search, mode: "insensitive" } } },
        { notes: { contains: search, mode: "insensitive" } },
      ];
    }

    // Get total count for pagination
    const totalCount = await prisma.salesOrder.count({ where });

    // Get orders with pagination
    const orders = await prisma.salesOrder.findMany({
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
          select: {
            id: true,
            quantity: true,
            unitPrice: true,
            lineTotal: true,
          },
        },
        invoices: {
          select: {
            id: true,
            invoiceNumber: true,
            status: true,
            totalAmount: true,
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
      orders,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching sales orders:", error);
    return NextResponse.json(
      { error: "Failed to fetch sales orders" },
      { status: 500 }
    );
  }
}

// POST - Create a new sales order
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await req.json();

    // Validate required fields
    const requiredFields = ["customerId", "orderDate", "lineItems"];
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

    // If quotation ID provided, validate it exists and belongs to the customer
    let quotation = null;
    if (data.quotationId) {
      quotation = await prisma.salesQuotation.findFirst({
        where: {
          id: parseInt(data.quotationId),
          customerId: parseInt(data.customerId),
        },
      });

      if (!quotation) {
        return NextResponse.json(
          { error: "Quotation not found or doesn't belong to customer" },
          { status: 404 }
        );
      }
    }

    // Generate order number
    const lastOrder = await prisma.salesOrder.findFirst({
      orderBy: { id: "desc" },
      select: { orderNumber: true },
    });

    let nextNumber = 1;
    if (lastOrder?.orderNumber) {
      const match = lastOrder.orderNumber.match(/SO(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1]) + 1;
      }
    }
    const orderNumber = `SO${nextNumber.toString().padStart(6, "0")}`;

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
        quantity,
        unitPrice,
        discountPercent,
        lineTotal,
        quantityDelivered: 0, // Initially no items delivered
        quantityInvoiced: 0, // Initially no items invoiced
        notes: item.notes || null,
      });
    }

    // Calculate totals
    const discountAmount = parseFloat(data.discountAmount || 0);
    const taxAmount = parseFloat(data.taxAmount || 0);
    const totalAmount = subtotal - discountAmount + taxAmount;

    // Create sales order
    const order = await prisma.salesOrder.create({
      data: {
        orderNumber,
        customerId: parseInt(data.customerId),
        quotationId: data.quotationId ? parseInt(data.quotationId) : null,
        orderDate: new Date(data.orderDate),
        requiredDate: data.requiredDate ? new Date(data.requiredDate) : null,
        status: "pending",
        subtotal,
        discountAmount,
        taxAmount,
        totalAmount,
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

    // If created from quotation, update quotation status
    if (quotation) {
      await prisma.salesQuotation.update({
        where: { id: quotation.id },
        data: { status: "completed" },
      });
    }

    return NextResponse.json({
      success: true,
      order,
      message: "Sales order created successfully",
    });
  } catch (error) {
    console.error("Error creating sales order:", error);
    return NextResponse.json(
      { error: "Failed to create sales order" },
      { status: 500 }
    );
  }
}