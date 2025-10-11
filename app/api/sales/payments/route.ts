import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { createCustomerPaymentJournalEntry } from "@/lib/financial-integration";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get all customer payments or filter by customer/invoice
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const customerId = searchParams.get("customerId");
    const invoiceId = searchParams.get("invoiceId");
    const paymentMethod = searchParams.get("paymentMethod");
    const search = searchParams.get("search");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const skip = (page - 1) * limit;

    // Build filter conditions
    const where: any = {};
    
    if (customerId) {
      where.customerId = parseInt(customerId);
    }
    
    if (invoiceId) {
      where.invoiceId = parseInt(invoiceId);
    }
    
    if (paymentMethod) {
      where.paymentMethod = paymentMethod;
    }
    
    if (search) {
      where.OR = [
        { paymentNumber: { contains: search, mode: "insensitive" } },
        { customer: { customerName: { contains: search, mode: "insensitive" } } },
        { customer: { customerCode: { contains: search, mode: "insensitive" } } },
        { reference: { contains: search, mode: "insensitive" } },
        { notes: { contains: search, mode: "insensitive" } },
      ];
    }

    // Get total count for pagination
    const totalCount = await prisma.customerPayment.count({ where });

    // Get payments with pagination
    const payments = await prisma.customerPayment.findMany({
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
      orderBy: [
        { paymentDate: "desc" },
        { id: "desc" },
      ],
      skip,
      take: limit,
    });

    return NextResponse.json({
      payments,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching customer payments:", error);
    return NextResponse.json(
      { error: "Failed to fetch customer payments" },
      { status: 500 }
    );
  }
}

// POST - Create a new customer payment
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await req.json();

    // Validate required fields
    const requiredFields = ["customerId", "paymentDate", "paymentMethod", "amount"];
    for (const field of requiredFields) {
      if (!data[field]) {
        return NextResponse.json(
          { error: `${field} is required` },
          { status: 400 }
        );
      }
    }

    const amount = parseFloat(data.amount);
    if (amount <= 0) {
      return NextResponse.json(
        { error: "Payment amount must be greater than zero" },
        { status: 400 }
      );
    }

    // Validate customer exists
    const customer = await prisma.customer.findUnique({
      where: { id: parseInt(data.customerId) },
    });

    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    // If invoice ID provided, validate it exists and belongs to the customer
    let invoice = null;
    if (data.invoiceId) {
      invoice = await prisma.salesInvoice.findFirst({
        where: {
          id: parseInt(data.invoiceId),
          customerId: parseInt(data.customerId),
        },
      });

      if (!invoice) {
        return NextResponse.json(
          { error: "Invoice not found or doesn't belong to customer" },
          { status: 404 }
        );
      }

      // Check if payment amount doesn't exceed invoice balance
      const currentBalance = parseFloat(invoice.balanceAmount.toString());
      if (amount > currentBalance) {
        return NextResponse.json(
          { error: `Payment amount cannot exceed invoice balance of ${currentBalance}` },
          { status: 400 }
        );
      }
    }

    // Generate payment number
    const lastPayment = await prisma.customerPayment.findFirst({
      orderBy: { id: "desc" },
      select: { paymentNumber: true },
    });

    let nextNumber = 1;
    if (lastPayment?.paymentNumber) {
      const match = lastPayment.paymentNumber.match(/PAY(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1]) + 1;
      }
    }
    const paymentNumber = `PAY${nextNumber.toString().padStart(6, "0")}`;

    // Create payment
    const payment = await prisma.customerPayment.create({
      data: {
        paymentNumber,
        customerId: parseInt(data.customerId),
        invoiceId: data.invoiceId ? parseInt(data.invoiceId) : null,
        paymentDate: new Date(data.paymentDate),
        paymentMethod: data.paymentMethod,
        amount,
        reference: data.reference || null,
        notes: data.notes || null,
        createdBy: session.user.id,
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
          },
        },
      },
    });

    // If payment is against an invoice, update invoice balances
    if (invoice) {
      const newPaidAmount = parseFloat(invoice.paidAmount.toString()) + amount;
      const newBalanceAmount = parseFloat(invoice.totalAmount.toString()) - newPaidAmount;
      
      // Determine new payment status
      let newPaymentStatus = "partial";
      if (newBalanceAmount <= 0) {
        newPaymentStatus = "paid";
      } else if (newPaidAmount === 0) {
        newPaymentStatus = "pending";
      }

      await prisma.salesInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaidAmount,
          balanceAmount: Math.max(0, newBalanceAmount),
          paymentStatus: newPaymentStatus as any,
        },
      });
    }

    // Create journal entry for the payment
    const jeResult = await createCustomerPaymentJournalEntry(
      payment.id,
      session.user.id
    );

    if (!jeResult.success) {
      console.warn("Payment created but journal entry failed:", jeResult.error);
      // Don't fail the payment creation, just log the warning
    }

    return NextResponse.json({
      success: true,
      payment,
      journalEntry: jeResult.success ? {
        id: jeResult.journalEntryId,
        entryNumber: jeResult.entryNumber,
      } : null,
      message: "Customer payment created successfully" + 
        (jeResult.success ? " and posted to general ledger" : ""),
    });
  } catch (error) {
    console.error("Error creating customer payment:", error);
    return NextResponse.json(
      { error: "Failed to create customer payment" },
      { status: 500 }
    );
  }
}