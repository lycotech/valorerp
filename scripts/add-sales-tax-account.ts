import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function addSalesTaxAccount() {
  console.log('Adding Sales Tax Payable account...\n');
  
  const user = await prisma.user.findFirst();
  if (!user) {
    console.log('❌ No users found');
    await prisma.$disconnect();
    return;
  }
  
  const existing = await prisma.account.findUnique({
    where: { accountCode: '2350' }
  });
  
  if (!existing) {
    await prisma.account.create({
      data: {
        accountCode: '2350',
        accountName: 'Sales Tax Payable',
        accountType: 'liability',
        accountSubType: 'current_liability',
        isActive: true,
        description: 'Sales tax collected from customers',
        createdBy: user.id
      }
    });
    console.log('✅ Created: 2350 - Sales Tax Payable');
  } else {
    console.log('⏭️  Account 2350 already exists');
  }
  
  await prisma.$disconnect();
}

addSalesTaxAccount();
