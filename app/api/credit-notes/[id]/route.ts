import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { createCreditNoteJournalEntry, reverseCreditNoteJournalEntry } from "@/lib/services/journal-entry-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/credit-notes/[id] - Get single credit note
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: idStr } = await params;
    const id = parseInt(idStr);
    
    const creditNote = await prisma.creditNote.findUnique({
      where: { id },
      include: {
        customer: {
          select: {
            id: true,
            customerCode: true,
            customerName: true,
            email: true,
            phone: true,
            address: true,
            city: true,
            state: true,
            country: true,
            postalCode: true,
          },
        },
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            invoiceDate: true,
            dueDate: true,
            totalAmount: true,
            paidAmount: true,
            balanceAmount: true,
            status: true,
            paymentStatus: true,
          },
        },
        return: {
          select: {
            id: true,
            returnNumber: true,
            returnDate: true,
            reason: true,
            status: true,
            totalAmount: true,
          },
        },
        currency: {
          select: {
            code: true,
            symbol: true,
            name: true,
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
        voider: {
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
                category: true,
              },
            },
            returnLine: {
              select: {
                id: true,
                quantityReturned: true,
                quantityAccepted: true,
                condition: true,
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
                invoiceDate: true,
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
          },
          orderBy: { allocationDate: "desc" },
        },
      },
    });

    if (!creditNote) {
      return NextResponse.json(
        { error: "Credit note not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(creditNote);
  } catch (error) {
    console.error("Error fetching credit note:", error);
    return NextResponse.json(
      { error: "Failed to fetch credit note" },
      { status: 500 }
    );
  }
}

// PUT /api/credit-notes/[id] - Update credit note
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || !session.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: idStr } = await params;
    const id = parseInt(idStr);
    const body = await request.json();
    const {
      status,
      reason,
      notes,
      terms,
      lineItems,
    } = body;

    // Check if credit note exists
    const existingCreditNote = await prisma.creditNote.findUnique({
      where: { id },
      include: { 
        lineItems: true,
        allocations: true,
      },
    });

    if (!existingCreditNote) {
      return NextResponse.json(
        { error: "Credit note not found" },
        { status: 404 }
      );
    }

    // Cannot edit voided or fully allocated credit notes
    if (existingCreditNote.status === "cancelled" && existingCreditNote.voidedBy) {
      return NextResponse.json(
        { error: "Cannot edit voided credit notes" },
        { status: 400 }
      );
    }

    if (existingCreditNote.allocations.length > 0) {
      return NextResponse.json(
        { error: "Cannot edit credit notes with allocations. Void and recreate instead." },
        { status: 400 }
      );
    }

    // Prepare update data
    const updateData: any = {};
    
    if (status) updateData.status = status;
    if (reason) updateData.reason = reason;
    if (notes !== undefined) updateData.notes = notes;
    if (terms !== undefined) updateData.terms = terms;

    // Update line items if provided
    if (lineItems && lineItems.length > 0) {
      // Delete existing line items and create new ones
      await prisma.creditNoteLine.deleteMany({
        where: { creditNoteId: id },
      });

      // Recalculate totals
      let subtotal = 0;
      let taxAmount = 0;

      const processedLineItems = lineItems.map((item: any) => {
        const lineTotal = parseFloat(item.unitPrice) * parseFloat(item.quantity);
        subtotal += lineTotal;
        taxAmount += lineTotal * 0.1; // 10% tax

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
      const appliedAmount = parseFloat(existingCreditNote.appliedAmount.toString());
      
      updateData.subtotal = subtotal;
      updateData.taxAmount = taxAmount;
      updateData.totalAmount = totalAmount;
      updateData.balanceAmount = totalAmount - appliedAmount;
      
      updateData.lineItems = {
        create: processedLineItems,
      };
    }

    // Update credit note
    const updatedCreditNote = await prisma.creditNote.update({
      where: { id },
      data: updateData,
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
        allocations: true,
      },
    });

    // If status changed to "confirmed", create journal entry
    if (status === "confirmed" && existingCreditNote.status !== "confirmed") {
      try {
        const journalEntry = await createCreditNoteJournalEntry(id);
        console.log('Journal entry created for credit note:', journalEntry?.entryNumber);
      } catch (jeError) {
        console.error('Error creating journal entry:', jeError);
        // Note: Credit note was already updated, but JE failed
        return NextResponse.json({
          ...updatedCreditNote,
          journalWarning: 'Credit note confirmed but journal entry creation failed. Please create manually.',
        });
      }
    }

    return NextResponse.json(updatedCreditNote);
  } catch (error) {
    console.error("Error updating credit note:", error);
    return NextResponse.json(
      { error: "Failed to update credit note" },
      { status: 500 }
    );
  }
}

// DELETE /api/credit-notes/[id] - Void credit note (soft delete)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session || !session.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: idStr } = await params;
    const id = parseInt(idStr);
    const body = await request.json();
    const { voidReason } = body;

    // Check if credit note exists
    const existingCreditNote = await prisma.creditNote.findUnique({
      where: { id },
      include: {
        allocations: true,
      },
    });

    if (!existingCreditNote) {
      return NextResponse.json(
        { error: "Credit note not found" },
        { status: 404 }
      );
    }

    // Check if already voided
    if (existingCreditNote.status === "cancelled" && existingCreditNote.voidedBy) {
      return NextResponse.json(
        { error: "Credit note is already voided" },
        { status: 400 }
      );
    }

    // Check if credit note has been allocated
    if (existingCreditNote.allocations.length > 0) {
      return NextResponse.json(
        { error: "Cannot void credit note with allocations. Remove allocations first." },
        { status: 400 }
      );
    }

    // Void credit note (don't actually delete, just mark as cancelled)
    const voidedCreditNote = await prisma.creditNote.update({
      where: { id },
      data: {
        status: "cancelled",
        voidedBy: session.user.id,
        voidedAt: new Date(),
        voidReason: voidReason || "Voided by user",
      },
      include: {
        customer: true,
        voider: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    // If credit note was confirmed, reverse the journal entry
    if (existingCreditNote.status === "confirmed") {
      try {
        const reversalEntry = await reverseCreditNoteJournalEntry(id);
        console.log('Journal entry reversed for voided credit note:', reversalEntry?.entryNumber);
      } catch (jeError) {
        console.error('Error reversing journal entry:', jeError);
        return NextResponse.json({
          message: "Credit note voided but journal entry reversal failed",
          creditNote: voidedCreditNote,
          journalWarning: 'Please reverse the journal entry manually.',
        });
      }
    }

    return NextResponse.json({ 
      message: "Credit note voided successfully",
      creditNote: voidedCreditNote,
    });
  } catch (error) {
    console.error("Error voiding credit note:", error);
    return NextResponse.json(
      { error: "Failed to void credit note" },
      { status: 500 }
    );
  }
}
