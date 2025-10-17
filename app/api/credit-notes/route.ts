import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { createCreditNoteJournalEntry } from "@/lib/services/journal-entry-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/credit-notes - List all credit notes with filters
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const customerId = searchParams.get("customerId");
    const status = searchParams.get("status");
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
    
    if (startDate || endDate) {
      where.issueDate = {};
      if (startDate) where.issueDate.gte = new Date(startDate);
      if (endDate) where.issueDate.lte = new Date(endDate);
    }

    // Fetch credit notes with related data
    const [creditNotes, total] = await Promise.all([
      prisma.creditNote.findMany({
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
          return: {
            select: {
              id: true,
              returnNumber: true,
              returnDate: true,
              reason: true,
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
          allocations: {
            include: {
              invoice: {
                select: {
                  id: true,
                  invoiceNumber: true,
                },
              },
            },
          },
        },
        orderBy: { issueDate: "desc" },
        skip,
        take: limit,
      }),
      prisma.creditNote.count({ where }),
    ]);

    return NextResponse.json({
      creditNotes,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching credit notes:", error);
    return NextResponse.json(
      { error: "Failed to fetch credit notes" },
      { status: 500 }
    );
  }
}

// POST /api/credit-notes - Create new credit note
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const {
      customerId,
      invoiceId,
      returnId,
      reason,
      notes,
      terms,
      lineItems,
    } = body;

    // Validate required fields
    if (!customerId || !reason || !lineItems || lineItems.length === 0) {
      return NextResponse.json(
        { error: "Customer ID, reason, and line items are required" },
        { status: 400 }
      );
    }

    // If returnId is provided, fetch return details
    let salesReturn = null;
    let invoice = null;
    let currencyId = null;
    let exchangeRate = null;

    if (returnId) {
      salesReturn = await prisma.salesReturn.findUnique({
        where: { id: returnId },
        include: {
          invoice: {
            include: { currency: true },
          },
        },
      });

      if (!salesReturn) {
        return NextResponse.json(
          { error: "Sales return not found" },
          { status: 404 }
        );
      }

      currencyId = salesReturn.currencyId;
      exchangeRate = salesReturn.exchangeRate;
      invoice = salesReturn.invoice;
    } else if (invoiceId) {
      // Direct credit note from invoice
      invoice = await prisma.salesInvoice.findUnique({
        where: { id: invoiceId },
        include: { currency: true },
      });

      if (!invoice) {
        return NextResponse.json(
          { error: "Invoice not found" },
          { status: 404 }
        );
      }

      currencyId = invoice.currencyId;
      exchangeRate = invoice.exchangeRate;
    }

    // Generate credit note number
    const latestCreditNote = await prisma.creditNote.findFirst({
      orderBy: { id: "desc" },
      select: { creditNoteNumber: true },
    });

    const nextNumber = latestCreditNote
      ? parseInt(latestCreditNote.creditNoteNumber.replace("CN-", "")) + 1
      : 1;
    const creditNoteNumber = `CN-${String(nextNumber).padStart(6, "0")}`;

    // Calculate totals
    let subtotal = 0;
    let taxAmount = 0;

    const processedLineItems = lineItems.map((item: any) => {
      const lineTotal = parseFloat(item.unitPrice) * parseFloat(item.quantity);
      subtotal += lineTotal;
      
      // Calculate tax (10% default or from invoice if available)
      const taxRate = invoice 
        ? parseFloat(invoice.taxAmount.toString()) / parseFloat(invoice.subtotal.toString())
        : 0.1;
      const itemTax = lineTotal * taxRate;
      taxAmount += itemTax;

      return {
        inventoryId: item.inventoryId,
        returnLineId: item.returnLineId,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal,
        notes: item.notes,
      };
    });

    const totalAmount = subtotal + taxAmount;

    // Calculate base currency total if applicable
    const baseCurrencyTotal = invoice?.baseCurrencyTotal && invoice?.totalAmount
      ? (totalAmount / parseFloat(invoice.totalAmount.toString())) * parseFloat(invoice.baseCurrencyTotal.toString())
      : null;

    // Create credit note with line items
    const creditNote = await prisma.creditNote.create({
      data: {
        creditNoteNumber,
        customerId,
        invoiceId: invoiceId || null,
        returnId: returnId || null,
        status: "draft",
        currencyId,
        exchangeRate,
        subtotal,
        taxAmount,
        totalAmount,
        balanceAmount: totalAmount, // Initially, full amount is available
        baseCurrencyTotal,
        reason,
        notes,
        terms,
        createdBy: session.user.id,
        lineItems: {
          create: processedLineItems,
        },
      },
      include: {
        customer: true,
        invoice: true,
        return: true,
        currency: true,
        lineItems: {
          include: {
            inventory: true,
          },
        },
      },
    });

    // If from return, mark return as having credit note generated
    if (returnId && salesReturn) {
      await prisma.salesReturn.update({
        where: { id: returnId },
        data: { creditNoteGenerated: true },
      });
    }

    return NextResponse.json(creditNote, { status: 201 });
  } catch (error) {
    console.error("Error creating credit note:", error);
    return NextResponse.json(
      { error: "Failed to create credit note" },
      { status: 500 }
    );
  }
}
