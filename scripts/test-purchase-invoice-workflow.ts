/**
 * Purchase Invoice Workflow Test
 * 
 * This script tests the complete purchase invoice workflow:
 * 1. Create a test supplier
 * 2. Create a purchase invoice with line items
 * 3. Post the invoice to General Ledger
 * 4. Verify journal entry is balanced
 * 5. Check GL accounts and balances
 * 
 * Run: npx tsx scripts/test-purchase-invoice-workflow.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface TestResult {
  step: string;
  status: 'PASS' | 'FAIL';
  details?: string;
}

const results: TestResult[] = [];

function logResult(step: string, status: 'PASS' | 'FAIL', details?: string) {
  results.push({ step, status, details });
  const icon = status === 'PASS' ? '✓' : '✗';
  const color = status === 'PASS' ? '\x1b[32m' : '\x1b[31m';
  console.log(`${color}${icon}\x1b[0m ${step}${details ? `: ${details}` : ''}`);
}

async function main() {
  console.log('\n🧪 Testing Purchase Invoice Workflow\n');
  console.log('═'.repeat(60));

  let supplierId: number;
  let inventoryId: number;
  let invoiceId: number;
  let userId: number;

  try {
    // Step 1: Get or create test user
    console.log('\n📋 Step 1: Setup Test User');
    let user = await prisma.user.findFirst({
      where: { email: 'test@valorerp.com' }
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          username: 'test_user',
          email: 'test@valorerp.com',
          passwordHash: 'hashed_password',
          role: 'admin',
        }
      });
      logResult('Create test user', 'PASS', user.email);
    } else {
      logResult('Use existing test user', 'PASS', user.email);
    }
    userId = user.id;

    // Step 2: Create test supplier
    console.log('\n📋 Step 2: Create Test Supplier');
    const supplier = await prisma.supplier.create({
      data: {
        supplierCode: `SUP-TEST-${Date.now()}`,
        supplierName: 'Test Supplier Ltd',
        contactPerson: 'John Doe',
        email: 'supplier@test.com',
        phone: '+234-800-1234567',
        address: '123 Test Street',
        city: 'Lagos',
        state: 'Lagos',
        country: 'Nigeria',
        paymentTerms: 'Net 30',
        isActive: true,
      }
    });
    supplierId = supplier.id;
    logResult('Create test supplier', 'PASS', `${supplier.supplierCode} - ${supplier.supplierName}`);

    // Step 3: Get or create test inventory item
    console.log('\n📋 Step 3: Setup Test Inventory');
    let inventory = await prisma.inventory.findFirst({
      where: { barcode: 'TEST-ITEM-001' }
    });

    if (!inventory) {
      inventory = await prisma.inventory.create({
        data: {
          barcode: 'TEST-ITEM-001',
          itemName: 'Test Product',
          category: 'General',
          searchCode: 'TEST001',
          warehouseName: 'Main Warehouse',
          unit: 'pcs',
          baseUnit: 'pcs',
          stockQty: 0,
          stockAlertLevel: 10,
          createdBy: userId,
        }
      });
      logResult('Create test inventory item', 'PASS', `${inventory.barcode} - ${inventory.itemName}`);
    } else {
      logResult('Use existing inventory item', 'PASS', `${inventory.barcode} - ${inventory.itemName}`);
    }
    inventoryId = inventory.id;

    // Step 4: Create purchase invoice with line items
    console.log('\n📋 Step 4: Create Purchase Invoice');
    const lineItems = [
      {
        inventoryId: inventoryId,
        quantity: 10,
        unitPrice: 1000.00,
        discountPercent: 0,
        lineTotal: 10000.00,
        notes: 'Test line item 1'
      },
      {
        inventoryId: inventoryId,
        quantity: 5,
        unitPrice: 1000.00,
        discountPercent: 10, // 10% discount
        lineTotal: 4500.00,
        notes: 'Test line item 2 with discount'
      }
    ];

    const subtotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0); // 14,500
    const taxAmount = subtotal * 0.075; // 7.5% VAT = 1,087.50
    const totalAmount = subtotal + taxAmount; // 15,587.50

    const invoice = await prisma.purchaseInvoice.create({
      data: {
        invoiceNumber: `PINV-TEST-${Date.now()}`,
        supplierId: supplierId,
        invoiceDate: new Date(),
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
        status: 'confirmed',
        paymentStatus: 'pending',
        subtotal: subtotal,
        taxAmount: taxAmount,
        discountAmount: 0,
        totalAmount: totalAmount,
        paidAmount: 0,
        balanceAmount: totalAmount,
        notes: 'Test purchase invoice for workflow validation',
        createdBy: userId,
        lineItems: {
          create: lineItems
        }
      },
      include: {
        supplier: true,
        lineItems: {
          include: {
            inventory: true
          }
        }
      }
    });
    invoiceId = invoice.id;
    logResult('Create purchase invoice', 'PASS', `${invoice.invoiceNumber} - Total: ₦${totalAmount.toLocaleString()}`);

    // Verify line items
    if (invoice.lineItems.length === 2) {
      logResult('Verify line items count', 'PASS', `${invoice.lineItems.length} items`);
    } else {
      logResult('Verify line items count', 'FAIL', `Expected 2, got ${invoice.lineItems.length}`);
    }

    // Verify totals
    const expectedSubtotal = 14500;
    const expectedTax = 1087.50;
    const expectedTotal = 15587.50;

    if (Math.abs(Number(invoice.subtotal) - expectedSubtotal) < 0.01) {
      logResult('Verify subtotal', 'PASS', `₦${Number(invoice.subtotal).toLocaleString()}`);
    } else {
      logResult('Verify subtotal', 'FAIL', `Expected ₦${expectedSubtotal}, got ₦${invoice.subtotal}`);
    }

    if (Math.abs(Number(invoice.taxAmount) - expectedTax) < 0.01) {
      logResult('Verify tax amount', 'PASS', `₦${Number(invoice.taxAmount).toLocaleString()}`);
    } else {
      logResult('Verify tax amount', 'FAIL', `Expected ₦${expectedTax}, got ₦${invoice.taxAmount}`);
    }

    if (Math.abs(Number(invoice.totalAmount) - expectedTotal) < 0.01) {
      logResult('Verify total amount', 'PASS', `₦${Number(invoice.totalAmount).toLocaleString()}`);
    } else {
      logResult('Verify total amount', 'FAIL', `Expected ₦${expectedTotal}, got ₦${invoice.totalAmount}`);
    }

    // Step 5: Post invoice to General Ledger
    console.log('\n📋 Step 5: Post Invoice to General Ledger');
    
    // Get financial configuration
    const config = await prisma.appSetting.findMany({
      where: {
        key: {
          in: ['accountsPayableId', 'inventoryAssetId', 'purchaseTaxReceivableId']
        }
      }
    });

    if (config.length < 2) {
      logResult('Check financial configuration', 'FAIL', 'Missing required account mappings');
      console.log('\n⚠️  Please run seed script to set up financial accounts first');
      return;
    }
    logResult('Check financial configuration', 'PASS', `${config.length} accounts configured`);

    // Import financial integration function
    const { createPurchaseInvoiceJournalEntry } = await import('../lib/financial-integration');
    
    const jeResult = await createPurchaseInvoiceJournalEntry(invoiceId, userId);

    if (jeResult.success && jeResult.journalEntryId) {
      logResult('Post to General Ledger', 'PASS', `Journal Entry #${jeResult.entryNumber}`);
    } else {
      logResult('Post to General Ledger', 'FAIL', jeResult.error || 'Unknown error');
      return;
    }

    // Step 6: Verify journal entry
    console.log('\n📋 Step 6: Verify Journal Entry');
    const journalEntry = await prisma.journalEntry.findUnique({
      where: { id: jeResult.journalEntryId },
      include: {
        lines: {
          include: {
            account: true
          },
          orderBy: {
            lineNumber: 'asc'
          }
        }
      }
    });

    if (!journalEntry) {
      logResult('Find journal entry', 'FAIL', 'Journal entry not found');
      return;
    }
    logResult('Find journal entry', 'PASS', `Entry #${journalEntry.entryNumber}`);

    // Verify journal entry has 3 lines (Inventory DR, Tax DR, AP CR)
    if (journalEntry.lines.length === 3) {
      logResult('Verify journal entry lines', 'PASS', `${journalEntry.lines.length} lines`);
    } else {
      logResult('Verify journal entry lines', 'FAIL', `Expected 3 lines, got ${journalEntry.lines.length}`);
    }

    // Display journal entry
    console.log('\n📊 Journal Entry Details:');
    console.log('─'.repeat(60));
    console.log(`Entry Number: ${journalEntry.entryNumber}`);
    console.log(`Entry Date: ${journalEntry.entryDate.toLocaleDateString()}`);
    console.log(`Description: ${journalEntry.description || 'N/A'}`);
    console.log('\nAccount Entries:');
    
    let totalDebit = 0;
    let totalCredit = 0;
    
    journalEntry.lines.forEach(line => {
      const debit = Number(line.debitAmount);
      const credit = Number(line.creditAmount);
      totalDebit += debit;
      totalCredit += credit;
      
      const amount = debit > 0 ? `₦${debit.toLocaleString()}` : `₦${credit.toLocaleString()}`;
      const type = debit > 0 ? 'DR' : 'CR';
      console.log(`  ${type}  ${line.account.accountCode} - ${line.account.accountName.padEnd(30)} ${amount.padStart(15)}`);
    });
    
    console.log('─'.repeat(60));
    console.log(`Total Debit:  ${('₦' + totalDebit.toLocaleString()).padStart(15)}`);
    console.log(`Total Credit: ${('₦' + totalCredit.toLocaleString()).padStart(15)}`);

    // Verify balanced entry
    if (Math.abs(totalDebit - totalCredit) < 0.01) {
      logResult('Verify balanced entry', 'PASS', `Debit = Credit = ₦${totalDebit.toLocaleString()}`);
    } else {
      logResult('Verify balanced entry', 'FAIL', `Debit: ₦${totalDebit}, Credit: ₦${totalCredit}`);
    }

    // Verify amounts match invoice
    if (Math.abs(totalDebit - expectedTotal) < 0.01) {
      logResult('Verify JE amount matches invoice', 'PASS', `₦${totalDebit.toLocaleString()}`);
    } else {
      logResult('Verify JE amount matches invoice', 'FAIL', `Expected ₦${expectedTotal}, got ₦${totalDebit}`);
    }

    // Verify account types
    const hasInventoryDebit = journalEntry.lines.some(line => 
      line.account.accountName.includes('Inventory') && Number(line.debitAmount) > 0
    );
    const hasTaxDebit = journalEntry.lines.some(line => 
      (line.account.accountName.includes('Tax') || line.account.accountName.includes('Input')) && 
      Number(line.debitAmount) > 0
    );
    const hasAPCredit = journalEntry.lines.some(line => 
      line.account.accountName.includes('Payable') && Number(line.creditAmount) > 0
    );

    if (hasInventoryDebit) {
      logResult('Verify Inventory Asset debit', 'PASS');
    } else {
      logResult('Verify Inventory Asset debit', 'FAIL', 'Missing DR to Inventory Asset');
    }

    if (hasTaxDebit) {
      logResult('Verify Input Tax debit', 'PASS');
    } else {
      logResult('Verify Input Tax debit', 'FAIL', 'Missing DR to Input Tax');
    }

    if (hasAPCredit) {
      logResult('Verify Accounts Payable credit', 'PASS');
    } else {
      logResult('Verify Accounts Payable credit', 'FAIL', 'Missing CR to Accounts Payable');
    }

    // Step 7: Summary
    console.log('\n📋 Step 7: Test Summary');
    console.log('═'.repeat(60));
    
    const passCount = results.filter(r => r.status === 'PASS').length;
    const failCount = results.filter(r => r.status === 'FAIL').length;
    const totalTests = results.length;

    console.log(`\nTotal Tests: ${totalTests}`);
    console.log(`\x1b[32m✓ Passed: ${passCount}\x1b[0m`);
    if (failCount > 0) {
      console.log(`\x1b[31m✗ Failed: ${failCount}\x1b[0m`);
    }
    console.log(`Success Rate: ${((passCount / totalTests) * 100).toFixed(1)}%`);

    if (failCount === 0) {
      console.log('\n🎉 All tests passed! Purchase invoice workflow is working correctly.');
    } else {
      console.log('\n⚠️  Some tests failed. Please review the errors above.');
    }

    // Display test data for reference
    console.log('\n📝 Test Data Created:');
    console.log('─'.repeat(60));
    console.log(`Supplier ID: ${supplierId}`);
    console.log(`Supplier Code: ${supplier.supplierCode}`);
    console.log(`Invoice ID: ${invoiceId}`);
    console.log(`Invoice Number: ${invoice.invoiceNumber}`);
    console.log(`Journal Entry ID: ${jeResult.journalEntryId}`);
    console.log(`Journal Entry Number: ${jeResult.entryNumber}`);

  } catch (error: any) {
    console.error('\n❌ Test failed with error:', error.message);
    console.error(error.stack);
    logResult('Test execution', 'FAIL', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
