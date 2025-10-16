/**
 * Database Connection Test
 * Quick test to verify HostGator database connection
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testConnection() {
  try {
    console.log('🔍 Testing database connection...');
    
    // Test basic connection
    await prisma.$connect();
    console.log('✅ Database connection successful!');
    
    // Test table access
    const userCount = await prisma.user.count();
    console.log(`✅ Users table accessible - Found ${userCount} users`);
    
    const settingsCount = await prisma.appSetting.count();
    console.log(`✅ Settings table accessible - Found ${settingsCount} settings`);
    
    // Test table creation
    const tables = await prisma.$queryRaw`SHOW TABLES`;
    console.log(`✅ Database contains ${(tables as any[]).length} tables`);
    
    console.log('\n🎉 Database is fully functional!');
    
  } catch (error) {
    console.error('❌ Database test failed:', error);
  } finally {
    await prisma.$disconnect();
  }
}

testConnection();