import { Client } from 'pg';

const client = new Client({
  host: 'localhost',
  port: 5432,
  user: 'erp_user',
  password: 'erp_password',
  database: 'postgres_saas'
});

client.connect()
  .then(() => {
    console.log('✅ Connected via pg!');
    client.end();
  })
  .catch((e) => {
    console.error('❌ Failed:', e.message);
    process.exit(1);
  });