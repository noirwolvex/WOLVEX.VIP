# NOIR-WOLVEX 🐺

**Social + Professional + Freelance + Education + AI + Creator Platform**

NOIR-WOLVEX is a unified platform designed to bring social networking, professional identity, freelancing, creator tools, education, developer collaboration, and AI into one ecosystem.

## Technology Stack

- Web: HTML + CSS + JavaScript + React
- Mobile: React Native (Android + iPhone)
- Core services: Rust
- AI + Data: Python
- Database + Storage + Auth + Realtime: Supabase / PostgreSQL

## Architecture

```text
Web (React) ───────┐
                   ├── API / Core ── Rust ── Supabase
Mobile (RN) ───────┘                 │
                                     └── Python AI / Data
```

## Initial MVP

1. Authentication
2. User profiles
3. Social feed
4. Follow / relationships
5. Posts, likes, comments
6. Realtime messaging
7. Core API
8. AI foundation

## Repository Structure

```text
apps/
  web/              # React web application
  mobile/           # React Native application
services/
  core/             # Rust core/API services
  ai/               # Python AI and data services
packages/
  ui/               # Shared UI components and design system
  types/            # Shared types/contracts
  config/           # Shared project configuration
database/
  migrations/       # Supabase/PostgreSQL migrations
  seeds/            # Development seed data
docs/
  architecture/     # System architecture
  api/              # API contracts
  product/          # Product specifications
```

## Project Principles

- Security by design
- Performance where it matters
- Clear service boundaries
- Mobile and web parity
- API-first architecture
- Privacy-conscious data handling
- Incremental delivery with a scalable foundation

## Status

**Phase 0 — Foundation**
