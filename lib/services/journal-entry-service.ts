/**
 * Journal Entry Service
 * Handles automatic journal entry creation for credit notes and financial transactions
 */

import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';

/**
 * Create journal entry for a credit note
 * Debit: Sales Returns & Allowances account
 * Credit: Accounts Receivable account
 */
export async function createCreditNoteJournalEntry(creditNoteId: number) {
  try {
    // Fetch the credit note with all details
    const creditNote = await prisma.creditNote.findUnique({
      where: { id: creditNoteId },
      include: {
        customer: true,
        currency: true,
        return: true,
      },
    });

    if (!creditNote) {
      throw new Error('Credit note not found');
    }

    // Only create journal entry for confirmed credit notes
    if (creditNote.status !== 'confirmed') {
      throw new Error('Journal entry can only be created for confirmed credit notes');
    }

    // Check if journal entry already exists
    const existingEntry = await prisma.journalEntry.findFirst({
      where: {
        sourceModule: 'sales',
        sourceDocumentType: 'credit_note',
        referenceNumber: creditNote.creditNoteNumber,
      },
    });

    if (existingEntry) {
      console.log(`Journal entry already exists for credit note ${creditNote.creditNoteNumber}`);
      return existingEntry;
    }

    // Get the required GL accounts
    // Sales Returns & Allowances account (Contra-Revenue)
    const salesReturnsAccount = await prisma.account.findFirst({
      where: {
        OR: [
          { accountCode: '4100' },
          { accountName: { contains: 'Sales Returns' } },
        ],
        accountType: 'revenue',
        isActive: true,
      },
    });

    // Accounts Receivable account (Asset)
    const accountsReceivableAccount = await prisma.account.findFirst({
      where: {
        OR: [
          { accountCode: '1200' },
          { accountName: { contains: 'Accounts Receivable' } },
        ],
        accountType: 'asset',
        isActive: true,
      },
    });

    if (!salesReturnsAccount || !accountsReceivableAccount) {
      throw new Error(
        'Required GL accounts not found. Please set up Sales Returns and Accounts Receivable accounts.'
      );
    }

    // Get current fiscal period
    const currentPeriod = await prisma.fiscalPeriod.findFirst({
      where: {
        startDate: { lte: new Date() },
        endDate: { gte: new Date() },
        status: 'open',
      },
      include: {
        fiscalYear: true,
      },
    });

    if (!currentPeriod) {
      throw new Error('No open fiscal period found. Please ensure fiscal year is set up.');
    }

    const description = `Credit Note ${creditNote.creditNoteNumber} - ${creditNote.customer.customerName}${
      creditNote.return ? ` (Return ${creditNote.return.returnNumber})` : ''
    }`;

    // Create journal entry with lines
    const journalEntry = await prisma.journalEntry.create({
      data: {
        entryNumber: await generateJournalEntryNumber(),
        entryDate: new Date(),
        fiscalYearId: currentPeriod.fiscalYearId,
        fiscalPeriodId: currentPeriod.id,
        sourceModule: 'sales',
        sourceDocumentType: 'credit_note',
        sourceDocumentId: creditNote.id,
        referenceNumber: creditNote.creditNoteNumber,
        description,
        totalDebit: creditNote.totalAmount,
        totalCredit: creditNote.totalAmount,
        currencyId: creditNote.currencyId,
        exchangeRate: creditNote.exchangeRate || new Prisma.Decimal(1),
        status: 'posted',
        isAutomatic: true,
        createdBy: creditNote.createdBy,
        postedBy: creditNote.createdBy,
        postedAt: new Date(),
        lines: {
          create: [
            // Debit: Sales Returns & Allowances (increases contra-revenue)
            {
              lineNumber: 1,
              accountId: salesReturnsAccount.id,
              description: `Credit Note ${creditNote.creditNoteNumber} - Sales Return`,
              debitAmount: creditNote.totalAmount,
              creditAmount: new Prisma.Decimal(0),
            },
            // Credit: Accounts Receivable (decreases asset)
            {
              lineNumber: 2,
              accountId: accountsReceivableAccount.id,
              description: `Credit Note ${creditNote.creditNoteNumber} - Customer: ${creditNote.customer.customerName}`,
              debitAmount: new Prisma.Decimal(0),
              creditAmount: creditNote.totalAmount,
              customerId: creditNote.customerId,
            },
          ],
        },
      },
      include: {
        lines: {
          include: {
            account: true,
          },
        },
      },
    });

    console.log(`Created journal entry ${journalEntry.entryNumber} for credit note ${creditNote.creditNoteNumber}`);
    return journalEntry;
  } catch (error) {
    console.error('Error creating credit note journal entry:', error);
    throw error;
  }
}

/**
 * Reverse/void a credit note journal entry
 * Creates a reversing journal entry
 */
export async function reverseCreditNoteJournalEntry(creditNoteId: number) {
  try {
    const creditNote = await prisma.creditNote.findUnique({
      where: { id: creditNoteId },
      include: {
        customer: true,
      },
    });

    if (!creditNote) {
      throw new Error('Credit note not found');
    }

    // Find the original journal entry
    const originalEntry = await prisma.journalEntry.findFirst({
      where: {
        sourceModule: 'sales',
        sourceDocumentType: 'credit_note',
        referenceNumber: creditNote.creditNoteNumber,
        status: 'posted',
      },
      include: {
        lines: {
          include: {
            account: true,
          },
        },
      },
    });

    if (!originalEntry) {
      console.log(`No journal entry found to reverse for credit note ${creditNote.creditNoteNumber}`);
      return null;
    }

    // Get current fiscal period
    const currentPeriod = await prisma.fiscalPeriod.findFirst({
      where: {
        startDate: { lte: new Date() },
        endDate: { gte: new Date() },
        status: 'open',
      },
    });

    if (!currentPeriod) {
      throw new Error('No open fiscal period found for reversal');
    }

    // Create reversing journal entry (swap debits and credits)
    const reversalEntry = await prisma.journalEntry.create({
      data: {
        entryNumber: await generateJournalEntryNumber(),
        entryDate: new Date(),
        fiscalYearId: currentPeriod.fiscalYearId,
        fiscalPeriodId: currentPeriod.id,
        sourceModule: 'sales',
        sourceDocumentType: 'credit_note',
        sourceDocumentId: creditNote.id,
        referenceNumber: creditNote.creditNoteNumber,
        description: `VOID - Credit Note ${creditNote.creditNoteNumber} - ${creditNote.customer.customerName}`,
        totalDebit: originalEntry.totalDebit,
        totalCredit: originalEntry.totalCredit,
        currencyId: originalEntry.currencyId,
        exchangeRate: originalEntry.exchangeRate || new Prisma.Decimal(1),
        status: 'posted',
        isAutomatic: true,
        createdBy: creditNote.voidedBy || creditNote.createdBy,
        postedBy: creditNote.voidedBy || creditNote.createdBy,
        postedAt: new Date(),
        lines: {
          create: originalEntry.lines.map((line, index) => ({
            lineNumber: index + 1,
            accountId: line.accountId,
            description: `VOID - ${line.description}`,
            // Swap debit and credit
            debitAmount: line.creditAmount,
            creditAmount: line.debitAmount,
            customerId: line.customerId,
          })),
        },
      },
      include: {
        lines: {
          include: {
            account: true,
          },
        },
      },
    });

    console.log(`Created reversal entry ${reversalEntry.entryNumber} for credit note ${creditNote.creditNoteNumber}`);
    return reversalEntry;
  } catch (error) {
    console.error('Error reversing credit note journal entry:', error);
    throw error;
  }
}

/**
 * Generate unique journal entry number
 */
async function generateJournalEntryNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const month = String(new Date().getMonth() + 1).padStart(2, '0');

  // Get the last entry number for this month
  const lastEntry = await prisma.journalEntry.findFirst({
    where: {
      entryNumber: {
        startsWith: `JE${year}${month}`,
      },
    },
    orderBy: {
      entryNumber: 'desc',
    },
  });

  let sequence = 1;
  if (lastEntry) {
    const lastSequence = parseInt(lastEntry.entryNumber.slice(-4));
    sequence = lastSequence + 1;
  }

  return `JE${year}${month}${String(sequence).padStart(4, '0')}`;
}
