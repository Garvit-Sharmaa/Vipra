# VIPRA Connect — Monorepo

## Overview

VIPRA Connect is a secure mobile application for the VIPRA Global Alliance Foundation — a member registry platform for the Brahmin community.

**Phase 1 Scope:** Member registration, OTP authentication, profile management, admin verification portal.

## Project Structure

```
vipra-connect/
├── mobile/                    # Kotlin Multiplatform (KMP) + Compose Multiplatform
│   ├── androidApp/            # Android entry point, manifest, Play Store config
│   ├── iosApp/                # Xcode project, iOS entry point, entitlements
│   └── shared/                # Shared KMP module
│       └── src/
│           ├── commonMain/    # Shared UI (Compose), domain, repositories, API client
│           ├── androidMain/   # Android-specific adapters (Keystore)
│           ├── iosMain/       # iOS-specific adapters (Keychain)
│           └── commonTest/    # Shared unit tests
├── api/                       # NestJS + TypeScript REST API
│   ├── src/                   # Application source
│   └── prisma/                # Schema + migrations (PostgreSQL)
├── admin-web/                 # Next.js admin/verifier portal
│   └── src/
├── docs/
│   └── openapi/               # OpenAPI 3.1 specs
└── .github/
    └── workflows/             # CI/CD pipelines

```

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Mobile UI | Kotlin Multiplatform + Compose Multiplatform + Material 3 |
| Mobile Architecture | Layered, feature-oriented, UDF (ViewModel + StateFlow) |
| HTTP Client | Ktor Client + kotlinx.serialization |
| Dependency Injection | Koin Multiplatform |
| Backend | NestJS + TypeScript |
| Database | PostgreSQL + Prisma ORM |
| Admin Portal | Next.js |
| Authentication | Phone OTP (server-issued) + JWT |
| Token Storage | Android Keystore / iOS Keychain |
| Hosting | AWS Mumbai (proposed) |

## Development Milestones

| Milestone | Description |
|-----------|-------------|
| M0 | Decisions & Project Scaffold |
| M1 | KMP Skeleton + CI/CD |
| M2 | OTP Authentication |
| M3 | Profile Registration |
| M4 | Self-Service (My Profile) |
| M5 | Admin Portal Integration |
| M6 | Hardening, Security, Release |

## Getting Started

### Prerequisites
- JDK 17+
- Android Studio (Hedgehog or later)
- Node.js 20+
- PostgreSQL 15+
- macOS + Xcode (required for iOS build/sign)

### Setup

```bash
# Clone repository
git clone <repo-url>
cd vipra-connect

# Backend API
cd api
npm install
cp .env.example .env  # configure database URL, OTP vendor, JWT secret
npx prisma migrate dev
npm run dev

# Admin Web
cd ../admin-web
npm install
npm run dev

# Mobile — open mobile/ in Android Studio with KMP plugin
```

## Architecture Principles

1. **Thin client** — business logic, validation authority, and Member ID generation stay on the server
2. **No secrets in app** — OTP credentials, DB credentials never in mobile binary
3. **No public member directory** — members see only their own profile
4. **Server-side drafts** — no full profile cached on device
5. **One Member ID** — server-generated, immutable, in single database transaction

## Critical Scope Guardrails (Phase 1)

❌ No job portal, matrimonial, marketplace, social feed  
❌ No member-to-member discovery or contact exposure  
❌ No six-pillar modules  
❌ No admin features in the mobile app  
❌ No full profile cache on device  
