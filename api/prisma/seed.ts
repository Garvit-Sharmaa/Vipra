import { PrismaClient, UserRole, AccountStatus } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const connectionString =
  process.env.DATABASE_URL ??
  'postgresql://postgres:password@localhost:5432/vipra_connect_dev';

const pool = new Pool({ connectionString });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) } as any);

async function main() {
  const masterDataSeed: Array<{
    category: string;
    name: string;
    nameHi?: string;
    code?: string;
    sortOrder: number;
  }> = [
    // States
    { category: 'states', name: 'Gujarat', nameHi: 'गुजरात', code: 'GJ', sortOrder: 1 },
    { category: 'states', name: 'Maharashtra', nameHi: 'महाराष्ट्र', code: 'MH', sortOrder: 2 },
    { category: 'states', name: 'Rajasthan', nameHi: 'राजस्थान', code: 'RJ', sortOrder: 3 },
    { category: 'states', name: 'Uttar Pradesh', nameHi: 'उत्तर प्रदेश', code: 'UP', sortOrder: 4 },
    { category: 'states', name: 'Delhi', nameHi: 'दिल्ली', code: 'DL', sortOrder: 5 },
    // Work Statuses
    { category: 'work-statuses', name: 'Employee', nameHi: 'कर्मचारी', code: 'EMPLOYEE', sortOrder: 1 },
    { category: 'work-statuses', name: 'Business Owner', nameHi: 'व्यापारी', code: 'BUSINESS_OWNER', sortOrder: 2 },
    { category: 'work-statuses', name: 'Self-employed', nameHi: 'स्वरोजगार', code: 'SELF_EMPLOYED', sortOrder: 3 },
    { category: 'work-statuses', name: 'Student', nameHi: 'छात्र', code: 'STUDENT', sortOrder: 4 },
    { category: 'work-statuses', name: 'Retired', nameHi: 'सेवानिवृत्त', code: 'RETIRED', sortOrder: 5 },
    { category: 'work-statuses', name: 'Other', nameHi: 'अन्य', code: 'OTHER', sortOrder: 6 },
    // Languages
    { category: 'languages', name: 'English', nameHi: 'अंग्रेज़ी', code: 'en', sortOrder: 1 },
    { category: 'languages', name: 'Hindi', nameHi: 'हिन्दी', code: 'hi', sortOrder: 2 },
    // Qualifications
    { category: 'qualifications', name: 'Graduate', nameHi: 'स्नातक', sortOrder: 1 },
    { category: 'qualifications', name: 'Post Graduate', nameHi: 'स्नातकोत्तर', sortOrder: 2 },
    { category: 'qualifications', name: 'Doctorate / PhD', nameHi: 'पीएचडी', sortOrder: 3 },
    { category: 'qualifications', name: 'Diploma / Professional', nameHi: 'डिप्लोमा', sortOrder: 4 },
    // Professions
    { category: 'professions', name: 'Software / IT', nameHi: 'सॉफ्टवेयर / आईटी', sortOrder: 1 },
    { category: 'professions', name: 'Doctor / Healthcare', nameHi: 'चिकित्सक', sortOrder: 2 },
    { category: 'professions', name: 'Chartered Accountant / Finance', nameHi: 'चार्टर्ड अकाउंटेंट', sortOrder: 3 },
    { category: 'professions', name: 'Advocate / Legal', nameHi: 'वकील', sortOrder: 4 },
    { category: 'professions', name: 'Educator / Academic', nameHi: 'शिक्षक', sortOrder: 5 },
    { category: 'professions', name: 'Business / Trade', nameHi: 'व्यापार', sortOrder: 6 },
    // Communities
    { category: 'communities', name: 'Brahmin', nameHi: 'ब्राह्मण', sortOrder: 1 },
    // Organizations
    { category: 'organizations', name: 'VIPRA Global Alliance Foundation', nameHi: 'विप्रा ग्लोबल अलायंस फाउंडेशन', code: 'VGF', sortOrder: 1 },
  ];

  for (const item of masterDataSeed) {
    await prisma.masterDataItem.upsert({
      where: { category_name: { category: item.category, name: item.name } },
      update: { nameHi: item.nameHi ?? null, code: item.code ?? null, sortOrder: item.sortOrder },
      create: item,
    });
  }

  // Default launch campaign for QR / attribution testing
  await prisma.campaign.upsert({
    where: { code: 'VIPRA_LAUNCH' },
    update: {},
    create: {
      code: 'VIPRA_LAUNCH',
      name: 'VIPRA Connect Phase 1 Launch',
      source: 'QR',
      isActive: true,
    },
  });

  // Dev Super Admin & Verifier accounts (phone OTP auth)
  await prisma.account.upsert({
    where: { countryCode_phoneNumber: { countryCode: '+91', phoneNumber: '9999999999' } },
    update: { role: UserRole.SUPER_ADMIN, status: AccountStatus.ACTIVE },
    create: {
      countryCode: '+91',
      phoneNumber: '9999999999',
      role: UserRole.SUPER_ADMIN,
      status: AccountStatus.ACTIVE,
      mobileVerifiedAt: new Date(),
    },
  });

  console.log('Seeded VIPRA Connect master data, launch campaign, and dev super-admin.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

