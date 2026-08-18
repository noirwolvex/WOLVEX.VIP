# NOIR-WOLVEX Architecture

## Goals

NOIR-WOLVEX is designed as a modular platform so social, professional, freelance, creator, education, developer, and AI capabilities can evolve independently without creating a monolithic backend.

## Runtime Layers

### Clients
- React web application
- React Native mobile application for Android and iPhone

### Core Platform
Rust owns the performance-sensitive core services and business rules exposed to clients through stable APIs.

### AI and Data
Python services handle AI/ML workloads, recommendations, automation, analytics, and data-processing jobs. AI workloads remain separated from latency-sensitive core services.

### Data Platform
Supabase provides PostgreSQL, authentication, storage, and realtime capabilities. Database access patterns and authorization policies must be designed around least privilege.

## Service Boundaries

```text
Clients
  |
  v
Rust Core API
  |------> Supabase Auth / PostgreSQL / Storage / Realtime
  |
  +------> Python AI / Data Services
```

## MVP Boundary

The first release should establish authentication, profiles, social feed, relationships, posts, reactions, comments, messaging, and the shared contracts required by web and mobile clients.

Marketplace, advanced creator monetization, courses, developer collaboration, streaming, and advanced AI agents should be added after the foundation is stable.
