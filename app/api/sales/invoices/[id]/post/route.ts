import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { createSalesInvoiceJournalEntry } from "@/lib/financial-integration";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST - Post Sales Invoice
 * 
 * Posts the invoice to financial system by creating journal entry:
 * DR Accounts Receivable
 *    CR Sales Revenue
 *    CR Sales Tax Payable (if applicable)
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const invoiceId = parseInt(id);

    if (isNaN(invoiceId)) {
      return NextResponse.json({ error: "Invalid invoice ID" }, { status: 400 });
    }

    // Fetch invoice
    const invoice = await prisma.salesInvoice.findUnique({
      where: { id: invoiceId },
      include: {
        customer: true,
        lineItems: true,
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: "Sales invoice not found" }, { status: 404 });
    }

    // Check if already posted
    if (invoice.status === "posted") {
      return NextResponse.json(
        { error: "Invoice is already posted" },
        { status: 400 }
      );
    }

    // Validate invoice has line items
    if (invoice.lineItems.length === 0) {
      return NextResponse.json(
        { error: "Cannot post invoice without line items" },
        { status: 400 }
      );
    }

    // Create journal entry
    const result = await createSalesInvoiceJournalEntry(
      invoiceId,
      session.user.id
    );

    if (!result.success) {
      return NextResponse.json(
        { 
          error: "Failed to create journal entry", 
          details: result.error 
        },
        { status: 500 }
      );
    }

    // Update invoice status to posted
    const updatedInvoice = await prisma.salesInvoice.update({
      where: { id: invoiceId },
      data: {
        status: "posted",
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
      invoice: updatedInvoice,
      journalEntry: {
        id: result.journalEntryId,
        entryNumber: result.entryNumber,
      },
      message: "Sales invoice posted successfully and journal entry created",
    });
  } catch (error) {
    console.error("Error posting sales invoice:", error);
    return NextResponse.json(
      { error: "Failed to post sales invoice" },
      { status: 500 }
    );
  }
}
