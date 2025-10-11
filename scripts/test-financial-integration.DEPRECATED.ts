/**
 * Financial Integration Test Script
 * 
 * This script tests the complete financial integration:
 * 1. Creates Chart of Accounts (COA)
 * 2. Creates Fiscal Year and Periods
 * 3. Creates test Customers and Suppliers
 * 4. Creates test Inventory items
 * 5. Creates and posts Sales Invoice
 * 6. Records Customer Payment
 * 7. Creates and posts Purchase Invoice
 * 8. Records Supplier Payment
 * 9. Verifies all Journal Entries and GL postings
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

// Test data IDs (will be set during creation)
let testUserId: number;
let fiscalYearId: number;
let currentPeriodId: number;
let cashAccountId: number;
let arAccountId: number;
let apAccountId: number;
let revenueAccountId: number;
let inventoryAccountId: number;
let cogsAccountId: number;
let customerId: number;
let supplierId: number;
let itemId: number;
let warehouseId: number;
let salesInvoiceId: number;
let purchaseInvoiceId: number;

async function setupTestData() {
  console.log('\n🚀 Starting Financial Integration Test Setup...\n');

  // 1. Get or create test user
  console.log('1️⃣ Setting up test user...');
  let testUser = await prisma.user.findFirst({
    where: { email: 'test@valorerp.com' }
  });

  if (!testUser) {
    testUser = await prisma.user.create({
      data: {
        username: 'testuser',
        email: 'test@valorerp.com',
        passwordHash: 'hashed_password_here', // In real scenario, hash this
        role: 'admin',
        firstName: 'Test',
        lastName: 'User'
      }
    });
    console.log('   ✅ Created test user');
  } else {
    console.log('   ✅ Using existing test user');
  }
  testUserId = testUser.id;

  // 2. Create Chart of Accounts
  console.log('\n2️⃣ Setting up Chart of Accounts...');
  
  const accounts = [
    // Assets
    { code: '1000', name: 'Cash', type: 'asset', subType: 'current_asset', parentCode: null },
    { code: '1200', name: 'Accounts Receivable', type: 'asset', subType: 'current_asset', parentCode: null },
    { code: '1300', name: 'Inventory', type: 'asset', subType: 'current_asset', parentCode: null },
    { code: '1500', name: 'Fixed Assets', type: 'asset', subType: 'fixed_asset', parentCode: null },
    
    // Liabilities
    { code: '2000', name: 'Accounts Payable', type: 'liability', subType: 'current_liability', parentCode: null },
    { code: '2100', name: 'Short Term Loans', type: 'liability', subType: 'current_liability', parentCode: null },
    
    // Equity
    { code: '3000', name: 'Owner Equity', type: 'equity', subType: 'owner_equity', parentCode: null },
    { code: '3100', name: 'Retained Earnings', type: 'equity', subType: 'retained_earnings', parentCode: null },
    
    // Revenue
    { code: '4000', name: 'Sales Revenue', type: 'revenue', subType: 'operating_revenue', parentCode: null },
    { code: '4100', name: 'Service Revenue', type: 'revenue', subType: 'operating_revenue', parentCode: null },
    
    // Cost of Goods Sold
    { code: '5000', name: 'Cost of Goods Sold', type: 'cost_of_goods_sold', subType: 'direct_cost', parentCode: null },
    
    // Expenses
    { code: '6000', name: 'Operating Expenses', type: 'expense', subType: 'operating_expense', parentCode: null },
    { code: '6100', name: 'Salaries Expense', type: 'expense', subType: 'operating_expense', parentCode: '6000' },
    { code: '6200', name: 'Rent Expense', type: 'expense', subType: 'operating_expense', parentCode: '6000' },
  ];

  for (const account of accounts) {
    const existing = await prisma.account.findUnique({
      where: { accountCode: account.code }
    });

    if (!existing) {
      const created = await prisma.account.create({
        data: {
          accountCode: account.code,
          accountName: account.name,
          accountType: account.type as any,
          accountSubType: account.subType as any,
          parentAccountCode: account.parentCode,
          isActive: true,
          allowManualEntry: true,
          description: `Test account for ${account.name}`
        }
      });
      
      // Save important account IDs
      if (account.code === '1000') cashAccountId = created.id;
      if (account.code === '1200') arAccountId = created.id;
      if (account.code === '2000') apAccountId = created.id;
      if (account.code === '4000') revenueAccountId = created.id;
      if (account.code === '1300') inventoryAccountId = created.id;
      if (account.code === '5000') cogsAccountId = created.id;
      
      console.log(`   ✅ Created account: ${account.code} - ${account.name}`);
    } else {
      // Save IDs even if existing
      if (account.code === '1000') cashAccountId = existing.id;
      if (account.code === '1200') arAccountId = existing.id;
      if (account.code === '2000') apAccountId = existing.id;
      if (account.code === '4000') revenueAccountId = existing.id;
      if (account.code === '1300') inventoryAccountId = existing.id;
      if (account.code === '5000') cogsAccountId = existing.id;
      
      console.log(`   ℹ️  Account exists: ${account.code} - ${account.name}`);
    }
  }

  // 3. Verify Financial Configuration
  console.log('\n3️⃣ Verifying financial configuration...');
  const configCheck = await verifyFinancialConfiguration();
  if (!configCheck.isValid) {
    console.error('   ❌ Missing required accounts:', configCheck.missingAccounts);
    throw new Error('Financial configuration incomplete');
  }
  console.log('   ✅ All required accounts configured');

  // 4. Create Fiscal Year and Periods
  console.log('\n4️⃣ Setting up Fiscal Year and Periods...');
  
  let fiscalYear = await prisma.fiscalYear.findFirst({
    where: { 
      yearName: '2025',
      startDate: new Date('2025-01-01'),
      endDate: new Date('2025-12-31')
    }
  });

  if (!fiscalYear) {
    fiscalYear = await prisma.fiscalYear.create({
      data: {
        yearName: '2025',
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        status: 'active',
        isLocked: false
      }
    });
    console.log('   ✅ Created fiscal year 2025');
  } else {
    console.log('   ℹ️  Fiscal year 2025 exists');
  }
  fiscalYearId = fiscalYear.id;

  // Create current period (October 2025)
  let currentPeriod = await prisma.fiscalPeriod.findFirst({
    where: {
      fiscalYearId: fiscalYearId,
      periodName: 'October 2025',
      startDate: new Date('2025-10-01'),
      endDate: new Date('2025-10-31')
    }
  });

  if (!currentPeriod) {
    currentPeriod = await prisma.fiscalPeriod.create({
      data: {
        fiscalYearId: fiscalYearId,
        periodName: 'October 2025',
        periodNumber: 10,
        startDate: new Date('2025-10-01'),
        endDate: new Date('2025-10-31'),
        status: 'open'
      }
    });
    console.log('   ✅ Created period: October 2025');
  } else {
    console.log('   ℹ️  Period October 2025 exists');
  }
  currentPeriodId = currentPeriod.id;

  // 5. Create test warehouse
  console.log('\n5️⃣ Setting up test warehouse...');
  let warehouse = await prisma.warehouse.findFirst({
    where: { warehouseName: 'Main Warehouse' }
  });

  if (!warehouse) {
    warehouse = await prisma.warehouse.create({
      data: {
        warehouseName: 'Main Warehouse',
        location: 'Test Location',
        isActive: true
      }
    });
    console.log('   ✅ Created warehouse');
  } else {
    console.log('   ℹ️  Warehouse exists');
  }
  warehouseId = warehouse.id;

  // 6. Create test customer
  console.log('\n6️⃣ Setting up test customer...');
  let customer = await prisma.customer.findFirst({
    where: { customerCode: 'CUST001' }
  });

  if (!customer) {
    customer = await prisma.customer.create({
      data: {
        customerCode: 'CUST001',
        customerName: 'Test Customer Ltd',
        email: 'customer@test.com',
        phone: '123-456-7890',
        address: '123 Customer Street',
        creditLimit: new Decimal(50000),
        paymentTerms: 'Net 30',
        taxId: 'TAX123456',
        isActive: true
      }
    });
    console.log('   ✅ Created customer');
  } else {
    console.log('   ℹ️  Customer exists');
  }
  customerId = customer.id;

  // 7. Create test supplier
  console.log('\n7️⃣ Setting up test supplier...');
  let supplier = await prisma.supplier.findFirst({
    where: { supplierCode: 'SUPP001' }
  });

  if (!supplier) {
    supplier = await prisma.supplier.create({
      data: {
        supplierCode: 'SUPP001',
        supplierName: 'Test Supplier Inc',
        email: 'supplier@test.com',
        phone: '098-765-4321',
        address: '456 Supplier Avenue',
        paymentTerms: 'Net 45',
        taxId: 'TAX654321',
        isActive: true
      }
    });
    console.log('   ✅ Created supplier');
  } else {
    console.log('   ℹ️  Supplier exists');
  }
  supplierId = supplier.id;

  // 8. Create test category
  console.log('\n8️⃣ Setting up test category...');
  let category = await prisma.category.findFirst({
    where: { categoryName: 'Test Category' }
  });

  if (!category) {
    category = await prisma.category.create({
      data: {
        categoryName: 'Test Category',
        description: 'Category for testing'
      }
    });
    console.log('   ✅ Created category');
  } else {
    console.log('   ℹ️  Category exists');
  }

  // 9. Create test inventory item
  console.log('\n9️⃣ Setting up test inventory item...');
  let item = await prisma.item.findFirst({
    where: { itemCode: 'ITEM001' }
  });

  if (!item) {
    item = await prisma.item.create({
      data: {
        itemCode: 'ITEM001',
        itemName: 'Test Product',
        description: 'Test product for financial integration',
        categoryId: category.id,
        unitOfMeasure: 'PCS',
        reorderLevel: 10,
        reorderQuantity: 50,
        unitPrice: new Decimal(100.00),
        unitCost: new Decimal(60.00),
        isActive: true
      }
    });
    console.log('   ✅ Created inventory item');
  } else {
    console.log('   ℹ️  Inventory item exists');
  }
  itemId = item.id;

  // 10. Ensure item has inventory in warehouse
  const inventory = await prisma.inventory.findFirst({
    where: {
      itemId: itemId,
      warehouseId: warehouseId
    }
  });

  if (!inventory) {
    await prisma.inventory.create({
      data: {
        itemId: itemId,
        warehouseId: warehouseId,
        quantityOnHand: new Decimal(100),
        lastUpdated: new Date()
      }
    });
    console.log('   ✅ Created inventory record with 100 units');
  } else {
    console.log(`   ℹ️  Inventory exists with ${inventory.quantityOnHand} units`);
  }

  console.log('\n✅ Test data setup complete!\n');
}

async function testSalesInvoiceIntegration() {
  console.log('📝 Testing Sales Invoice Integration...\n');

  // 1. Create Sales Invoice
  console.log('1️⃣ Creating sales invoice...');
  
  const invoiceNumber = `INV-TEST-${Date.now()}`;
  const invoice = await prisma.salesInvoice.create({
    data: {
      invoiceNumber: invoiceNumber,
      customerId: customerId,
      invoiceDate: new Date('2025-10-11'),
      dueDate: new Date('2025-11-10'),
      status: 'confirmed',
      paymentStatus: 'pending',
      subtotal: new Decimal(500.00),
      taxAmount: new Decimal(50.00),
      totalAmount: new Decimal(550.00),
      balanceAmount: new Decimal(550.00),
      createdBy: testUserId,
      lineItems: {
        create: [
          {
            itemId: itemId,
            description: 'Test Product',
            quantity: new Decimal(5),
            unitPrice: new Decimal(100.00),
            lineTotal: new Decimal(500.00),
            taxAmount: new Decimal(50.00)
          }
        ]
      }
    },
    include: {
      lineItems: true
    }
  });
  
  salesInvoiceId = invoice.id;
  console.log(`   ✅ Created invoice: ${invoiceNumber} for $${invoice.totalAmount}`);

  // 2. Post Invoice to GL
  console.log('\n2️⃣ Posting invoice to General Ledger...');
  const result = await createSalesInvoiceJournalEntry(salesInvoiceId, testUserId);
  
  if (!result.success) {
    console.error('   ❌ Failed to post invoice:', result.error);
    throw new Error('Invoice posting failed');
  }
  
  console.log(`   ✅ Journal Entry created: JE-${result.journalEntry?.entryNumber}`);
  console.log(`   📊 Entry details:`)
  console.log(`      - Entry Date: ${result.journalEntry?.entryDate}`);
  console.log(`      - Reference: ${result.journalEntry?.referenceNumber}`);
  console.log(`      - Description: ${result.journalEntry?.description}`);
  
  // 3. Verify Journal Entry Lines
  console.log('\n3️⃣ Verifying journal entry lines...');
  const journalEntry = await prisma.journalEntry.findUnique({
    where: { id: result.journalEntry!.id },
    include: {
      lines: {
        include: {
          account: true
        },
        orderBy: { lineNumber: 'asc' }
      }
    }
  });

  console.log('   Journal Entry Lines:');
  let totalDebits = new Decimal(0);
  let totalCredits = new Decimal(0);
  
  journalEntry!.lines.forEach((line) => {
    totalDebits = totalDebits.plus(line.debitAmount);
    totalCredits = totalCredits.plus(line.creditAmount);
    
    console.log(`   ${line.lineNumber}. ${line.account.accountCode} - ${line.account.accountName}`);
    console.log(`      Debit:  $${line.debitAmount.toString().padStart(10)}`);
    console.log(`      Credit: $${line.creditAmount.toString().padStart(10)}`);
  });
  
  console.log(`\n   Total Debits:  $${totalDebits}`);
  console.log(`   Total Credits: $${totalCredits}`);
  console.log(`   Balanced: ${totalDebits.equals(totalCredits) ? '✅ YES' : '❌ NO'}`);

  // 4. Verify GL Postings
  console.log('\n4️⃣ Verifying General Ledger postings...');
  const glEntries = await prisma.generalLedger.findMany({
    where: { journalEntryId: result.journalEntry!.id },
    include: { account: true },
    orderBy: { id: 'asc' }
  });

  console.log(`   Found ${glEntries.length} GL entries:`);
  glEntries.forEach((gl) => {
    console.log(`   - ${gl.account.accountCode}: Debit $${gl.debitAmount}, Credit $${gl.creditAmount}, Balance: $${gl.runningBalance}`);
  });

  console.log('\n✅ Sales Invoice Integration Test Complete!\n');
}

async function testCustomerPaymentIntegration() {
  console.log('💰 Testing Customer Payment Integration...\n');

  // 1. Create Customer Payment
  console.log('1️⃣ Creating customer payment...');
  
  const paymentNumber = `PAY-TEST-${Date.now()}`;
  const payment = await prisma.customerPayment.create({
    data: {
      paymentNumber: paymentNumber,
      customerId: customerId,
      invoiceId: salesInvoiceId,
      paymentDate: new Date('2025-10-15'),
      paymentMethod: 'bank_transfer',
      amount: new Decimal(300.00),
      referenceNumber: 'REF123',
      notes: 'Test payment',
      createdBy: testUserId
    }
  });

  console.log(`   ✅ Created payment: ${paymentNumber} for $${payment.amount}`);

  // 2. Post Payment to GL
  console.log('\n2️⃣ Posting payment to General Ledger...');
  const result = await createCustomerPaymentJournalEntry(payment.id, testUserId);
  
  if (!result.success) {
    console.error('   ❌ Failed to post payment:', result.error);
    throw new Error('Payment posting failed');
  }
  
  console.log(`   ✅ Journal Entry created: JE-${result.journalEntry?.entryNumber}`);

  // 3. Verify Journal Entry Lines
  const journalEntry = await prisma.journalEntry.findUnique({
    where: { id: result.journalEntry!.id },
    include: {
      lines: {
        include: { account: true },
        orderBy: { lineNumber: 'asc' }
      }
    }
  });

  console.log('\n3️⃣ Journal Entry Lines:');
  journalEntry!.lines.forEach((line) => {
    console.log(`   ${line.lineNumber}. ${line.account.accountCode} - ${line.account.accountName}`);
    console.log(`      Debit:  $${line.debitAmount.toString().padStart(10)}`);
    console.log(`      Credit: $${line.creditAmount.toString().padStart(10)}`);
  });

  console.log('\n✅ Customer Payment Integration Test Complete!\n');
}

async function testPurchaseInvoiceIntegration() {
  console.log('🛒 Testing Purchase Invoice Integration...\n');

  // 1. Create Purchase Invoice
  console.log('1️⃣ Creating purchase invoice...');
  
  const invoiceNumber = `PI-TEST-${Date.now()}`;
  const invoice = await prisma.purchaseInvoice.create({
    data: {
      invoiceNumber: invoiceNumber,
      supplierId: supplierId,
      invoiceDate: new Date('2025-10-12'),
      dueDate: new Date('2025-11-26'),
      status: 'confirmed',
      paymentStatus: 'pending',
      subtotal: new Decimal(300.00),
      taxAmount: new Decimal(30.00),
      totalAmount: new Decimal(330.00),
      balanceAmount: new Decimal(330.00),
      createdBy: testUserId,
      lineItems: {
        create: [
          {
            itemId: itemId,
            description: 'Test Product Purchase',
            quantity: new Decimal(5),
            unitPrice: new Decimal(60.00),
            lineTotal: new Decimal(300.00),
            taxAmount: new Decimal(30.00)
          }
        ]
      }
    },
    include: {
      lineItems: true
    }
  });
  
  purchaseInvoiceId = invoice.id;
  console.log(`   ✅ Created purchase invoice: ${invoiceNumber} for $${invoice.totalAmount}`);

  // 2. Post Invoice to GL
  console.log('\n2️⃣ Posting purchase invoice to General Ledger...');
  const result = await createPurchaseInvoiceJournalEntry(purchaseInvoiceId, testUserId);
  
  if (!result.success) {
    console.error('   ❌ Failed to post purchase invoice:', result.error);
    throw new Error('Purchase invoice posting failed');
  }
  
  console.log(`   ✅ Journal Entry created: JE-${result.journalEntry?.entryNumber}`);

  // 3. Verify Journal Entry Lines
  const journalEntry = await prisma.journalEntry.findUnique({
    where: { id: result.journalEntry!.id },
    include: {
      lines: {
        include: { account: true },
        orderBy: { lineNumber: 'asc' }
      }
    }
  });

  console.log('\n3️⃣ Journal Entry Lines:');
  let totalDebits = new Decimal(0);
  let totalCredits = new Decimal(0);
  
  journalEntry!.lines.forEach((line) => {
    totalDebits = totalDebits.plus(line.debitAmount);
    totalCredits = totalCredits.plus(line.creditAmount);
    
    console.log(`   ${line.lineNumber}. ${line.account.accountCode} - ${line.account.accountName}`);
    console.log(`      Debit:  $${line.debitAmount.toString().padStart(10)}`);
    console.log(`      Credit: $${line.creditAmount.toString().padStart(10)}`);
  });
  
  console.log(`\n   Balanced: ${totalDebits.equals(totalCredits) ? '✅ YES' : '❌ NO'}`);

  console.log('\n✅ Purchase Invoice Integration Test Complete!\n');
}

async function testSupplierPaymentIntegration() {
  console.log('💳 Testing Supplier Payment Integration...\n');

  // 1. Create Supplier Payment
  console.log('1️⃣ Creating supplier payment...');
  
  const paymentNumber = `SP-TEST-${Date.now()}`;
  const payment = await prisma.supplierPayment.create({
    data: {
      paymentNumber: paymentNumber,
      supplierId: supplierId,
      invoiceId: purchaseInvoiceId,
      paymentDate: new Date('2025-10-20'),
      paymentMethod: 'bank_transfer',
      amount: new Decimal(330.00),
      referenceNumber: 'SPREF456',
      notes: 'Test supplier payment',
      createdBy: testUserId
    }
  });

  console.log(`   ✅ Created payment: ${paymentNumber} for $${payment.amount}`);

  // 2. Post Payment to GL
  console.log('\n2️⃣ Posting supplier payment to General Ledger...');
  const result = await createSupplierPaymentJournalEntry(payment.id, testUserId);
  
  if (!result.success) {
    console.error('   ❌ Failed to post supplier payment:', result.error);
    throw new Error('Supplier payment posting failed');
  }
  
  console.log(`   ✅ Journal Entry created: JE-${result.journalEntry?.entryNumber}`);

  // 3. Verify Journal Entry Lines
  const journalEntry = await prisma.journalEntry.findUnique({
    where: { id: result.journalEntry!.id },
    include: {
      lines: {
        include: { account: true },
        orderBy: { lineNumber: 'asc' }
      }
    }
  });

  console.log('\n3️⃣ Journal Entry Lines:');
  journalEntry!.lines.forEach((line) => {
    console.log(`   ${line.lineNumber}. ${line.account.accountCode} - ${line.account.accountName}`);
    console.log(`      Debit:  $${line.debitAmount.toString().padStart(10)}`);
    console.log(`      Credit: $${line.creditAmount.toString().padStart(10)}`);
  });

  console.log('\n✅ Supplier Payment Integration Test Complete!\n');
}

async function generateTestSummary() {
  console.log('📊 FINANCIAL INTEGRATION TEST SUMMARY\n');
  console.log('='.repeat(60));

  // Count journal entries
  const journalEntries = await prisma.journalEntry.findMany({
    where: {
      referenceNumber: {
        contains: 'TEST'
      }
    },
    include: {
      lines: {
        include: { account: true }
      }
    }
  });

  console.log(`\n✅ Total Test Journal Entries Created: ${journalEntries.length}`);
  
  journalEntries.forEach((je, index) => {
    console.log(`\n${index + 1}. ${je.entryNumber} - ${je.description}`);
    console.log(`   Date: ${je.entryDate.toISOString().split('T')[0]}`);
    console.log(`   Status: ${je.status}`);
    console.log(`   Lines: ${je.lines.length}`);
    
    let totalDebit = new Decimal(0);
    let totalCredit = new Decimal(0);
    
    je.lines.forEach((line) => {
      totalDebit = totalDebit.plus(line.debitAmount);
      totalCredit = totalCredit.plus(line.creditAmount);
    });
    
    console.log(`   Total Debits: $${totalDebit}`);
    console.log(`   Total Credits: $${totalCredit}`);
    console.log(`   Balanced: ${totalDebit.equals(totalCredit) ? '✅' : '❌'}`);
  });

  // Summary by account
  console.log('\n' + '='.repeat(60));
  console.log('ACCOUNT ACTIVITY SUMMARY');
  console.log('='.repeat(60));

  const accountActivity = await prisma.$queryRaw<Array<{
    accountCode: string;
    accountName: string;
    totalDebits: number;
    totalCredits: number;
    balance: number;
  }>>`
    SELECT 
      a.accountCode,
      a.accountName,
      COALESCE(SUM(gl.debitAmount), 0) as totalDebits,
      COALESCE(SUM(gl.creditAmount), 0) as totalCredits,
      COALESCE(SUM(gl.debitAmount) - SUM(gl.creditAmount), 0) as balance
    FROM accounts a
    LEFT JOIN general_ledger gl ON gl.accountId = a.id
    WHERE a.accountCode IN ('1000', '1200', '1300', '2000', '4000', '5000')
    GROUP BY a.id, a.accountCode, a.accountName
    ORDER BY a.accountCode
  `;

  accountActivity.forEach((acc) => {
    console.log(`\n${acc.accountCode} - ${acc.accountName}`);
    console.log(`   Debits:  $${acc.totalDebits.toFixed(2)}`);
    console.log(`   Credits: $${acc.totalCredits.toFixed(2)}`);
    console.log(`   Balance: $${acc.balance.toFixed(2)}`);
  });

  console.log('\n' + '='.repeat(60));
  console.log('✅ FINANCIAL INTEGRATION TEST COMPLETED SUCCESSFULLY!');
  console.log('='.repeat(60) + '\n');
}

async function runTests() {
  try {
    await setupTestData();
    await testSalesInvoiceIntegration();
    await testCustomerPaymentIntegration();
    await testPurchaseInvoiceIntegration();
    await testSupplierPaymentIntegration();
    await generateTestSummary();
  } catch (error) {
    console.error('\n❌ Test failed:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the tests
runTests()
  .then(() => {
    console.log('✅ All tests completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Test suite failed:', error);
    process.exit(1);
  });
