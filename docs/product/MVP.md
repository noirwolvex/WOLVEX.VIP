# NOIR-WOLVEX MVP v0.1

## Objective

Create the smallest production-ready foundation that proves the core NOIR-WOLVEX loop: identity -> social connection -> content -> conversation.

## Included

### Identity
- Sign up / sign in
- Session management
- Username and profile setup
- Avatar and bio
- Skills

### Social
- Home feed
- Create text/image posts
- Like and comment
- Follow / unfollow
- Basic profile timeline

### Messaging
- One-to-one conversations
- Realtime message delivery
- Read state

### Platform
- Rust core API
- Supabase Auth + PostgreSQL + Storage + Realtime
- React web client
- React Native mobile client
- Shared API/data contracts
- Basic error handling and observability hooks

## Explicitly Deferred

Freelance marketplace, jobs, creator subscriptions, long-form video platform, live streaming, courses, certificates, developer repositories, and advanced AI agents are not part of v0.1.

## Definition of Done

- Web and mobile can authenticate against the same backend
- A user can create and edit a profile
- A user can publish a post and interact with feed content
- Users can follow each other
- Users can exchange realtime direct messages
- Database permissions prevent unauthorized access to another user's private data
- Core flows have automated tests
