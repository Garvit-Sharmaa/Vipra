import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

const ALLOWED_CATEGORIES = [
  'countries',
  'states',
  'districts',
  'cities',
  'qualifications',
  'industries',
  'professions',
  'work-statuses',
  'communities',
  'sub-communities',
  'organizations',
  'languages',
] as const;

type MasterDataCategory = (typeof ALLOWED_CATEGORIES)[number];

interface CacheEntry {
  expiresAt: number;
  payload: {
    category: string;
    items: { id: string; name: string; parentId?: string }[];
  };
}

const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes — shields DB from mobile startup load

@Injectable()
export class MasterDataService {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(private readonly prisma: PrismaService) {}

  async getMasterData(category: string, locale: string = 'en') {
    // Validate against allowlist — never pass raw category to DB
    if (!ALLOWED_CATEGORIES.includes(category as MasterDataCategory)) {
      return { category, items: [] };
    }

    const cacheKey = `${category}:${locale}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }

    const items = await this.prisma.masterDataItem.findMany({
      where: { category, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        nameHi: true,
        code: true,
        parentId: true,
      },
    });

    const payload = {
      category,
      items: items.map((item) => ({
        id: item.id,
        name: locale === 'hi' && item.nameHi ? item.nameHi : item.name,
        parentId: item.parentId ?? undefined,
      })),
    };

    this.cache.set(cacheKey, {
      expiresAt: Date.now() + DEFAULT_CACHE_TTL_MS,
      payload,
    });

    return payload;
  }

  /** Invalidates cached entries when an admin creates or edits master data */
  invalidateCache(category?: string) {
    if (!category) {
      this.cache.clear();
      return;
    }
    for (const key of this.cache.keys()) {
      if (key.startsWith(`${category}:`)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Seed initial master data — called during development setup.
   * In production, admin portal manages master data.
   */
  async seedInitialData() {
    const countries = [
      { name: 'India', nameHi: 'भारत', code: 'IN', category: 'countries', sortOrder: 1 },
    ];

    const states = [
      { name: 'Gujarat', nameHi: 'गुजरात', code: 'GJ', category: 'states', sortOrder: 1 },
      { name: 'Maharashtra', nameHi: 'महाराष्ट्र', code: 'MH', category: 'states', sortOrder: 2 },
      { name: 'Rajasthan', nameHi: 'राजस्थान', code: 'RJ', category: 'states', sortOrder: 3 },
      { name: 'Uttar Pradesh', nameHi: 'उत्तर प्रदेश', code: 'UP', category: 'states', sortOrder: 4 },
      { name: 'Delhi', nameHi: 'दिल्ली', code: 'DL', category: 'states', sortOrder: 5 },
      { name: 'Karnataka', nameHi: 'कर्नाटक', code: 'KA', category: 'states', sortOrder: 6 },
      { name: 'Tamil Nadu', nameHi: 'तमिल नाडु', code: 'TN', category: 'states', sortOrder: 7 },
      { name: 'Madhya Pradesh', nameHi: 'मध्य प्रदेश', code: 'MP', category: 'states', sortOrder: 8 },
    ];

    const qualifications = [
      { name: '10th / SSLC', category: 'qualifications', sortOrder: 1 },
      { name: '12th / HSC', category: 'qualifications', sortOrder: 2 },
      { name: 'Diploma', category: 'qualifications', sortOrder: 3 },
      { name: "Bachelor's Degree (B.A / B.Sc / B.Com)", category: 'qualifications', sortOrder: 4 },
      { name: "Bachelor's Degree (B.E / B.Tech)", category: 'qualifications', sortOrder: 5 },
      { name: 'LLB', category: 'qualifications', sortOrder: 6 },
      { name: 'MBBS / BDS', category: 'qualifications', sortOrder: 7 },
      { name: "Master's Degree (M.A / M.Sc / M.Com)", category: 'qualifications', sortOrder: 8 },
      { name: 'MBA', category: 'qualifications', sortOrder: 9 },
      { name: 'M.Tech / M.E', category: 'qualifications', sortOrder: 10 },
      { name: 'MD / MS (Medical)', category: 'qualifications', sortOrder: 11 },
      { name: 'PhD / Doctorate', category: 'qualifications', sortOrder: 12 },
      { name: 'CA / CMA / CS', category: 'qualifications', sortOrder: 13 },
      { name: 'Other', category: 'qualifications', sortOrder: 99 },
    ];

    const professions = [
      { name: 'Engineer / Technology', category: 'professions', sortOrder: 1 },
      { name: 'Doctor / Healthcare', category: 'professions', sortOrder: 2 },
      { name: 'Lawyer / Legal', category: 'professions', sortOrder: 3 },
      { name: 'Chartered Accountant / Finance', category: 'professions', sortOrder: 4 },
      { name: 'Teacher / Educator', category: 'professions', sortOrder: 5 },
      { name: 'Business Owner / Entrepreneur', category: 'professions', sortOrder: 6 },
      { name: 'Government / Public Sector', category: 'professions', sortOrder: 7 },
      { name: 'Research / Academia', category: 'professions', sortOrder: 8 },
      { name: 'Media / Journalism', category: 'professions', sortOrder: 9 },
      { name: 'Social Work / NGO', category: 'professions', sortOrder: 10 },
      { name: 'Artist / Designer / Creative', category: 'professions', sortOrder: 11 },
      { name: 'Agriculture / Farming', category: 'professions', sortOrder: 12 },
      { name: 'Student', category: 'professions', sortOrder: 13 },
      { name: 'Retired', category: 'professions', sortOrder: 14 },
      { name: 'Other', category: 'professions', sortOrder: 99 },
    ];

    const communities = [
      { name: 'Brahmin', nameHi: 'ब्राह्मण', category: 'communities', sortOrder: 1 },
    ];

    const allSeed = [...countries, ...states, ...qualifications, ...professions, ...communities];

    for (const item of allSeed) {
      await this.prisma.masterDataItem.upsert({
        where: { category_name: { category: item.category, name: item.name } },
        create: { ...item, nameHi: (item as { nameHi?: string }).nameHi ?? null },
        update: {},
      });
    }
    this.invalidateCache();
  }
}
