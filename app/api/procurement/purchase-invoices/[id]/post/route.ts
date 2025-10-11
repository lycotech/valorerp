import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { createPurchaseInvoiceJournalEntry } from "@/lib/financial-integration";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST - Post Purchase Invoice
 * 
 * Posts the invoice to financial system by creating journal entry:
 * DR Inventory/Expense
 * DR Purchase Tax (VAT) (if applicable)
 *    CR Accounts Payable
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
    const invoice = await prisma.purchaseInvoice.findUnique({
      where: { id: invoiceId },
      include: {
        supplier: true,
        lineItems: true,
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: "Purchase invoice not found" }, { status: 404 });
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
    const result = await createPurchaseInvoiceJournalEntry(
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
    const updatedInvoice = await prisma.purchaseInvoice.update({
      where: { id: invoiceId },
      data: {
        status: "posted",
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
      message: "Purchase invoice posted successfully and journal entry created",
    });
  } catch (error) {
    console.error("Error posting purchase invoice:", error);
    return NextResponse.json(
      { error: "Failed to post purchase invoice" },
      { status: 500 }
    );
  }
}
