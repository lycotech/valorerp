import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get all goods receipt notes or filter
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const supplierId = searchParams.get("supplierId");
    const purchaseOrderId = searchParams.get("purchaseOrderId");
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
    
    if (purchaseOrderId) {
      where.purchaseOrderId = parseInt(purchaseOrderId);
    }
    
    if (search) {
      where.OR = [
        { grnNumber: { contains: search, mode: "insensitive" } },
        { supplier: { supplierName: { contains: search, mode: "insensitive" } } },
        { supplier: { supplierCode: { contains: search, mode: "insensitive" } } },
        { notes: { contains: search, mode: "insensitive" } },
      ];
    }

    // Get total count for pagination
    const totalCount = await prisma.goodsReceiptNote.count({ where });

    // Get GRNs with pagination
    const grns = await prisma.goodsReceiptNote.findMany({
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
            orderDate: true,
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
            quantityReceived: true,
          },
        },
      },
      orderBy: [
        { receiptDate: "desc" },
        { id: "desc" },
      ],
      skip,
      take: limit,
    });

    return NextResponse.json({
      grns,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching goods receipt notes:", error);
    return NextResponse.json(
      { error: "Failed to fetch goods receipt notes" },
      { status: 500 }
    );
  }
}

// POST - Create a new goods receipt note
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await req.json();

    // Validate required fields
    const requiredFields = ["supplierId", "receiptDate", "warehouseName", "lineItems"];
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

    // Generate GRN number
    const lastGRN = await prisma.goodsReceiptNote.findFirst({
      orderBy: { id: "desc" },
      select: { grnNumber: true },
    });

    let nextNumber = 1;
    if (lastGRN?.grnNumber) {
      const match = lastGRN.grnNumber.match(/GRN(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1]) + 1;
      }
    }
    const grnNumber = `GRN${nextNumber.toString().padStart(6, "0")}`;

    // Validate and process line items
    const processedLineItems = [];

    for (const item of data.lineItems) {
      if (!item.inventoryId || !item.quantityReceived) {
        return NextResponse.json(
          { error: "Each line item must have inventoryId and quantityReceived" },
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

      const quantityReceived = parseFloat(item.quantityReceived);

      processedLineItems.push({
        inventoryId: parseInt(item.inventoryId),
        purchaseOrderLineId: item.purchaseOrderLineId ? parseInt(item.purchaseOrderLineId) : null,
        quantityReceived,
        notes: item.notes || null,
      });
    }

    // Create GRN
    const grn = await prisma.goodsReceiptNote.create({
      data: {
        grnNumber,
        supplierId: parseInt(data.supplierId),
        purchaseOrderId: data.purchaseOrderId ? parseInt(data.purchaseOrderId) : null,
        receiptDate: new Date(data.receiptDate),
        warehouseName: data.warehouseName,
        status: "completed",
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

    // Update purchase order line quantities received
    if (purchaseOrder) {
      for (const lineItem of processedLineItems) {
        if (lineItem.purchaseOrderLineId) {
          const orderLine = purchaseOrder.lineItems.find(ol => ol.id === lineItem.purchaseOrderLineId);
          if (orderLine) {
            const newQuantityReceived = parseFloat(orderLine.quantityReceived.toString()) + lineItem.quantityReceived;
            await prisma.purchaseOrderLine.update({
              where: { id: lineItem.purchaseOrderLineId },
              data: { quantityReceived: newQuantityReceived },
            });
          }
        }
      }

      // Check if all items are fully received and update PO status
      const updatedPO = await prisma.purchaseOrder.findUnique({
        where: { id: purchaseOrder.id },
        include: { lineItems: true },
      });

      if (updatedPO) {
        const isFullyReceived = updatedPO.lineItems.every(
          (item) => parseFloat(item.quantityReceived.toString()) >= parseFloat(item.quantity.toString())
        );

        if (isFullyReceived && updatedPO.status !== "completed") {
          await prisma.purchaseOrder.update({
            where: { id: purchaseOrder.id },
            data: { status: "completed" },
          });
        }
      }
    }

    return NextResponse.json({
      success: true,
      grn,
      message: "Goods receipt note created successfully",
    });
  } catch (error) {
    console.error("Error creating goods receipt note:", error);
    return NextResponse.json(
      { error: "Failed to create goods receipt note" },
      { status: 500 }
    );
  }
}