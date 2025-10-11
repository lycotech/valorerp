/**
 * Post Supplier Payment to General Ledger
 * POST /api/procurement/payments/[id]/post
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { createSupplierPaymentJournalEntry } from '@/lib/financial-integration';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const paymentId = parseInt(id);

    // Check if payment exists
    const payment = await prisma.supplierPayment.findUnique({
      where: { id: paymentId },
      include: {
        supplier: true,
        invoice: true,
      },
    });

    if (!payment) {
      return NextResponse.json(
        { error: 'Supplier payment not found' },
        { status: 404 }
      );
    }

    // Check if already posted
    const existingEntry = await prisma.journalEntry.findFirst({
      where: {
        sourceModule: 'procurement',
        sourceDocumentId: paymentId,
        sourceDocumentType: 'supplier_payment',
      },
    });

    if (existingEntry) {
      return NextResponse.json(
        { error: 'Supplier payment has already been posted to GL' },
        { status: 400 }
      );
    }

    // Post to GL
    const journalEntry = await createSupplierPaymentJournalEntry(
      paymentId,
      session.user.id
    );

    if (!journalEntry.success) {
      return NextResponse.json(
        { error: journalEntry.error || 'Failed to post payment to GL' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Supplier payment posted to GL successfully',
      journalEntry: {
        id: journalEntry.journalEntryId,
        entryNumber: journalEntry.entryNumber,
      },
    });
  } catch (error: any) {
    console.error('Error posting supplier payment to GL:', error);
    return NextResponse.json(
      { 
        error: 'Failed to post supplier payment to GL',
        details: error.message 
      },
      { status: 500 }
    );
  }
}
