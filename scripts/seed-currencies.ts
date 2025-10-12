import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function seedCurrencies() {
  console.log('🌍 Seeding currencies...');

  // Get admin user (assuming user with id 1 is admin)
  const adminUser = await prisma.user.findFirst({
    where: { role: 'admin' }
  });

  if (!adminUser) {
    console.error('❌ No admin user found. Please create an admin user first.');
    process.exit(1);
  }

  const userId = adminUser.id;

  // Major world currencies
  const currencies = [
    {
      code: 'USD',
      name: 'US Dollar',
      symbol: '$',
      decimalPlaces: 2,
      isActive: true,
      isBaseCurrency: true, // USD as default base
      createdBy: userId
    },
    {
      code: 'EUR',
      name: 'Euro',
      symbol: '€',
      decimalPlaces: 2,
      isActive: true,
      isBaseCurrency: false,
      createdBy: userId
    },
    {
      code: 'GBP',
      name: 'British Pound',
      symbol: '£',
      decimalPlaces: 2,
      isActive: true,
      isBaseCurrency: false,
      createdBy: userId
    },
    {
      code: 'JPY',
      name: 'Japanese Yen',
      symbol: '¥',
      decimalPlaces: 0, // Yen doesn't use decimal places
      isActive: true,
      isBaseCurrency: false,
      createdBy: userId
    },
    {
      code: 'CNY',
      name: 'Chinese Yuan',
      symbol: '¥',
      decimalPlaces: 2,
      isActive: true,
      isBaseCurrency: false,
      createdBy: userId
    },
    {
      code: 'AUD',
      name: 'Australian Dollar',
      symbol: 'A$',
      decimalPlaces: 2,
      isActive: true,
      isBaseCurrency: false,
      createdBy: userId
    },
    {
      code: 'CAD',
      name: 'Canadian Dollar',
      symbol: 'C$',
      decimalPlaces: 2,
      isActive: true,
      isBaseCurrency: false,
      createdBy: userId
    },
    {
      code: 'CHF',
      name: 'Swiss Franc',
      symbol: 'CHF',
      decimalPlaces: 2,
      isActive: true,
      isBaseCurrency: false,
      createdBy: userId
    },
    {
      code: 'INR',
      name: 'Indian Rupee',
      symbol: '₹',
      decimalPlaces: 2,
      isActive: true,
      isBaseCurrency: false,
      createdBy: userId
    },
    {
      code: 'SGD',
      name: 'Singapore Dollar',
      symbol: 'S$',
      decimalPlaces: 2,
      isActive: true,
      isBaseCurrency: false,
      createdBy: userId
    },
    {
      code: 'NGN',
      name: 'Nigerian Naira',
      symbol: '₦',
      decimalPlaces: 2,
      isActive: true,
      isBaseCurrency: false,
      createdBy: userId
    }
  ];

  // Insert currencies
  console.log('📝 Creating currencies...');
  for (const currency of currencies) {
    const exists = await prisma.currency.findUnique({
      where: { code: currency.code }
    });

    if (!exists) {
      await prisma.currency.create({
        data: currency
      });
      console.log(`  ✅ Created ${currency.code} - ${currency.name}`);
    } else {
      console.log(`  ⏭️  Skipped ${currency.code} (already exists)`);
    }
  }

  // Get created currencies
  const usd = await prisma.currency.findUnique({ where: { code: 'USD' } });
  const eur = await prisma.currency.findUnique({ where: { code: 'EUR' } });
  const gbp = await prisma.currency.findUnique({ where: { code: 'GBP' } });
  const jpy = await prisma.currency.findUnique({ where: { code: 'JPY' } });
  const cny = await prisma.currency.findUnique({ where: { code: 'CNY' } });
  const inr = await prisma.currency.findUnique({ where: { code: 'INR' } });
  const ngn = await prisma.currency.findUnique({ where: { code: 'NGN' } });

  if (!usd || !eur || !gbp || !jpy || !cny || !inr || !ngn) {
    console.error('❌ Failed to retrieve currencies');
    return;
  }

  // Sample exchange rates (as of common rates - these should be updated regularly)
  const exchangeRates = [
    // USD to other currencies
    { from: usd.id, to: eur.id, rate: 0.92, name: 'USD to EUR' },
    { from: usd.id, to: gbp.id, rate: 0.79, name: 'USD to GBP' },
    { from: usd.id, to: jpy.id, rate: 149.50, name: 'USD to JPY' },
    { from: usd.id, to: cny.id, rate: 7.24, name: 'USD to CNY' },
    { from: usd.id, to: inr.id, rate: 83.12, name: 'USD to INR' },
    { from: usd.id, to: ngn.id, rate: 1630.00, name: 'USD to NGN' },
    
    // Reverse rates (for convenience)
    { from: eur.id, to: usd.id, rate: 1.09, name: 'EUR to USD' },
    { from: gbp.id, to: usd.id, rate: 1.27, name: 'GBP to USD' },
    { from: jpy.id, to: usd.id, rate: 0.0067, name: 'JPY to USD' },
    { from: cny.id, to: usd.id, rate: 0.138, name: 'CNY to USD' },
    { from: inr.id, to: usd.id, rate: 0.012, name: 'INR to USD' },
    { from: ngn.id, to: usd.id, rate: 0.000613, name: 'NGN to USD' },
    
    // Cross rates (EUR to others)
    { from: eur.id, to: gbp.id, rate: 0.86, name: 'EUR to GBP' },
    { from: eur.id, to: jpy.id, rate: 162.50, name: 'EUR to JPY' },
    { from: gbp.id, to: eur.id, rate: 1.16, name: 'GBP to EUR' }
  ];

  console.log('\n💱 Creating exchange rates...');
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (const rate of exchangeRates) {
    const exists = await prisma.exchangeRate.findFirst({
      where: {
        fromCurrencyId: rate.from,
        toCurrencyId: rate.to,
        effectiveDate: today
      }
    });

    if (!exists) {
      await prisma.exchangeRate.create({
        data: {
          fromCurrencyId: rate.from,
          toCurrencyId: rate.to,
          rate: rate.rate,
          effectiveDate: today,
          source: 'Manual',
          notes: 'Initial seed data - Please update with current rates',
          createdBy: userId
        }
      });
      console.log(`  ✅ Created ${rate.name}: ${rate.rate}`);
    } else {
      console.log(`  ⏭️  Skipped ${rate.name} (already exists for today)`);
    }
  }

  console.log('\n✅ Currency seeding completed!');
  console.log('\n📋 Summary:');
  const currencyCount = await prisma.currency.count();
  const rateCount = await prisma.exchangeRate.count();
  console.log(`   Currencies: ${currencyCount}`);
  console.log(`   Exchange Rates: ${rateCount}`);
  console.log('\n⚠️  Important: Exchange rates are sample data. Please update with current rates!');
}

async function main() {
  try {
    await seedCurrencies();
  } catch (error) {
    console.error('❌ Error seeding currencies:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
