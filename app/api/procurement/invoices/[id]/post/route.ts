/**
 * Post Purchase Invoice to General Ledger
 * POST /api/procurement/invoices/[id]/post
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { createPurchaseInvoiceJournalEntry } from '@/lib/financial-integration';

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
    const invoiceId = parseInt(id);

    // Check if invoice exists
    const invoice = await prisma.purchaseInvoice.findUnique({
      where: { id: invoiceId },
      include: {
        supplier: true,
        lineItems: {
          include: {
            inventory: true,
          },
        },
      },
    });

    if (!invoice) {
      return NextResponse.json(
        { error: 'Purchase invoice not found' },
        { status: 404 }
      );
    }

    // Check if already posted
    const existingEntry = await prisma.journalEntry.findFirst({
      where: {
        sourceModule: 'procurement',
        sourceDocumentId: invoiceId,
        sourceDocumentType: 'purchase_invoice',
      },
    });

    if (existingEntry) {
      return NextResponse.json(
        { error: 'Purchase invoice has already been posted to GL' },
        { status: 400 }
      );
    }

    // Verify invoice is in confirmed status
    if (invoice.status !== 'confirmed') {
      return NextResponse.json(
        { error: 'Only confirmed invoices can be posted to GL. Current status: ' + invoice.status },
        { status: 400 }
      );
    }

    // Post to GL
    const journalEntry = await createPurchaseInvoiceJournalEntry(
      invoiceId,
      session.user.id
    );

    return NextResponse.json({
      success: true,
      message: 'Purchase invoice posted to GL successfully',
      journalEntry: {
        id: journalEntry.journalEntryId,
        entryNumber: journalEntry.entryNumber,
      },
    });
  } catch (error: any) {
    console.error('Error posting purchase invoice to GL:', error);
    return NextResponse.json(
      { 
        error: 'Failed to post purchase invoice to GL',
        details: error.message 
      },
      { status: 500 }
    );
  }
}
