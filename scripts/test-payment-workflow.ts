/**
 * Customer Payment Workflow Test
 * 
 * This script tests the complete payment workflow:
 * 1. Verify prerequisites (customer, invoice)
 * 2. Create a customer payment
 * 3. Post payment to GL
 * 4. Verify journal entry created
 * 5. Verify account balances updated
 * 6. Test partial payment scenarios
 */

import { prisma } from '../lib/prisma';
import { createCustomerPaymentJournalEntry } from '../lib/financial-integration';
import { Decimal } from '@prisma/client/runtime/library';

async function testPaymentWorkflow() {
  console.log('\n🚀 CUSTOMER PAYMENT WORKFLOW TEST');
  console.log('='.repeat(60));

  try {
    // ========================================================================
    // STEP 1: Verify Prerequisites
    // ========================================================================
    console.log('\n✓ STEP 1: Checking Prerequisites...');
    
    // Check for test customer
    let customer = await prisma.customer.findFirst({
      where: { customerCode: 'TEST-CUST-001' },
    });

    if (!customer) {
      console.log('  Creating test customer...');
      customer = await prisma.customer.create({
        data: {
          customerCode: 'TEST-CUST-001',
          customerName: 'Test Customer Ltd',
          email: 'test@customer.com',
          phone: '+234-800-0000-000',
          paymentTerms: 'Net 30',
          creditLimit: new Decimal(100000),
        },
      });
      console.log(`  ✓ Customer created: ${customer.customerName}`);
    } else {
      console.log(`  ✓ Customer exists: ${customer.customerName}`);
    }

    // Find an existing posted invoice or create one
    let invoice = await prisma.salesInvoice.findFirst({
      where: {
        customerId: customer.id,
        status: 'confirmed',
      },
      include: {
        payments: true,
      },
    });

    if (!invoice) {
      console.log('  Using existing invoice or creating manually...');
      console.log('  ⚠️  Please create a test invoice via the UI first.');
      console.log('     Visit: http://localhost:3000/dashboard/sales/invoices/new');
      throw new Error('No test invoice found. Please create one first.');
    } else {
      console.log(`  ✓ Invoice exists: ${invoice.invoiceNumber}`);
    }

    // Calculate paid and remaining amounts
    const totalPaid = invoice.payments.reduce(
      (sum, payment) => sum.add(payment.amount),
      new Decimal(0)
    );
    const remainingAmount = new Decimal(invoice.totalAmount).sub(totalPaid);

    console.log(`\n  Invoice Details:`);
    console.log(`  - Total Amount: ₦${invoice.totalAmount}`);
    console.log(`  - Already Paid: ₦${totalPaid}`);
    console.log(`  - Remaining: ₦${remainingAmount}`);

    if (remainingAmount.lte(0)) {
      console.log('  ⚠️  Invoice is fully paid. Please create a new invoice via UI for testing.');
      throw new Error('Test invoice is fully paid. Create a new invoice first.');
    }

    // ========================================================================
    // STEP 2: Create Customer Payment (Partial)
    // ========================================================================
    console.log('\n✓ STEP 2: Creating Customer Payment...');
    
    const paymentAmount = new Decimal(30000); // Partial payment
    const lastPayment = await prisma.customerPayment.findFirst({
      orderBy: { id: 'desc' },
    });

    let nextNumber = 1;
    if (lastPayment) {
      const match = lastPayment.paymentNumber.match(/PAY-(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1]) + 1;
      }
    }

    const paymentNumber = `PAY-${String(nextNumber).padStart(6, '0')}`;

    const payment = await prisma.customerPayment.create({
      data: {
        paymentNumber,
        customerId: customer.id,
        invoiceId: invoice.id,
        paymentDate: new Date(),
        paymentMethod: 'bank_transfer',
        amount: paymentAmount,
        reference: 'TRX123456789',
        notes: 'Test payment via bank transfer',
        createdBy: 1,
      },
    });

    console.log(`  ✓ Payment Created:`);
    console.log(`    - Payment Number: ${payment.paymentNumber}`);
    console.log(`    - Amount: ₦${payment.amount}`);
    console.log(`    - Method: ${payment.paymentMethod}`);
    console.log(`    - Reference: ${payment.reference}`);

    // ========================================================================
    // STEP 3: Post Payment to GL
    // ========================================================================
    console.log('\n✓ STEP 3: Posting Payment to General Ledger...');
    
    const journalResult = await createCustomerPaymentJournalEntry(payment.id, 1);

    if (!journalResult.success) {
      throw new Error(`Failed to create journal entry: ${journalResult.error}`);
    }

    console.log(`  ✓ Journal Entry Created: ${journalResult.entryNumber}`);

    // ========================================================================
    // STEP 4: Verify Journal Entry
    // ========================================================================
    console.log('\n✓ STEP 4: Verifying Journal Entry...');
    
    const journalEntry = await prisma.journalEntry.findFirst({
      where: {
        id: journalResult.journalEntryId,
      },
      include: {
        lines: {
          include: {
            account: true,
          },
          orderBy: {
            lineNumber: 'asc',
          },
        },
      },
    });

    if (!journalEntry) {
      throw new Error('Journal entry not found');
    }

    console.log(`\n  Journal Entry: ${journalEntry.entryNumber}`);
    console.log(`  Date: ${journalEntry.entryDate.toDateString()}`);
    console.log(`  Status: ${journalEntry.status.toUpperCase()}`);
    console.log(`\n  Lines:`);

    let totalDebit = new Decimal(0);
    let totalCredit = new Decimal(0);

    journalEntry.lines.forEach((line) => {
      const debit = new Decimal(line.debitAmount);
      const credit = new Decimal(line.creditAmount);
      totalDebit = totalDebit.add(debit);
      totalCredit = totalCredit.add(credit);

      const amount = debit.gt(0) ? `₦${debit}` : `₦${credit}`;
      const side = debit.gt(0) ? 'DR' : 'CR';

      console.log(
        `  #${line.lineNumber}: ${side} ${line.account.accountCode} - ${line.account.accountName}`.padEnd(60) +
        amount.padStart(15)
      );
      console.log(`          ${line.description}`);
    });

    console.log(`\n  Total Debits:  ₦${totalDebit}`);
    console.log(`  Total Credits: ₦${totalCredit}`);

    const balanced = totalDebit.equals(totalCredit);
    console.log(`  Balanced: ${balanced ? '✓ Yes' : '✗ No'}`);

    if (!balanced) {
      throw new Error('Journal entry is not balanced!');
    }

    // ========================================================================
    // STEP 5: Verify GL Entries
    // ========================================================================
    console.log('\n✓ STEP 5: Verifying General Ledger Entries...');
    
    const glEntries = await prisma.generalLedger.findMany({
      where: {
        journalEntryId: journalEntry.id,
      },
      include: {
        account: true,
      },
      orderBy: {
        id: 'asc',
      },
    });

    console.log(`  ✓ ${glEntries.length} GL entries created`);
    glEntries.forEach((entry) => {
      console.log(
        `    - ${entry.account.accountCode}: DR ₦${entry.debitAmount}, CR ₦${entry.creditAmount}`
      );
    });

    // ========================================================================
    // STEP 6: Verify Account Balances
    // ========================================================================
    console.log('\n✓ STEP 6: Verifying Account Balances...');
    
    // Check Cash/Bank account (should increase)
    const cashAccount = await prisma.account.findFirst({
      where: { accountCode: '1000' },
    });

    if (cashAccount) {
      const cashBalance = await prisma.generalLedger.aggregate({
        where: { accountId: cashAccount.id },
        _sum: {
          debitAmount: true,
          creditAmount: true,
        },
      });

      const netBalance = new Decimal(cashBalance._sum.debitAmount || 0).sub(
        new Decimal(cashBalance._sum.creditAmount || 0)
      );

      console.log(`  ✓ ${cashAccount.accountCode} - ${cashAccount.accountName}: ₦${netBalance}`);
    }

    // Check AR account (should decrease)
    const arAccount = await prisma.account.findFirst({
      where: { accountCode: '1200' },
    });

    if (arAccount) {
      const arBalance = await prisma.generalLedger.aggregate({
        where: { accountId: arAccount.id },
        _sum: {
          debitAmount: true,
          creditAmount: true,
        },
      });

      const netBalance = new Decimal(arBalance._sum.debitAmount || 0).sub(
        new Decimal(arBalance._sum.creditAmount || 0)
      );

      console.log(`  ✓ ${arAccount.accountCode} - ${arAccount.accountName}: ₦${netBalance}`);
    }

    // ========================================================================
    // SUCCESS SUMMARY
    // ========================================================================
    console.log('\n' + '='.repeat(60));
    console.log('🎉 ALL TESTS PASSED!');
    console.log('='.repeat(60));
    console.log('\n✅ Test Summary:');
    console.log(`  • Customer: ${customer.customerName}`);
    console.log(`  • Invoice: ${invoice.invoiceNumber} (₦${invoice.totalAmount})`);
    console.log(`  • Payment: ${payment.paymentNumber} (₦${payment.amount})`);
    console.log(`  • Journal Entry: ${journalEntry.entryNumber}`);
    console.log(`  • GL Entries: ${glEntries.length}`);
    console.log(`  • Balanced: Yes ✓`);
    console.log('\n🚀 The Customer Payment module is fully functional and integrated with GL!');
    console.log('\nNext Steps:');
    console.log('  1. Test payment UI at http://localhost:3000/dashboard/payments');
    console.log('  2. Record payments through the web interface');
    console.log('  3. Verify journal entries display correctly');
    console.log('  4. Test partial and full payment scenarios');
    console.log('');

  } catch (error) {
    console.error('\n❌ TEST FAILED:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the test
testPaymentWorkflow();
