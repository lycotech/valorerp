import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function updateConfig() {
  console.log('Updating financial configuration...\n');
  
  // Get account IDs
  const arAccount = await prisma.account.findUnique({ where: { accountCode: '1200' } });
  const salesAccount = await prisma.account.findUnique({ where: { accountCode: '4000' } });
  const taxAccount = await prisma.account.findUnique({ where: { accountCode: '2350' } });
  const apAccount = await prisma.account.findUnique({ where: { accountCode: '2000' } });
  const inventoryAccount = await prisma.account.findUnique({ where: { accountCode: '1300' } });
  const cashAccount = await prisma.account.findUnique({ where: { accountCode: '1000' } });
  const cogsAccount = await prisma.account.findUnique({ where: { accountCode: '5000' } });
  
  if (!arAccount || !salesAccount || !taxAccount || !apAccount || !inventoryAccount || !cashAccount || !cogsAccount) {
    console.log('❌ Missing required accounts!');
    await prisma.$disconnect();
    return;
  }
  
  const settings = [
    { key: 'accountsReceivableId', value: arAccount.id.toString() },
    { key: 'salesRevenueId', value: salesAccount.id.toString() },
    { key: 'salesTaxPayableId', value: taxAccount.id.toString() },
    { key: 'accountsPayableId', value: apAccount.id.toString() },
    { key: 'inventoryAssetId', value: inventoryAccount.id.toString() },
    { key: 'cashAccountId', value: cashAccount.id.toString() },
    { key: 'costOfGoodsSoldId', value: cogsAccount.id.toString() },
  ];
  
  for (const setting of settings) {
    const existing = await prisma.appSetting.findUnique({
      where: { key: setting.key }
    });
    
    if (existing) {
      await prisma.appSetting.update({
        where: { key: setting.key },
        data: { value: setting.value }
      });
      console.log(`✅ Updated: ${setting.key} = ${setting.value}`);
    } else {
      await prisma.appSetting.create({
        data: { key: setting.key, value: setting.value }
      });
      console.log(`✅ Created: ${setting.key} = ${setting.value}`);
    }
  }
  
  console.log('\n✅ Financial configuration updated!');
  console.log('\nAccount Mappings:');
  console.log(`   1200 - Accounts Receivable (ID: ${arAccount.id})`);
  console.log(`   4000 - Sales Revenue (ID: ${salesAccount.id})`);
  console.log(`   2350 - Sales Tax Payable (ID: ${taxAccount.id})`);
  console.log(`   2000 - Accounts Payable (ID: ${apAccount.id})`);
  console.log(`   1300 - Inventory (ID: ${inventoryAccount.id})`);
  console.log(`   1000 - Cash (ID: ${cashAccount.id})`);
  console.log(`   5000 - COGS (ID: ${cogsAccount.id})`);
  
  await prisma.$disconnect();
}

updateConfig();
