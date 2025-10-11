import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - List all sales quotations with optional search
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const skip = (page - 1) * limit;

    const where = search
      ? {
          OR: [
            { quotationNumber: { contains: search } },
            { customer: { customerName: { contains: search } } },
            { customer: { customerCode: { contains: search } } },
          ],
        }
      : {};

    const [quotations, total] = await Promise.all([
      prisma.salesQuotation.findMany({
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
        orderBy: { quotationDate: "desc" },
        skip,
        take: limit,
      }),
      prisma.salesQuotation.count({ where }),
    ]);

    return NextResponse.json({
      quotations,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching quotations:", error);
    return NextResponse.json(
      { error: "Failed to fetch quotations" },
      { status: 500 }
    );
  }
}

// POST - Create a new sales quotation
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await req.json();

    // Validate required fields
    if (!data.customerId || !data.lineItems || data.lineItems.length === 0) {
      return NextResponse.json(
        { error: "Customer and line items are required" },
        { status: 400 }
      );
    }

    // Generate quotation number (format: QUO-YYYY-NNNN)
    const currentYear = new Date().getFullYear();
    const lastQuotation = await prisma.salesQuotation.findFirst({
      where: {
        quotationNumber: {
          startsWith: `QUO-${currentYear}-`,
        },
      },
      orderBy: { quotationNumber: "desc" },
    });

    let nextNumber = 1;
    if (lastQuotation) {
      const lastNumber = parseInt(lastQuotation.quotationNumber.split("-")[2]);
      nextNumber = lastNumber + 1;
    }

    const quotationNumber = `QUO-${currentYear}-${nextNumber.toString().padStart(4, "0")}`;

    // Calculate totals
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

    // Create quotation with line items
    const quotation = await prisma.salesQuotation.create({
      data: {
        quotationNumber,
        customerId: parseInt(data.customerId),
        quotationDate: data.quotationDate ? new Date(data.quotationDate) : new Date(),
        validUntil: data.validUntil ? new Date(data.validUntil) : null,
        status: data.status || "draft",
        subtotal,
        taxAmount,
        discountAmount,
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
      message: "Sales quotation created successfully",
    });
  } catch (error) {
    console.error("Error creating quotation:", error);
    return NextResponse.json(
      { error: "Failed to create quotation" },
      { status: 500 }
    );
  }
}