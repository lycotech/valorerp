import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get all purchase orders or filter by status/supplier
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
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
    
    if (supplierId) {
      where.supplierId = parseInt(supplierId);
    }
    
    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: "insensitive" } },
        { supplier: { supplierName: { contains: search, mode: "insensitive" } } },
        { supplier: { supplierCode: { contains: search, mode: "insensitive" } } },
        { notes: { contains: search, mode: "insensitive" } },
      ];
    }

    // Get total count for pagination
    const totalCount = await prisma.purchaseOrder.count({ where });

    // Get orders with pagination
    const orders = await prisma.purchaseOrder.findMany({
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
          select: {
            id: true,
            quantity: true,
            unitPrice: true,
            lineTotal: true,
          },
        },
        goodsReceipts: {
          select: {
            id: true,
            grnNumber: true,
            status: true,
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
    console.error("Error fetching purchase orders:", error);
    return NextResponse.json(
      { error: "Failed to fetch purchase orders" },
      { status: 500 }
    );
  }
}

// POST - Create a new purchase order
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await req.json();

    // Validate required fields
    const requiredFields = ["supplierId", "orderDate", "lineItems"];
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

    // If requisition ID provided, validate it exists
    let requisition = null;
    if (data.requisitionId) {
      requisition = await prisma.purchaseRequisition.findFirst({
        where: {
          id: parseInt(data.requisitionId),
          status: "approved",
        },
      });

      if (!requisition) {
        return NextResponse.json(
          { error: "Requisition not found or not approved" },
          { status: 404 }
        );
      }
    }

    // Generate order number
    const lastOrder = await prisma.purchaseOrder.findFirst({
      orderBy: { id: "desc" },
      select: { orderNumber: true },
    });

    let nextNumber = 1;
    if (lastOrder?.orderNumber) {
      const match = lastOrder.orderNumber.match(/PO(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1]) + 1;
      }
    }
    const orderNumber = `PO${nextNumber.toString().padStart(6, "0")}`;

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
        quantityReceived: 0,
        quantityInvoiced: 0,
        notes: item.notes || null,
      });
    }

    // Calculate totals
    const discountAmount = parseFloat(data.discountAmount || 0);
    const taxAmount = parseFloat(data.taxAmount || 0);
    const totalAmount = subtotal - discountAmount + taxAmount;

    // Create purchase order
    const order = await prisma.purchaseOrder.create({
      data: {
        orderNumber,
        supplierId: parseInt(data.supplierId),
        requisitionId: data.requisitionId ? parseInt(data.requisitionId) : null,
        orderDate: new Date(data.orderDate),
        requiredDate: data.requiredDate ? new Date(data.requiredDate) : null,
        status: "sent",
        paymentStatus: "pending",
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

    // If created from requisition, update requisition status
    if (requisition) {
      await prisma.purchaseRequisition.update({
        where: { id: requisition.id },
        data: { status: "completed" },
      });
    }

    return NextResponse.json({
      success: true,
      order,
      message: "Purchase order created successfully",
    });
  } catch (error) {
    console.error("Error creating purchase order:", error);
    return NextResponse.json(
      { error: "Failed to create purchase order" },
      { status: 500 }
    );
  }
}