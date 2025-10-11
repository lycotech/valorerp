import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get a single customer payment by ID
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

    const payment = await prisma.customerPayment.findUnique({
      where: { id: paymentId },
      include: {
        customer: {
          select: {
            id: true,
            customerCode: true,
            customerName: true,
            contactPerson: true,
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
      return NextResponse.json({ error: "Customer payment not found" }, { status: 404 });
    }

    return NextResponse.json({ payment });
  } catch (error) {
    console.error("Error fetching customer payment:", error);
    return NextResponse.json(
      { error: "Failed to fetch customer payment" },
      { status: 500 }
    );
  }
}

// PATCH - Update a customer payment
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
    const existing = await prisma.customerPayment.findUnique({
      where: { id: paymentId },
      include: { invoice: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Customer payment not found" }, { status: 404 });
    }

    let updatedData: any = {};

    // Update basic fields if provided
    if (data.paymentDate) updatedData.paymentDate = new Date(data.paymentDate);
    if (data.paymentMethod) updatedData.paymentMethod = data.paymentMethod;
    if (data.reference !== undefined) updatedData.reference = data.reference;
    if (data.notes !== undefined) updatedData.notes = data.notes;

    // Handle amount change
    if (data.amount !== undefined) {
      const newAmount = parseFloat(data.amount);
      const oldAmount = parseFloat(existing.amount.toString());

      if (newAmount <= 0) {
        return NextResponse.json(
          { error: "Payment amount must be greater than zero" },
          { status: 400 }
        );
      }

      // If payment is against an invoice, validate new amount
      if (existing.invoice) {
        const invoice = existing.invoice;
        const currentPaidAmount = parseFloat(invoice.paidAmount.toString());
        const adjustedPaidAmount = currentPaidAmount - oldAmount + newAmount;
        const totalAmount = parseFloat(invoice.totalAmount.toString());

        if (adjustedPaidAmount > totalAmount) {
          return NextResponse.json(
            { error: `Payment amount would exceed invoice total of ${totalAmount}` },
            { status: 400 }
          );
        }

        // Update invoice balances
        const newBalanceAmount = totalAmount - adjustedPaidAmount;
        let newPaymentStatus = "partial";
        if (newBalanceAmount <= 0) {
          newPaymentStatus = "paid";
        } else if (adjustedPaidAmount === 0) {
          newPaymentStatus = "pending";
        }

        await prisma.salesInvoice.update({
          where: { id: invoice.id },
          data: {
            paidAmount: adjustedPaidAmount,
            balanceAmount: Math.max(0, newBalanceAmount),
            paymentStatus: newPaymentStatus as any,
          },
        });
      }

      updatedData.amount = newAmount;
    }

    // Update payment
    const payment = await prisma.customerPayment.update({
      where: { id: paymentId },
      data: updatedData,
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
            paidAmount: true,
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
      message: "Customer payment updated successfully",
    });
  } catch (error) {
    console.error("Error updating customer payment:", error);
    return NextResponse.json(
      { error: "Failed to update customer payment" },
      { status: 500 }
    );
  }
}

// DELETE - Delete a customer payment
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
    const existing = await prisma.customerPayment.findUnique({
      where: { id: paymentId },
      include: { invoice: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Customer payment not found" }, { status: 404 });
    }

    // If payment is against an invoice, update invoice balances
    if (existing.invoice) {
      const invoice = existing.invoice;
      const paymentAmount = parseFloat(existing.amount.toString());
      const newPaidAmount = parseFloat(invoice.paidAmount.toString()) - paymentAmount;
      const newBalanceAmount = parseFloat(invoice.totalAmount.toString()) - newPaidAmount;

      let newPaymentStatus = "partial";
      if (newBalanceAmount >= parseFloat(invoice.totalAmount.toString())) {
        newPaymentStatus = "pending";
      } else if (newBalanceAmount <= 0) {
        newPaymentStatus = "paid";
      }

      await prisma.salesInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: Math.max(0, newPaidAmount),
          balanceAmount: Math.max(0, newBalanceAmount),
          paymentStatus: newPaymentStatus as any,
        },
      });
    }

    // Delete payment
    await prisma.customerPayment.delete({
      where: { id: paymentId },
    });

    return NextResponse.json({
      success: true,
      message: "Customer payment deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting customer payment:", error);
    return NextResponse.json(
      { error: "Failed to delete customer payment" },
      { status: 500 }
    );
  }
}