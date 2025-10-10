import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function seedCustomersAndSuppliers() {
  console.log('🌱 Seeding sample customers and suppliers...\n');

  try {
    // Sample Customers
    const customers = [
      {
        customerCode: 'CUST001',
        customerName: 'ABC Corporation',
        contactPerson: 'John Smith',
        email: 'john.smith@abc.com',
        phone: '+1 (555) 123-4567',
        address: '123 Business Ave',
        city: 'New York',
        state: 'NY',
        country: 'United States',
        postalCode: '10001',
        taxId: '12-3456789',
        creditLimit: 50000.00,
        paymentTerms: 'Net 30',
        notes: 'Premium customer - established 2020',
        isActive: true,
      },
      {
        customerCode: 'CUST002',
        customerName: 'Tech Solutions Inc',
        contactPerson: 'Sarah Johnson',
        email: 'sarah.j@techsolutions.com',
        phone: '+1 (555) 234-5678',
        address: '456 Innovation Drive',
        city: 'San Francisco',
        state: 'CA',
        country: 'United States',
        postalCode: '94102',
        taxId: '98-7654321',
        creditLimit: 75000.00,
        paymentTerms: 'Net 45',
        notes: 'Regular orders, excellent payment history',
        isActive: true,
      },
      {
        customerCode: 'CUST003',
        customerName: 'Global Retail Ltd',
        contactPerson: 'Michael Chen',
        email: 'mchen@globalretail.com',
        phone: '+1 (555) 345-6789',
        address: '789 Commerce Street',
        city: 'Chicago',
        state: 'IL',
        country: 'United States',
        postalCode: '60601',
        taxId: '45-6789012',
        creditLimit: 100000.00,
        paymentTerms: 'Net 60',
        notes: 'Large volume orders, seasonal peaks',
        isActive: true,
      },
      {
        customerCode: 'CUST004',
        customerName: 'Small Business Co',
        contactPerson: 'Emily Davis',
        email: 'emily@smallbiz.com',
        phone: '+1 (555) 456-7890',
        address: '321 Main Street',
        city: 'Austin',
        state: 'TX',
        country: 'United States',
        postalCode: '78701',
        creditLimit: 10000.00,
        paymentTerms: 'Net 30',
        notes: 'New customer - started 2025',
        isActive: true,
      },
    ];

    console.log('Creating customers...');
    for (const customer of customers) {
      const existing = await prisma.customer.findUnique({
        where: { customerCode: customer.customerCode },
      });

      if (existing) {
        console.log(`  ⚠️  Customer ${customer.customerCode} already exists, skipping...`);
      } else {
        await prisma.customer.create({ data: customer });
        console.log(`  ✅ Created customer: ${customer.customerName}`);
      }
    }

    // Sample Suppliers
    const suppliers = [
      {
        supplierCode: 'SUP001',
        supplierName: 'Premier Wholesalers Inc',
        contactPerson: 'Robert Williams',
        email: 'robert@premierwholesale.com',
        phone: '+1 (555) 111-2222',
        address: '100 Distribution Way',
        city: 'Los Angeles',
        state: 'CA',
        country: 'United States',
        postalCode: '90001',
        taxId: '11-2233445',
        paymentTerms: 'Net 30',
        bankName: 'First National Bank',
        bankAccount: '1234567890',
        notes: 'Primary supplier for electronics',
        isActive: true,
      },
      {
        supplierCode: 'SUP002',
        supplierName: 'Quality Parts Distributors',
        contactPerson: 'Lisa Anderson',
        email: 'l.anderson@qualityparts.com',
        phone: '+1 (555) 222-3333',
        address: '250 Industrial Blvd',
        city: 'Detroit',
        state: 'MI',
        country: 'United States',
        postalCode: '48201',
        taxId: '22-3344556',
        paymentTerms: 'Net 45',
        bankName: 'Commerce Bank',
        bankAccount: '2345678901',
        notes: 'Reliable delivery, good prices',
        isActive: true,
      },
      {
        supplierCode: 'SUP003',
        supplierName: 'International Trading Co',
        contactPerson: 'David Martinez',
        email: 'david.m@intltrading.com',
        phone: '+1 (555) 333-4444',
        address: '500 Import Plaza',
        city: 'Miami',
        state: 'FL',
        country: 'United States',
        postalCode: '33101',
        taxId: '33-4455667',
        paymentTerms: 'Net 60',
        bankName: 'International Bank',
        bankAccount: '3456789012',
        notes: 'Overseas supplier, longer lead times',
        isActive: true,
      },
      {
        supplierCode: 'SUP004',
        supplierName: 'Local Supply House',
        contactPerson: 'Jennifer Taylor',
        email: 'jen@localsupply.com',
        phone: '+1 (555) 444-5555',
        address: '75 Market Road',
        city: 'Seattle',
        state: 'WA',
        country: 'United States',
        postalCode: '98101',
        taxId: '44-5566778',
        paymentTerms: 'Net 15',
        bankName: 'Regional Bank',
        bankAccount: '4567890123',
        notes: 'Fast local delivery, emergency orders',
        isActive: true,
      },
      {
        supplierCode: 'SUP005',
        supplierName: 'Budget Materials Ltd',
        contactPerson: 'Thomas Brown',
        email: 'tbrown@budgetmaterials.com',
        phone: '+1 (555) 555-6666',
        address: '888 Economy Street',
        city: 'Phoenix',
        state: 'AZ',
        country: 'United States',
        postalCode: '85001',
        taxId: '55-6677889',
        paymentTerms: 'Net 30',
        bankName: 'Southwest Bank',
        bankAccount: '5678901234',
        notes: 'Budget option, bulk orders only',
        isActive: true,
      },
    ];

    console.log('\nCreating suppliers...');
    for (const supplier of suppliers) {
      const existing = await prisma.supplier.findUnique({
        where: { supplierCode: supplier.supplierCode },
      });

      if (existing) {
        console.log(`  ⚠️  Supplier ${supplier.supplierCode} already exists, skipping...`);
      } else {
        await prisma.supplier.create({ data: supplier });
        console.log(`  ✅ Created supplier: ${supplier.supplierName}`);
      }
    }

    console.log('\n✅ Sample data seeded successfully!');
    console.log('\n📊 Summary:');
    console.log(`  - Customers: ${customers.length} records`);
    console.log(`  - Suppliers: ${suppliers.length} records`);
    console.log('\n🌐 You can now view them at:');
    console.log('  - http://localhost:3000/dashboard/customers');
    console.log('  - http://localhost:3000/dashboard/suppliers\n');

  } catch (error) {
    console.error('❌ Error seeding data:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

seedCustomersAndSuppliers()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
