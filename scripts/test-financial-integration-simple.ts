/**
 * Simplified Financial Integration Test
 * Tests the integration functions with existing data
 */

import { PrismaClient, Prisma } from '@prisma/client';
import {
  createSalesInvoiceJournalEntry,
  createCustomerPaymentJournalEntry,
  createPurchaseInvoiceJournalEntry,
  createSupplierPaymentJournalEntry,
  verifyFinancialConfiguration
} from '../lib/financial-integration';

const prisma = new PrismaClient();
const Decimal = Prisma.Decimal;

async function runTest() {
  console.log('\n🧪 FINANCIAL INTEGRATION TEST\n');
  console.log('='.repeat(60) + '\n');

  try {
    // Step 1: Verify configuration
    console.log('1️⃣ Verifying financial configuration...');
    const config = await verifyFinancialConfiguration();
    
    if (!config.isValid) {
      console.log('\n⚠️  Missing required accounts:');
      config.missingAccounts.forEach(acc => console.log(`   - ${acc}`));
      console.log('\n💡 Please run the Chart of Accounts seed script first!');
      console.log('   Run: npx ts-node scripts/seed-chart-of-accounts.ts\n');
      return;
    }
    
    console.log('   ✅ All required accounts found!\n');

    // Step 2: Check for existing test data
    console.log('2️⃣ Checking for test data...');
    
    const user = await prisma.user.findFirst();
    if (!user) {
      console.log('   ❌ No users found. Please create a user first.');
      return;
    }
    console.log(`   ✅ Found user: ${user.username}`);

    const period = await prisma.fiscalPeriod.findFirst({
      where: { status: 'open' },
      include: { fiscalYear: true }
    });
    if (!period) {
      console.log('   ❌ No open fiscal period found. Please create fiscal year and periods first.');
      return;
    }
    console.log(`   ✅ Found open period: ${period.periodName}`);

    const customer = await prisma.customer.findFirst();
    if (!customer) {
      console.log('   ❌ No customers found. Please create a customer first.');
      return;
    }
    console.log(`   ✅ Found customer: ${customer.customerName}`);

    const supplier = await prisma.supplier.findFirst();
    if (!supplier) {
      console.log('   ❌ No suppliers found. Please create a supplier first.');
      return;
    }
    console.log(`   ✅ Found supplier: ${supplier.supplierName}\n`);

    // Step 3: Test Sales Invoice
    console.log('3️⃣ Testing Sales Invoice Integration...');
    
    // Check for existing invoice or prompt to create one
    let salesInvoice = await prisma.salesInvoice.findFirst({
      where: {
        status: 'confirmed',
        totalAmount: { gt: 0 }
      },
      include: { lineItems: true }
    });

    if (!salesInvoice) {
      console.log('   ℹ️  No confirmed sales invoice found.');
      console.log('   💡 Create a sales invoice via API or UI first, then run this test again.\n');
    } else {
      console.log(`   ✅ Found invoice: ${salesInvoice.invoiceNumber} ($${salesInvoice.totalAmount})`);
      
      // Post to GL
      console.log('   📤 Posting to General Ledger...');
      const result = await createSalesInvoiceJournalEntry(salesInvoice.id, user.id);
      
      if (result.success) {
        console.log(`   ✅ Journal Entry created! ID: ${result.journalEntryId}`);
        
        // Fetch and display the journal entry
        const je = await prisma.journalEntry.findUnique({
          where: { id: result.journalEntryId! },
          include: {
            lines: {
              include: { account: true },
              orderBy: { lineNumber: 'asc' }
            }
          }
        });

        console.log(`\n   📊 Journal Entry: ${je!.entryNumber}`);
        console.log(`      Date: ${je!.entryDate.toISOString().split('T')[0]}`);
        console.log(`      Reference: ${je!.referenceNumber}`);
        console.log(`      Description: ${je!.description}\n`);
        
        console.log('      Lines:');
        let totalDr = new Decimal(0);
        let totalCr = new Decimal(0);
        
        je!.lines.forEach(line => {
          totalDr = totalDr.plus(line.debitAmount);
          totalCr = totalCr.plus(line.creditAmount);
          console.log(`      ${line.lineNumber}. ${line.account.accountCode} - ${line.account.accountName}`);
          console.log(`         DR: $${line.debitAmount}  |  CR: $${line.creditAmount}`);
        });
        
        console.log(`\n      Total Debits:  $${totalDr}`);
        console.log(`      Total Credits: $${totalCr}`);
        console.log(`      Balanced: ${totalDr.equals(totalCr) ? '✅ YES' : '❌ NO'}\n`);
      } else {
        console.log(`   ❌ Error: ${result.error}\n`);
      }
    }

    // Step 4: Test Customer Payment
    console.log('4️⃣ Testing Customer Payment Integration...');
    
    let payment = await prisma.customerPayment.findFirst({
      where: { amount: { gt: 0 } }
    });

    if (!payment) {
      console.log('   ℹ️  No customer payment found.');
      console.log('   💡 Create a customer payment via API first, then run this test again.\n');
    } else {
      console.log(`   ✅ Found payment: ${payment.paymentNumber} ($${payment.amount})`);
      
      console.log('   📤 Posting to General Ledger...');
      const result = await createCustomerPaymentJournalEntry(payment.id, user.id);
      
      if (result.success) {
        console.log(`   ✅ Journal Entry created! ID: ${result.journalEntryId}\n`);
      } else {
        console.log(`   ❌ Error: ${result.error}\n`);
      }
    }

    // Step 5: Test Purchase Invoice
    console.log('5️⃣ Testing Purchase Invoice Integration...');
    
    let purchaseInvoice = await prisma.purchaseInvoice.findFirst({
      where: {
        status: 'confirmed',
        totalAmount: { gt: 0 }
      },
      include: { lineItems: true }
    });

    if (!purchaseInvoice) {
      console.log('   ℹ️  No confirmed purchase invoice found.');
      console.log('   💡 Create a purchase invoice via API first, then run this test again.\n');
    } else {
      console.log(`   ✅ Found invoice: ${purchaseInvoice.invoiceNumber} ($${purchaseInvoice.totalAmount})`);
      
      console.log('   📤 Posting to General Ledger...');
      const result = await createPurchaseInvoiceJournalEntry(purchaseInvoice.id, user.id);
      
      if (result.success) {
        console.log(`   ✅ Journal Entry created! ID: ${result.journalEntryId}`);
        
        const je = await prisma.journalEntry.findUnique({
          where: { id: result.journalEntryId! },
          include: {
            lines: {
              include: { account: true },
              orderBy: { lineNumber: 'asc' }
            }
          }
        });

        console.log(`\n   📊 Journal Entry: ${je!.entryNumber}`);
        je!.lines.forEach(line => {
          console.log(`      ${line.lineNumber}. ${line.account.accountCode} - ${line.account.accountName}`);
          console.log(`         DR: $${line.debitAmount}  |  CR: $${line.creditAmount}`);
        });
        console.log('');
      } else {
        console.log(`   ❌ Error: ${result.error}\n`);
      }
    }

    // Step 6: Test Supplier Payment
    console.log('6️⃣ Testing Supplier Payment Integration...');
    
    let supplierPayment = await prisma.supplierPayment.findFirst({
      where: { amount: { gt: 0 } }
    });

    if (!supplierPayment) {
      console.log('   ℹ️  No supplier payment found.');
      console.log('   💡 Create a supplier payment via API first, then run this test again.\n');
    } else {
      console.log(`   ✅ Found payment: ${supplierPayment.paymentNumber} ($${supplierPayment.amount})`);
      
      console.log('   📤 Posting to General Ledger...');
      const result = await createSupplierPaymentJournalEntry(supplierPayment.id, user.id);
      
      if (result.success) {
        console.log(`   ✅ Journal Entry created! ID: ${result.journalEntryId}\n`);
      } else {
        console.log(`   ❌ Error: ${result.error}\n`);
      }
    }

    // Summary
    console.log('='.repeat(60));
    console.log('📊 SUMMARY');
    console.log('='.repeat(60) + '\n');

    const jeCount = await prisma.journalEntry.count();
    const glCount = await prisma.generalLedger.count();

    console.log(`Total Journal Entries: ${jeCount}`);
    console.log(`Total GL Postings: ${glCount}`);

    console.log('\n✅ Test completed!\n');
    console.log('💡 Next steps:');
    console.log('   1. Create more test invoices and payments');
    console.log('   2. Run financial reports to verify balances');
    console.log('   3. Build UI components for Sales/Procurement modules\n');

  } catch (error) {
    console.error('\n❌ Test failed:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the test
runTest()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
