import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/credit-notes/[id]/allocate - Allocate credit note to invoice or refund
export async function POST(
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
      invoiceId,
      allocationType, // "invoice_credit", "cash_refund", "account_credit"
      amount,
      reference,
      notes,
    } = body;

    // Validate required fields
    if (!allocationType || !amount) {
      return NextResponse.json(
        { error: "Allocation type and amount are required" },
        { status: 400 }
      );
    }

    if (allocationType === "invoice_credit" && !invoiceId) {
      return NextResponse.json(
        { error: "Invoice ID is required for invoice credit allocation" },
        { status: 400 }
      );
    }

    // Fetch credit note
    const creditNote = await prisma.creditNote.findUnique({
      where: { id },
      include: {
        allocations: true,
        invoice: true,
        customer: true,
      },
    });

    if (!creditNote) {
      return NextResponse.json(
        { error: "Credit note not found" },
        { status: 404 }
      );
    }

    // Check if credit note is valid
    if (creditNote.status === "cancelled") {
      return NextResponse.json(
        { error: "Cannot allocate voided credit note" },
        { status: 400 }
      );
    }

    if (creditNote.status !== "confirmed" && creditNote.status !== "approved") {
      return NextResponse.json(
        { error: "Credit note must be confirmed or approved before allocation" },
        { status: 400 }
      );
    }

    // Check available balance
    const allocationAmount = parseFloat(amount);
    const balanceAmount = parseFloat(creditNote.balanceAmount.toString());

    if (allocationAmount > balanceAmount) {
      return NextResponse.json(
        { error: `Allocation amount (${allocationAmount}) exceeds available balance (${balanceAmount})` },
        { status: 400 }
      );
    }

    // If allocating to invoice, verify invoice exists and belongs to same customer
    let targetInvoice = null;
    if (invoiceId) {
      targetInvoice = await prisma.salesInvoice.findUnique({
        where: { id: invoiceId },
      });

      if (!targetInvoice) {
        return NextResponse.json(
          { error: "Target invoice not found" },
          { status: 404 }
        );
      }

      if (targetInvoice.customerId !== creditNote.customerId) {
        return NextResponse.json(
          { error: "Invoice must belong to the same customer as the credit note" },
          { status: 400 }
        );
      }

      // Check if invoice has balance
      const invoiceBalance = parseFloat(targetInvoice.balanceAmount.toString());
      if (invoiceBalance <= 0) {
        return NextResponse.json(
          { error: "Invoice is already fully paid" },
          { status: 400 }
        );
      }
    }

    // Create allocation
    const allocation = await prisma.creditNoteAllocation.create({
      data: {
        creditNoteId: id,
        invoiceId: invoiceId || null,
        allocationType,
        amount: allocationAmount,
        reference,
        notes,
        createdBy: session.user.id,
      },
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
    });

    // Update credit note balances
    const newAppliedAmount = parseFloat(creditNote.appliedAmount.toString()) + allocationAmount;
    const newBalanceAmount = parseFloat(creditNote.totalAmount.toString()) - newAppliedAmount;

    await prisma.creditNote.update({
      where: { id },
      data: {
        appliedAmount: newAppliedAmount,
        balanceAmount: newBalanceAmount,
        status: newBalanceAmount <= 0 ? "completed" : creditNote.status,
      },
    });

    // If allocated to invoice, update invoice paid amount
    if (invoiceId && targetInvoice) {
      const newPaidAmount = parseFloat(targetInvoice.paidAmount.toString()) + allocationAmount;
      const newInvoiceBalance = parseFloat(targetInvoice.totalAmount.toString()) - newPaidAmount;

      await prisma.salesInvoice.update({
        where: { id: invoiceId },
        data: {
          paidAmount: newPaidAmount,
          balanceAmount: newInvoiceBalance,
          paymentStatus: newInvoiceBalance <= 0 ? "paid" : newInvoiceBalance < parseFloat(targetInvoice.totalAmount.toString()) ? "partial" : "pending",
        },
      });
    }

    // Fetch updated credit note
    const updatedCreditNote = await prisma.creditNote.findUnique({
      where: { id },
      include: {
        customer: true,
        allocations: {
          include: {
            invoice: true,
            creator: {
              select: {
                id: true,
                username: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({
      message: "Credit note allocated successfully",
      allocation,
      creditNote: updatedCreditNote,
    }, { status: 201 });
  } catch (error) {
    console.error("Error allocating credit note:", error);
    return NextResponse.json(
      { error: "Failed to allocate credit note" },
      { status: 500 }
    );
  }
}

// GET /api/credit-notes/[id]/allocate - Get all allocations for a credit note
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

    const allocations = await prisma.creditNoteAllocation.findMany({
      where: { creditNoteId: id },
      include: {
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            invoiceDate: true,
            totalAmount: true,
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
    });

    return NextResponse.json({ allocations });
  } catch (error) {
    console.error("Error fetching credit note allocations:", error);
    return NextResponse.json(
      { error: "Failed to fetch allocations" },
      { status: 500 }
    );
  }
}
