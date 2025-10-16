import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { decimalToNumber } from "@/lib/decimal-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/sales-returns - List all sales returns with filters
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const customerId = searchParams.get("customerId");
    const status = searchParams.get("status");
    const reason = searchParams.get("reason");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "50");
    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {};
    
    if (customerId) {
      where.customerId = parseInt(customerId);
    }
    
    if (status) {
      where.status = status;
    }
    
    if (reason) {
      where.reason = reason;
    }
    
    if (startDate || endDate) {
      where.returnDate = {};
      if (startDate) where.returnDate.gte = new Date(startDate);
      if (endDate) where.returnDate.lte = new Date(endDate);
    }

    // Fetch returns with related data
    const [returns, total] = await Promise.all([
      prisma.salesReturn.findMany({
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
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              invoiceDate: true,
              totalAmount: true,
            },
          },
          currency: {
            select: {
              code: true,
              symbol: true,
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
          approver: {
            select: {
              id: true,
              username: true,
              firstName: true,
              lastName: true,
            },
          },
          processor: {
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
        orderBy: { returnDate: "desc" },
        skip,
        take: limit,
      }),
      prisma.salesReturn.count({ where }),
    ]);

    return NextResponse.json({
      returns,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching sales returns:", error);
    return NextResponse.json(
      { error: "Failed to fetch sales returns" },
      { status: 500 }
    );
  }
}

// POST /api/sales-returns - Create new sales return
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      invoiceId,
      reason,
      refundType,
      notes,
      inspectionNotes,
      lineItems,
    } = body;

    // Validate required fields
    if (!invoiceId || !reason || !refundType || !lineItems || lineItems.length === 0) {
      return NextResponse.json(
        { error: "Invoice ID, reason, refund type, and line items are required" },
        { status: 400 }
      );
    }

    // Fetch invoice details
    const invoice = await prisma.salesInvoice.findUnique({
      where: { id: invoiceId },
      include: {
        currency: true,
        lineItems: {
          include: {
            inventory: true,
          },
        },
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    // Generate return number
    const latestReturn = await prisma.salesReturn.findFirst({
      orderBy: { id: "desc" },
      select: { returnNumber: true },
    });

    const nextNumber = latestReturn
      ? parseInt(latestReturn.returnNumber.replace("SR-", "")) + 1
      : 1;
    const returnNumber = `SR-${String(nextNumber).padStart(6, "0")}`;

    // Calculate totals
    let subtotal = 0;
    let taxAmount = 0;

    const processedLineItems = lineItems.map((item: any) => {
      const lineTotal = parseFloat(item.unitPrice) * parseFloat(item.quantityReturned);
      subtotal += lineTotal;
      
      // Calculate tax (assume same tax rate as invoice)
      const taxRate = decimalToNumber(invoice.taxAmount) / decimalToNumber(invoice.subtotal);
      const itemTax = lineTotal * taxRate;
      taxAmount += itemTax;

      return {
        inventoryId: item.inventoryId,
        invoiceLineId: item.invoiceLineId,
        quantityReturned: item.quantityReturned,
        quantityAccepted: item.quantityAccepted || 0,
        quantityRejected: item.quantityRejected || 0,
        unitPrice: item.unitPrice,
        lineTotal,
        condition: item.condition || "pending_inspection",
        notes: item.notes,
      };
    });

    const totalAmount = subtotal + taxAmount;

    // Create sales return with line items
    const salesReturn = await prisma.salesReturn.create({
      data: {
        returnNumber,
        invoiceId,
        customerId: invoice.customerId,
        reason,
        refundType,
        status: "draft",
        currencyId: invoice.currencyId,
        exchangeRate: invoice.exchangeRate,
        subtotal,
        taxAmount,
        totalAmount,
        baseCurrencyTotal: invoice.baseCurrencyTotal
          ? (totalAmount / decimalToNumber(invoice.totalAmount)) * decimalToNumber(invoice.baseCurrencyTotal)
          : null,
        notes,
        inspectionNotes,
        createdBy: session.user.id,
        lineItems: {
          create: processedLineItems,
        },
      },
      include: {
        customer: true,
        invoice: true,
        currency: true,
        lineItems: {
          include: {
            inventory: true,
          },
        },
      },
    });

    return NextResponse.json(salesReturn, { status: 201 });
  } catch (error) {
    console.error("Error creating sales return:", error);
    return NextResponse.json(
      { error: "Failed to create sales return" },
      { status: 500 }
    );
  }
}
