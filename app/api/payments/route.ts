/**
 * Customer Payments API
 * GET /api/payments - List all payments with filters
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const customerId = searchParams.get('customerId');
    const invoiceId = searchParams.get('invoiceId');
    const paymentMethod = searchParams.get('paymentMethod');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');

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

    if (startDate || endDate) {
      where.paymentDate = {};
      if (startDate) {
        where.paymentDate.gte = new Date(startDate);
      }
      if (endDate) {
        where.paymentDate.lte = new Date(endDate);
      }
    }

    const [payments, total] = await Promise.all([
      prisma.customerPayment.findMany({
        where,
        include: {
          customer: {
            select: {
              id: true,
              customerName: true,
              customerCode: true,
            },
          },
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              totalAmount: true,
            },
          },
          creator: {
            select: {
              id: true,
              username: true,
              email: true,
            },
          },
        },
        orderBy: {
          paymentDate: 'desc',
        },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.customerPayment.count({ where }),
    ]);

    return NextResponse.json({
      payments,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error('Error fetching payments:', error);
    return NextResponse.json(
      { error: 'Failed to fetch payments', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * POST /api/payments - Create a new payment
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      customerId,
      invoiceId,
      paymentDate,
      paymentMethod,
      amount,
      reference,
      notes,
    } = body;

    // Validation
    if (!customerId || !paymentMethod || !amount) {
      return NextResponse.json(
        { error: 'Missing required fields: customerId, paymentMethod, amount' },
        { status: 400 }
      );
    }

    if (amount <= 0) {
      return NextResponse.json(
        { error: 'Amount must be greater than zero' },
        { status: 400 }
      );
    }

    // If invoice is specified, validate it
    if (invoiceId) {
      const invoice = await prisma.salesInvoice.findUnique({
        where: { id: invoiceId },
        include: {
          payments: true,
        },
      });

      if (!invoice) {
        return NextResponse.json(
          { error: 'Invoice not found' },
          { status: 404 }
        );
      }

      if (invoice.customerId !== customerId) {
        return NextResponse.json(
          { error: 'Invoice does not belong to this customer' },
          { status: 400 }
        );
      }

      // Calculate total payments already made
      const totalPaid = invoice.payments.reduce(
        (sum, payment) => sum + Number(payment.amount),
        0
      );

      const remainingAmount = Number(invoice.totalAmount) - totalPaid;

      if (amount > remainingAmount) {
        return NextResponse.json(
          {
            error: `Payment amount (${amount}) exceeds remaining balance (${remainingAmount})`,
          },
          { status: 400 }
        );
      }
    }

    // Generate payment number
    const lastPayment = await prisma.customerPayment.findFirst({
      orderBy: { id: 'desc' },
      select: { paymentNumber: true },
    });

    let nextNumber = 1;
    if (lastPayment) {
      const match = lastPayment.paymentNumber.match(/PAY-(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1]) + 1;
      }
    }

    const paymentNumber = `PAY-${String(nextNumber).padStart(6, '0')}`;

    // Create payment
    const payment = await prisma.customerPayment.create({
      data: {
        paymentNumber,
        customerId,
        invoiceId: invoiceId || null,
        paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
        paymentMethod,
        amount,
        reference,
        notes,
        createdBy: session.user.id,
      },
      include: {
        customer: {
          select: {
            id: true,
            customerName: true,
            customerCode: true,
          },
        },
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            totalAmount: true,
          },
        },
      },
    });

    return NextResponse.json(payment, { status: 201 });
  } catch (error: any) {
    console.error('Error creating payment:', error);
    return NextResponse.json(
      { error: 'Failed to create payment', details: error.message },
      { status: 500 }
    );
  }
}
