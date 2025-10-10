import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function updatePrivileges() {
  try {
    console.log('🔧 Updating user privileges for Customers and Suppliers modules...\n');

    // Get all users
    const users = await prisma.user.findMany({
      select: { id: true, username: true, role: true },
    });

    console.log(`Found ${users.length} users to update.\n`);

    for (const user of users) {
      console.log(`Updating ${user.username} (${user.role})...`);

      // Add customer menu permission based on role
      const customerAccess = user.role === 'admin' || user.role === 'manager';
      await prisma.userMenuPermission.upsert({
        where: {
          userId_menuItem: {
            userId: user.id,
            menuItem: 'customers',
          },
        },
        update: {
          canAccess: customerAccess,
        },
        create: {
          userId: user.id,
          menuItem: 'customers',
          canAccess: customerAccess,
        },
      });

      // Add supplier menu permission based on role
      const supplierAccess = user.role === 'admin' || user.role === 'manager';
      await prisma.userMenuPermission.upsert({
        where: {
          userId_menuItem: {
            userId: user.id,
            menuItem: 'suppliers',
          },
        },
        update: {
          canAccess: supplierAccess,
        },
        create: {
          userId: user.id,
          menuItem: 'suppliers',
          canAccess: supplierAccess,
        },
      });

      console.log(`  ✅ ${user.username}: Customers=${customerAccess}, Suppliers=${supplierAccess}`);
    }

    console.log('\n✅ User privileges updated successfully!');
    console.log('\n📋 Summary:');
    console.log('  - Admins: Full access to Customers and Suppliers');
    console.log('  - Managers: Full access to Customers and Suppliers');
    console.log('  - Users: No access by default (can be granted manually)\n');

  } catch (error) {
    console.error('❌ Error updating privileges:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

updatePrivileges()
  .then(() => {
    console.log('Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
