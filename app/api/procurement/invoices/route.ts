import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get all purchase invoices or filter
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const paymentStatus = searchParams.get("paymentStatus");
    const supplierId = searchParams.get("supplierId");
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
    
    if (supplierId) {
      where.supplierId = parseInt(supplierId);
    }
    
    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: "insensitive" } },
        { supplier: { supplierName: { contains: search, mode: "insensitive" } } },
        { supplier: { supplierCode: { contains: search, mode: "insensitive" } } },
        { notes: { contains: search, mode: "insensitive" } },
      ];
    }

    // Get total count for pagination
    const totalCount = await prisma.purchaseInvoice.count({ where });

    // Get invoices with pagination
    const invoices = await prisma.purchaseInvoice.findMany({
      where,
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
        { invoiceDate: "desc" },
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
    console.error("Error fetching purchase invoices:", error);
    return NextResponse.json(
      { error: "Failed to fetch purchase invoices" },
      { status: 500 }
    );
  }
}

// POST - Create a new purchase invoice
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await req.json();

    // Validate required fields
    const requiredFields = ["supplierId", "invoiceDate", "dueDate", "lineItems"];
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

    // Validate supplier exists
    const supplier = await prisma.supplier.findUnique({
      where: { id: parseInt(data.supplierId) },
    });

    if (!supplier) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    }

    // If purchase order ID provided, validate it
    let purchaseOrder = null;
    if (data.purchaseOrderId) {
      purchaseOrder = await prisma.purchaseOrder.findFirst({
        where: {
          id: parseInt(data.purchaseOrderId),
          supplierId: parseInt(data.supplierId),
        },
        include: { lineItems: true },
      });

      if (!purchaseOrder) {
        return NextResponse.json(
          { error: "Purchase order not found or doesn't belong to supplier" },
          { status: 404 }
        );
      }
    }

    // Generate invoice number
    const lastInvoice = await prisma.purchaseInvoice.findFirst({
      orderBy: { id: "desc" },
      select: { invoiceNumber: true },
    });

    let nextNumber = 1;
    if (lastInvoice?.invoiceNumber) {
      const match = lastInvoice.invoiceNumber.match(/PINV(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1]) + 1;
      }
    }
    const invoiceNumber = `PINV${nextNumber.toString().padStart(6, "0")}`;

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
        purchaseOrderLineId: item.purchaseOrderLineId ? parseInt(item.purchaseOrderLineId) : null,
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

    // Create purchase invoice
    const invoice = await prisma.purchaseInvoice.create({
      data: {
        invoiceNumber,
        supplierId: parseInt(data.supplierId),
        purchaseOrderId: data.purchaseOrderId ? parseInt(data.purchaseOrderId) : null,
        invoiceDate: new Date(data.invoiceDate),
        dueDate: new Date(data.dueDate),
        status: "pending",
        paymentStatus: "pending",
        subtotal,
        discountAmount,
        taxAmount,
        totalAmount,
        paidAmount: 0,
        balanceAmount: totalAmount,
        notes: data.notes || null,
        createdBy: session.user.id,
        lineItems: {
          create: processedLineItems,
        },
      },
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

    // If created from purchase order, update order line quantities invoiced
    if (purchaseOrder) {
      for (const lineItem of processedLineItems) {
        if (lineItem.purchaseOrderLineId) {
          const orderLine = purchaseOrder.lineItems.find(ol => ol.id === lineItem.purchaseOrderLineId);
          if (orderLine) {
            const newQuantityInvoiced = parseFloat(orderLine.quantityInvoiced.toString()) + lineItem.quantity;
            await prisma.purchaseOrderLine.update({
              where: { id: lineItem.purchaseOrderLineId },
              data: { quantityInvoiced: newQuantityInvoiced },
            });
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      invoice,
      message: "Purchase invoice created successfully",
    });
  } catch (error) {
    console.error("Error creating purchase invoice:", error);
    return NextResponse.json(
      { error: "Failed to create purchase invoice" },
      { status: 500 }
    );
  }
}