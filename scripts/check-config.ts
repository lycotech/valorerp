import { prisma } from '../lib/prisma';

async function checkConfig() {
  const settings = await prisma.appSetting.findMany();
  console.log('\nCurrent Financial Settings:');
  console.log('═══════════════════════════════════');
  
  for (const setting of settings) {
    if (setting.key.includes('account') || setting.key.includes('Account')) {
      console.log(`${setting.key}: ${setting.value}`);
    }
  }
  
  // Check specific accounts
  const arAccount = await prisma.account.findUnique({ where: { accountCode: '1200' } });
  const salesAccount = await prisma.account.findUnique({ where: { accountCode: '4000' } });
  const taxAccount = await prisma.account.findUnique({ where: { accountCode: '2300' } });
  
  console.log('\n\nAccount Details:');
  console.log('═══════════════════════════════════');
  if (arAccount) console.log(`✅ 1200 - ${arAccount.accountName} (ID: ${arAccount.id})`);
  if (salesAccount) console.log(`✅ 4000 - ${salesAccount.accountName} (ID: ${salesAccount.id})`);
  if (taxAccount) console.log(`✅ 2300 - ${taxAccount.accountName} (ID: ${taxAccount.id})`);
  else console.log(`❌ 2300 - Sales Tax Payable NOT FOUND`);
  
  await prisma.$disconnect();
}

checkConfig();
