/**
 * Seed Chart of Accounts for Financial Integration Testing
 * Creates a basic CoA with all required accounts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function seedChartOfAccounts() {
  console.log('\n📊 Seeding Chart of Accounts...\n');

  // Get or create a user for createdBy field
  let user = await prisma.user.findFirst();
  if (!user) {
    console.log('❌ No users found. Please create a user first.');
    return;
  }

  const accounts = [
    // ===== ASSETS =====
    { code: '1000', name: 'Cash', type: 'asset', subType: 'current_asset', parentCode: null },
    { code: '1010', name: 'Petty Cash', type: 'asset', subType: 'current_asset', parentCode: null },
    { code: '1020', name: 'Bank Account', type: 'asset', subType: 'current_asset', parentCode: null },
    { code: '1200', name: 'Accounts Receivable', type: 'asset', subType: 'current_asset', parentCode: null },
    { code: '1300', name: 'Inventory', type: 'asset', subType: 'current_asset', parentCode: null },
    { code: '1400', name: 'Prepaid Expenses', type: 'asset', subType: 'current_asset', parentCode: null },
    { code: '1500', name: 'Fixed Assets', type: 'asset', subType: 'fixed_asset', parentCode: null },
    { code: '1510', name: 'Equipment', type: 'asset', subType: 'fixed_asset', parentCode: '1500' },
    { code: '1520', name: 'Furniture & Fixtures', type: 'asset', subType: 'fixed_asset', parentCode: '1500' },
    { code: '1530', name: 'Vehicles', type: 'asset', subType: 'fixed_asset', parentCode: '1500' },
    { code: '1600', name: 'Accumulated Depreciation', type: 'asset', subType: 'fixed_asset', parentCode: null },

    // ===== LIABILITIES =====
    { code: '2000', name: 'Accounts Payable', type: 'liability', subType: 'current_liability', parentCode: null },
    { code: '2100', name: 'Short Term Loans', type: 'liability', subType: 'current_liability', parentCode: null },
    { code: '2200', name: 'Accrued Expenses', type: 'liability', subType: 'current_liability', parentCode: null },
    { code: '2300', name: 'Unearned Revenue', type: 'liability', subType: 'current_liability', parentCode: null },
    { code: '2500', name: 'Long Term Debt', type: 'liability', subType: 'long_term_liability', parentCode: null },

    // ===== EQUITY =====
    { code: '3000', name: 'Owner Equity', type: 'equity', subType: 'owner_equity', parentCode: null },
    { code: '3100', name: 'Retained Earnings', type: 'equity', subType: 'retained_earnings', parentCode: null },
    { code: '3200', name: 'Drawings', type: 'equity', subType: 'owner_equity', parentCode: null },

    // ===== REVENUE =====
    { code: '4000', name: 'Sales Revenue', type: 'revenue', subType: 'operating_revenue', parentCode: null },
    { code: '4100', name: 'Service Revenue', type: 'revenue', subType: 'operating_revenue', parentCode: null },
    { code: '4200', name: 'Other Income', type: 'revenue', subType: 'other_income', parentCode: null },
    { code: '4300', name: 'Interest Income', type: 'revenue', subType: 'other_income', parentCode: null },

    // ===== COST OF GOODS SOLD =====
    { code: '5000', name: 'Cost of Goods Sold', type: 'cost_of_goods_sold', subType: 'direct_cost', parentCode: null },
    { code: '5100', name: 'Purchase Returns', type: 'cost_of_goods_sold', subType: 'direct_cost', parentCode: null },

    // ===== EXPENSES =====
    { code: '6000', name: 'Operating Expenses', type: 'expense', subType: 'operating_expense', parentCode: null },
    { code: '6100', name: 'Salaries & Wages', type: 'expense', subType: 'operating_expense', parentCode: '6000' },
    { code: '6200', name: 'Rent Expense', type: 'expense', subType: 'operating_expense', parentCode: '6000' },
    { code: '6300', name: 'Utilities Expense', type: 'expense', subType: 'operating_expense', parentCode: '6000' },
    { code: '6400', name: 'Insurance Expense', type: 'expense', subType: 'operating_expense', parentCode: '6000' },
    { code: '6500', name: 'Depreciation Expense', type: 'expense', subType: 'operating_expense', parentCode: '6000' },
    { code: '6600', name: 'Office Supplies', type: 'expense', subType: 'operating_expense', parentCode: '6000' },
    { code: '6700', name: 'Marketing & Advertising', type: 'expense', subType: 'operating_expense', parentCode: '6000' },
    { code: '6800', name: 'Travel Expense', type: 'expense', subType: 'operating_expense', parentCode: '6000' },
    { code: '6900', name: 'Professional Fees', type: 'expense', subType: 'operating_expense', parentCode: '6000' },
    { code: '7000', name: 'Interest Expense', type: 'expense', subType: 'financial_expense', parentCode: null },
    { code: '7100', name: 'Bank Charges', type: 'expense', subType: 'financial_expense', parentCode: null },
    { code: '8000', name: 'Income Tax Expense', type: 'expense', subType: 'tax_expense', parentCode: null },
  ];

  let created = 0;
  let skipped = 0;

  for (const account of accounts) {
    const existing = await prisma.account.findUnique({
      where: { accountCode: account.code }
    });

    if (!existing) {
      await prisma.account.create({
        data: {
          accountCode: account.code,
          accountName: account.name,
          accountType: account.type as any,
          accountSubType: account.subType as any,
          parentAccountId: account.parentCode 
            ? (await prisma.account.findUnique({ where: { accountCode: account.parentCode } }))?.id
            : null,
          isActive: true,
          description: `${account.name} - ${account.type.toUpperCase()}`,
          createdBy: user.id
        }
      });
      console.log(`✅ Created: ${account.code} - ${account.name}`);
      created++;
    } else {
      console.log(`⏭️  Exists:  ${account.code} - ${account.name}`);
      skipped++;
    }
  }

  console.log(`\n📊 Summary:`);
  console.log(`   Created: ${created} accounts`);
  console.log(`   Skipped: ${skipped} existing accounts`);
  console.log(`   Total:   ${accounts.length} accounts`);
  console.log(`\n✅ Chart of Accounts seeding complete!\n`);
}

async function seedFiscalYearAndPeriods() {
  console.log('📅 Seeding Fiscal Year and Periods...\n');

  // Get user for createdBy field
  let user = await prisma.user.findFirst();
  if (!user) {
    console.log('❌ No users found. Please create a user first.');
    return;
  }

  // Create Fiscal Year 2025
  let fiscalYear = await prisma.fiscalYear.findFirst({
    where: { yearName: '2025' }
  });

  if (!fiscalYear) {
    fiscalYear = await prisma.fiscalYear.create({
      data: {
        yearName: '2025',
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
        isCurrent: true,
        isClosed: false,
        createdBy: user.id
      }
    });
    console.log('✅ Created Fiscal Year 2025');
  } else {
    console.log('⏭️  Fiscal Year 2025 already exists');
  }

  // Create 12 periods
  const months = [
    { name: 'January', month: 1 },
    { name: 'February', month: 2 },
    { name: 'March', month: 3 },
    { name: 'April', month: 4 },
    { name: 'May', month: 5 },
    { name: 'June', month: 6 },
    { name: 'July', month: 7 },
    { name: 'August', month: 8 },
    { name: 'September', month: 9 },
    { name: 'October', month: 10 },
    { name: 'November', month: 11 },
    { name: 'December', month: 12 },
  ];

  let createdPeriods = 0;
  let skippedPeriods = 0;

  for (const monthData of months) {
    const periodName = `${monthData.name} 2025`;
    const startDate = new Date(2025, monthData.month - 1, 1);
    const endDate = new Date(2025, monthData.month, 0); // Last day of month

    const existing = await prisma.fiscalPeriod.findFirst({
      where: {
        fiscalYearId: fiscalYear.id,
        periodNumber: monthData.month
      }
    });

    if (!existing) {
      await prisma.fiscalPeriod.create({
        data: {
          fiscalYearId: fiscalYear.id,
          periodName: periodName,
          periodNumber: monthData.month,
          startDate: startDate,
          endDate: endDate,
          status: monthData.month <= 10 ? 'open' : 'closed' // October and earlier are open
        }
      });
      console.log(`✅ Created period: ${periodName}`);
      createdPeriods++;
    } else {
      skippedPeriods++;
    }
  }

  console.log(`\n📅 Summary:`);
  console.log(`   Created: ${createdPeriods} periods`);
  console.log(`   Skipped: ${skippedPeriods} existing periods`);
  console.log(`\n✅ Fiscal periods seeding complete!\n`);
}

async function main() {
  try {
    await seedChartOfAccounts();
    await seedFiscalYearAndPeriods();
    
    console.log('='.repeat(60));
    console.log('✅ ALL SEEDING COMPLETED SUCCESSFULLY!');
    console.log('='.repeat(60));
    console.log('\n💡 Next steps:');
    console.log('   1. Run the financial integration test:');
    console.log('      npx ts-node scripts/test-financial-integration-simple.ts');
    console.log('   2. Or use the API to create test data\n');
  } catch (error) {
    console.error('\n❌ Seeding failed:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
