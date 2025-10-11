import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get all purchase requisitions or filter by status/requester
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const priority = searchParams.get("priority");
    const requestedBy = searchParams.get("requestedBy");
    const search = searchParams.get("search");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const skip = (page - 1) * limit;

    // Build filter conditions
    const where: any = {};
    
    if (status) {
      where.status = status;
    }
    
    if (priority) {
      where.priority = priority;
    }
    
    if (requestedBy) {
      where.requestedBy = parseInt(requestedBy);
    }
    
    if (search) {
      where.OR = [
        { requisitionNumber: { contains: search, mode: "insensitive" } },
        { notes: { contains: search, mode: "insensitive" } },
      ];
    }

    // Get total count for pagination
    const totalCount = await prisma.purchaseRequisition.count({ where });

    // Get requisitions with pagination
    const requisitions = await prisma.purchaseRequisition.findMany({
      where,
      include: {
        requester: {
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
        lineItems: {
          select: {
            id: true,
            quantity: true,
            estimatedPrice: true,
            lineTotal: true,
          },
        },
        purchaseOrders: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
          },
        },
      },
      orderBy: [
        { priority: "desc" },
        { id: "desc" },
      ],
      skip,
      take: limit,
    });

    return NextResponse.json({
      requisitions,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching purchase requisitions:", error);
    return NextResponse.json(
      { error: "Failed to fetch purchase requisitions" },
      { status: 500 }
    );
  }
}

// POST - Create a new purchase requisition
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await req.json();

    // Validate required fields
    const requiredFields = ["requisitionDate", "lineItems"];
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

    // Generate requisition number
    const lastRequisition = await prisma.purchaseRequisition.findFirst({
      orderBy: { id: "desc" },
      select: { requisitionNumber: true },
    });

    let nextNumber = 1;
    if (lastRequisition?.requisitionNumber) {
      const match = lastRequisition.requisitionNumber.match(/PR(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1]) + 1;
      }
    }
    const requisitionNumber = `PR${nextNumber.toString().padStart(6, "0")}`;

    // Validate and process line items
    const processedLineItems = [];
    let totalAmount = 0;

    for (const item of data.lineItems) {
      if (!item.inventoryId || !item.quantity) {
        return NextResponse.json(
          { error: "Each line item must have inventoryId and quantity" },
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
      const estimatedPrice = item.estimatedPrice ? parseFloat(item.estimatedPrice) : null;
      const lineTotal = estimatedPrice ? quantity * estimatedPrice : null;

      if (lineTotal) {
        totalAmount += lineTotal;
      }

      processedLineItems.push({
        inventoryId: parseInt(item.inventoryId),
        quantity,
        estimatedPrice,
        lineTotal,
        notes: item.notes || null,
      });
    }

    // Create purchase requisition
    const requisition = await prisma.purchaseRequisition.create({
      data: {
        requisitionNumber,
        requestedBy: session.user.id,
        requisitionDate: new Date(data.requisitionDate),
        requiredDate: data.requiredDate ? new Date(data.requiredDate) : null,
        status: "draft",
        priority: data.priority || "medium",
        notes: data.notes || null,
        totalAmount,
        lineItems: {
          create: processedLineItems,
        },
      },
      include: {
        requester: {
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
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      requisition,
      message: "Purchase requisition created successfully",
    });
  } catch (error) {
    console.error("Error creating purchase requisition:", error);
    return NextResponse.json(
      { error: "Failed to create purchase requisition" },
      { status: 500 }
    );
  }
}