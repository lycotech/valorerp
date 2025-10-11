import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { createSupplierPaymentJournalEntry } from "@/lib/financial-integration";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET - Get all supplier payments or filter
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const supplierId = searchParams.get("supplierId");
    const invoiceId = searchParams.get("invoiceId");
    const paymentMethod = searchParams.get("paymentMethod");
    const search = searchParams.get("search");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const skip = (page - 1) * limit;

    // Build filter conditions
    const where: any = {};
    
    if (supplierId) {
      where.supplierId = parseInt(supplierId);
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
        { supplier: { supplierName: { contains: search, mode: "insensitive" } } },
        { supplier: { supplierCode: { contains: search, mode: "insensitive" } } },
        { reference: { contains: search, mode: "insensitive" } },
        { notes: { contains: search, mode: "insensitive" } },
      ];
    }

    // Get total count for pagination
    const totalCount = await prisma.supplierPayment.count({ where });

    // Get payments with pagination
    const payments = await prisma.supplierPayment.findMany({
      where,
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
    console.error("Error fetching supplier payments:", error);
    return NextResponse.json(
      { error: "Failed to fetch supplier payments" },
      { status: 500 }
    );
  }
}

// POST - Create a new supplier payment
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await req.json();

    // Validate required fields
    const requiredFields = ["supplierId", "paymentDate", "paymentMethod", "amount"];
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

    // Validate supplier exists
    const supplier = await prisma.supplier.findUnique({
      where: { id: parseInt(data.supplierId) },
    });

    if (!supplier) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    }

    // If invoice ID provided, validate it exists and belongs to the supplier
    let invoice = null;
    if (data.invoiceId) {
      invoice = await prisma.purchaseInvoice.findFirst({
        where: {
          id: parseInt(data.invoiceId),
          supplierId: parseInt(data.supplierId),
        },
      });

      if (!invoice) {
        return NextResponse.json(
          { error: "Invoice not found or doesn't belong to supplier" },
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
    const lastPayment = await prisma.supplierPayment.findFirst({
      orderBy: { id: "desc" },
      select: { paymentNumber: true },
    });

    let nextNumber = 1;
    if (lastPayment?.paymentNumber) {
      const match = lastPayment.paymentNumber.match(/SPAY(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1]) + 1;
      }
    }
    const paymentNumber = `SPAY${nextNumber.toString().padStart(6, "0")}`;

    // Create payment
    const payment = await prisma.supplierPayment.create({
      data: {
        paymentNumber,
        supplierId: parseInt(data.supplierId),
        invoiceId: data.invoiceId ? parseInt(data.invoiceId) : null,
        paymentDate: new Date(data.paymentDate),
        paymentMethod: data.paymentMethod,
        amount,
        reference: data.reference || null,
        notes: data.notes || null,
        createdBy: session.user.id,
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

      await prisma.purchaseInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaidAmount,
          balanceAmount: Math.max(0, newBalanceAmount),
          paymentStatus: newPaymentStatus as any,
        },
      });
    }

    // Create journal entry for the payment
    const jeResult = await createSupplierPaymentJournalEntry(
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
      message: "Supplier payment created successfully" + 
        (jeResult.success ? " and posted to general ledger" : ""),
    });
  } catch (error) {
    console.error("Error creating supplier payment:", error);
    return NextResponse.json(
      { error: "Failed to create supplier payment" },
      { status: 500 }
    );
  }
}