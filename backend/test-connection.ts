import { config } from 'dotenv';
config();
import { PrismaClient } from '@prisma/client';

console.log('DATABASE_URL:', process.env.DATABASE_URL);

const prisma = new PrismaClient();

prisma.$connect()
  .then(() => {
    console.log('✅ Connected!');
    prisma.$disconnect();
  })
  .catch((e) => {
    console.error('❌ Failed:', e.message);
    process.exit(1);
  });