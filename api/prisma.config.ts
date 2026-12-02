import { defineConfig } from 'prisma/config';
import 'dotenv/config';

export default defineConfig({
  datasourceUrl: process.env.DATABASE_URL ?? 'postgresql://postgres:password@localhost:5432/vipra_connect_dev',
});
