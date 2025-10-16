/**
 * Post Customer Payment to GL API
 * POST /api/payments/[id]/post - Post payment to General Ledger
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { createCustomerPaymentJournalEntry } from '@/lib/financial-integration';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resolvedParams = await params;
    const paymentId = parseInt(resolvedParams.id);

    // Get payment details
    const payment = await prisma.customerPayment.findUnique({
      where: { id: paymentId },
      include: {
        customer: true,
        invoice: true,
      },
    });

    if (!payment) {
      return NextResponse.json(
        { error: 'Payment not found' },
        { status: 404 }
      );
    }

    // Check if already posted
    const existingEntry = await prisma.journalEntry.findFirst({
      where: {
        sourceModule: 'payment',
        sourceDocumentId: paymentId,
      },
    });

    if (existingEntry) {
      return NextResponse.json(
        { error: 'Payment has already been posted to GL' },
        { status: 400 }
      );
    }

    // Create journal entry
    const journalEntry = await createCustomerPaymentJournalEntry(
      paymentId,
      session.user.id
    );

    return NextResponse.json({
      success: true,
      message: 'Payment posted to GL successfully',
      journalEntry,
    });
  } catch (error: any) {
    console.error('Error posting payment to GL:', error);
    return NextResponse.json(
      { error: 'Failed to post payment to GL', details: error.message },
      { status: 500 }
    );
  }
}
