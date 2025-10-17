import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { decimalToNumber } from "@/lib/decimal-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/credit-notes/generate-from-return - Generate credit note from sales return
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { returnId, notes, terms } = body;

    if (!returnId) {
      return NextResponse.json(
        { error: "Return ID is required" },
        { status: 400 }
      );
    }

    // Fetch sales return with details
    const salesReturn = await prisma.salesReturn.findUnique({
      where: { id: returnId },
      include: {
        invoice: {
          include: { currency: true },
        },
        lineItems: {
          include: {
            inventory: true,
          },
        },
        customer: true,
      },
    });

    if (!salesReturn) {
      return NextResponse.json(
        { error: "Sales return not found" },
        { status: 404 }
      );
    }

    // Check if return is approved
    if (salesReturn.status !== "approved" && salesReturn.status !== "completed") {
      return NextResponse.json(
        { error: "Only approved or completed returns can generate credit notes" },
        { status: 400 }
      );
    }

    // Check if credit note already generated
    if (salesReturn.creditNoteGenerated) {
      return NextResponse.json(
        { error: "Credit note already generated for this return" },
        { status: 400 }
      );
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

    // Prepare credit note line items from return line items
    const creditNoteLines = salesReturn.lineItems.map((returnLine) => ({
      inventoryId: returnLine.inventoryId,
      returnLineId: returnLine.id,
      description: `Return: ${returnLine.inventory.itemName} (${salesReturn.returnNumber})`,
      quantity: decimalToNumber(returnLine.quantityAccepted) > 0 
        ? returnLine.quantityAccepted 
        : returnLine.quantityReturned,
      unitPrice: returnLine.unitPrice,
      lineTotal: returnLine.lineTotal,
      notes: returnLine.notes,
    }));

    // Use totals from sales return
    const subtotal = parseFloat(salesReturn.subtotal.toString());
    const taxAmount = parseFloat(salesReturn.taxAmount.toString());
    const totalAmount = parseFloat(salesReturn.totalAmount.toString());

    // Create credit note
    const creditNote = await prisma.creditNote.create({
      data: {
        creditNoteNumber,
        customerId: salesReturn.customerId,
        invoiceId: salesReturn.invoiceId,
        returnId: salesReturn.id,
        status: "confirmed",
        currencyId: salesReturn.currencyId,
        exchangeRate: salesReturn.exchangeRate,
        subtotal,
        taxAmount,
        totalAmount,
        balanceAmount: totalAmount,
        baseCurrencyTotal: salesReturn.baseCurrencyTotal,
        reason: `Credit note for return ${salesReturn.returnNumber}: ${salesReturn.reason}`,
        notes: notes || `Auto-generated from return ${salesReturn.returnNumber}`,
        terms,
        createdBy: session.user.id,
        lineItems: {
          create: creditNoteLines,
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
            returnLine: true,
          },
        },
      },
    });

    // Mark return as having credit note generated
    await prisma.salesReturn.update({
      where: { id: returnId },
      data: { 
        creditNoteGenerated: true,
        status: "completed",
      },
    });

    return NextResponse.json({
      message: "Credit note generated successfully from return",
      creditNote,
    }, { status: 201 });
  } catch (error) {
    console.error("Error generating credit note from return:", error);
    return NextResponse.json(
      { error: "Failed to generate credit note" },
      { status: 500 }
    );
  }
}
