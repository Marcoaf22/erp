import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  // 1. Create Tenant
  const tenant = await prisma.tenant.create({
    data: {
      name: 'Demo Company',
      subdomain: 'demo',
      baseCurrency: 'BOB',
      secondaryCurrency: 'USD',
      maxLoginAttempts: 5,
    },
  });
  console.log(`✅ Created tenant: ${tenant.name} (${tenant.id})`);

  // 2. Create Role with permissions
  const role = await prisma.role.create({
    data: {
      name: 'Admin',
      description: 'Administrator with full access',
      permissions: {
        users: ['read', 'write', 'delete'],
        roles: ['read', 'write', 'delete'],
        tenants: ['read', 'write'],
      },
      tenantId: tenant.id,
    },
  });
  console.log(`✅ Created role: ${role.name}`);

  // 3. Create User
  const hashedPassword = await bcrypt.hash('demo1234', 12);
  const user = await prisma.user.create({
    data: {
      email: 'admin@demo.com',
      password: hashedPassword,
      name: 'Demo Admin',
      isActive: true,
      roleId: role.id,
      tenantId: tenant.id,
    },
  });
  console.log(`✅ Created user: ${user.email}`);

  console.log('\n📋 Login credentials:');
  console.log('   Email:    admin@demo.com');
  console.log('   Password: demo1234');
  console.log('   Tenant:   demo');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
