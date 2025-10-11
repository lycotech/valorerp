import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get a single supplier payment by ID
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const paymentId = parseInt(id);

    if (isNaN(paymentId)) {
      return NextResponse.json({ error: "Invalid payment ID" }, { status: 400 });
    }

    const payment = await prisma.supplierPayment.findUnique({
      where: { id: paymentId },
      include: {
        supplier: {
          select: {
            id: true,
            supplierCode: true,
            supplierName: true,
            contactPerson: true,
            email: true,
            phone: true,
            address: true,
            paymentTerms: true,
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
            paymentStatus: true,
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

    if (!payment) {
      return NextResponse.json({ error: "Supplier payment not found" }, { status: 404 });
    }

    return NextResponse.json({ payment });
  } catch (error) {
    console.error("Error fetching supplier payment:", error);
    return NextResponse.json(
      { error: "Failed to fetch supplier payment" },
      { status: 500 }
    );
  }
}

// PATCH - Update a supplier payment
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const paymentId = parseInt(id);

    if (isNaN(paymentId)) {
      return NextResponse.json({ error: "Invalid payment ID" }, { status: 400 });
    }

    const data = await req.json();

    // Check if payment exists
    const existing = await prisma.supplierPayment.findUnique({
      where: { id: paymentId },
      include: { invoice: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Supplier payment not found" }, { status: 404 });
    }

    // If amount is being changed and there's a linked invoice, recalculate balance
    if (data.amount && existing.invoice) {
      const oldAmount = parseFloat(existing.amount.toString());
      const newAmount = parseFloat(data.amount);

      if (newAmount <= 0) {
        return NextResponse.json(
          { error: "Payment amount must be greater than zero" },
          { status: 400 }
        );
      }

      const invoice = existing.invoice;
      const currentPaidAmount = parseFloat(invoice.paidAmount.toString());
      const adjustedPaidAmount = currentPaidAmount - oldAmount + newAmount;
      const newBalanceAmount = parseFloat(invoice.totalAmount.toString()) - adjustedPaidAmount;

      if (newBalanceAmount < 0) {
        return NextResponse.json(
          { error: "Payment amount would exceed invoice total" },
          { status: 400 }
        );
      }

      // Update invoice balance
      let newPaymentStatus = "partial";
      if (newBalanceAmount <= 0) {
        newPaymentStatus = "paid";
      } else if (adjustedPaidAmount === 0) {
        newPaymentStatus = "pending";
      }

      await prisma.purchaseInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: adjustedPaidAmount,
          balanceAmount: Math.max(0, newBalanceAmount),
          paymentStatus: newPaymentStatus as any,
        },
      });
    }

    // Update payment
    const updatedData: any = {};
    if (data.paymentDate) updatedData.paymentDate = new Date(data.paymentDate);
    if (data.paymentMethod) updatedData.paymentMethod = data.paymentMethod;
    if (data.amount) updatedData.amount = parseFloat(data.amount);
    if (data.reference !== undefined) updatedData.reference = data.reference;
    if (data.notes !== undefined) updatedData.notes = data.notes;

    const payment = await prisma.supplierPayment.update({
      where: { id: paymentId },
      data: updatedData,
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
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            totalAmount: true,
            balanceAmount: true,
          },
        },
        creator: {
          select: {
            id: true,
            username: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      payment,
      message: "Supplier payment updated successfully",
    });
  } catch (error) {
    console.error("Error updating supplier payment:", error);
    return NextResponse.json(
      { error: "Failed to update supplier payment" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a supplier payment
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Only admins can delete payments
    if (session.user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const paymentId = parseInt(id);

    if (isNaN(paymentId)) {
      return NextResponse.json({ error: "Invalid payment ID" }, { status: 400 });
    }

    // Check if payment exists
    const existing = await prisma.supplierPayment.findUnique({
      where: { id: paymentId },
      include: { invoice: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Supplier payment not found" }, { status: 404 });
    }

    // If linked to invoice, reverse the payment amount
    if (existing.invoice) {
      const invoice = existing.invoice;
      const paymentAmount = parseFloat(existing.amount.toString());
      const newPaidAmount = parseFloat(invoice.paidAmount.toString()) - paymentAmount;
      const newBalanceAmount = parseFloat(invoice.totalAmount.toString()) - newPaidAmount;

      let newPaymentStatus = "partial";
      if (newBalanceAmount <= 0) {
        newPaymentStatus = "paid";
      } else if (newPaidAmount === 0) {
        newPaymentStatus = "pending";
      }

      await prisma.purchaseInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: Math.max(0, newPaidAmount),
          balanceAmount: newBalanceAmount,
          paymentStatus: newPaymentStatus as any,
        },
      });
    }

    // Delete payment
    await prisma.supplierPayment.delete({
      where: { id: paymentId },
    });

    return NextResponse.json({
      success: true,
      message: "Supplier payment deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting supplier payment:", error);
    return NextResponse.json(
      { error: "Failed to delete supplier payment" },
      { status: 500 }
    );
  }
}