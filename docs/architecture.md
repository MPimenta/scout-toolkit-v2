# Architecture & Technical Decisions

## Overview

This document outlines the technical architecture, stack choices, and key design decisions for the Scout Activities Platform - a web application for Portuguese scout leaders to browse activities, build programs, and manage content.

## Core Stack

### Frontend
- **Next.js 15 (App Router)** - React framework with server-side rendering, API routes, and excellent TypeScript support
- **TypeScript** - Type safety and better developer experience
- **Tailwind CSS** - Utility-first CSS framework for rapid UI development
- **shadcn/ui** - Component library built on Radix UI primitives with Tailwind styling

### Backend & Database
- **PostgreSQL** - Relational database with excellent full-text search capabilities
- **Drizzle ORM** - Type-safe database toolkit with schema-first approach
- **Auth.js (NextAuth)** - Authentication library with Google OAuth provider

### State Management & Data Fetching
- **TanStack Query** - Server state management and caching (Epic 5 implementation)
- **TanStack Table** - Powerful data grid for table views
- **Zustand** - Lightweight client state management for program builder
- **Custom Hooks** - Data fetching hooks (useActivities, usePrograms, useProgram) - to be migrated to TanStack Query

### Content & Localization
- **Portuguese-only interface** - All UI text and content in Portuguese
- **Direct routing** - Simple URL structure without locale prefixes; the interface language (Portuguese, English, French) is a cookie read by `LocaleProvider` and `src/lib/locale/server.ts`
- **Hardcoded Portuguese content** - No translation system complexity

### File Storage & Media
- **Azure Blob Storage** - Private storage for uploaded activity images, served by the app
- **Next.js Image** - Optimized image serving with fallbacks

### Search & Filtering
- **PostgreSQL Full-Text Search** - Built-in text search on activity content
- **pg_trgm extension** - Trigram matching for fuzzy search
- **Server-side search** - Debounced API calls with caching

### Export Functionality
- **SheetJS (xlsx)** - Excel export generation (Portuguese sheets: Resumo, Cronograma, Detalhes das Atividades)
- **Playwright Chromium** - Server-side HTML to PDF, with Chrome/Edge fallback if the bundled browser is missing
- **Local/server runtime** - PDF generation runs in the Next.js Node process, not in an edge runtime (Playwright needs a full browser)

### eAEP (Orgo) events
A program can be handed to eAEP as an event. The API findings are in [orgo-api.md](./orgo-api.md); the code is in `src/lib/orgo/`.
- **One admin token, rights decided here.** The write token acts as one Orgo admin, so Orgo never limits what a leader may do through the app. `scope.ts` finds the signed-in leader's Orgo user id (the login's `sub`, kept by the auth adapter), reads their permissions through the token on every request, and resolves their own local group; `leader-context.ts` builds the units and the member list from it. Unknown or missing permissions mean no access.
- **Steps, not one call** (`steps.ts`). Create the event, publish, invite (Orgo only accepts invitations to a published event), attach the PDF. Each step is recorded as counts in `programs.orgo_steps` and can be repeated on its own through `/orgo/retry` without creating a second event or inviting anyone twice.
- **Description** (`description.ts`, `description-data.ts`) is HTML limited to the tags Orgo renders, with every stored value escaped. The program is a list, not a table.
- **Attachment** goes up in three Orgo calls (`attachFileToOrgoEvent`), to storage where anyone with the link can open the file, so it is offered for public programs only. The PDF comes from the same renderer as the download (`src/lib/export/pdf.ts`).
- **Links** are rebuilt from the event uuid (`orgoEventUrl`, `orgoAttendanceUrl`), never stored as text.
- **No participant data is kept.** Member names and card numbers go to the owner's browser for the dialog and are not stored or logged; the app keeps counts only.

### Development Tools
- **ESLint + Prettier** - Code linting and formatting
- **Vitest** - Unit and integration testing with PostgreSQL
- **Playwright** - End-to-end testing
- **Drizzle Kit** - Database migrations and seeding
- **OpenAPI/Swagger** - API documentation and interactive testing (Epic 5 implementation)
- **TypeScript** - Strict type checking (Epic 5 enhancement)

## Project Structure

### Directory Layout
```
scout-toolkit-v2/
├── docs/
│   ├── architecture.md
│   ├── planning.md
│   ├── deployment.md
│   └── api.md
├── src/
│   ├── app/
│   │   ├── activities/
│   │   ├── programs/
│   │   ├── admin/
│   │   ├── api/
│   │   ├── globals.css
│   │   └── layout.tsx
│   ├── components/
│   │   ├── ui/ (shadcn components)
│   │   ├── features/
│   │   │   ├── activities/
│   │   │   ├── programs/
│   │   │   └── admin/
│   │   └── layout/
│   ├── lib/
│   │   ├── db/
│   │   ├── auth/
│   │   └── utils/
│   ├── types/
│   └── hooks/
├── drizzle/
│   ├── schema/
│   ├── migrations/
│   └── seeds/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
└── public/
    ├── images/
    └── sdg-icons/
```

### Key Directories Explained

#### `src/app/`
- **Direct routes** without locale prefixes
- **Activities pages** for browsing and viewing activities
- **Programs pages** for program builder and management
- **Admin pages** for content management (admin only)
- **API routes** for backend functionality

#### `src/components/`
- **`ui/`** - shadcn/ui components and color palette
- **`features/`** - Feature-specific components organized by domain
- **`layout/`** - Layout components (header, footer, navigation)

#### `src/lib/`
- **`db/`** - Database configuration, schema, and utilities
- **`auth/`** - Authentication configuration and utilities
- **`utils/`** - Shared utility functions
- **`types/`** - Centralized type definitions (Epic 5 implementation)
- **`errors/`** - Centralized error handling utilities (Epic 5 implementation)

#### `drizzle/`
- **`schema/`** - Database schema definitions
- **`migrations/`** - Database migration files
- **`seeds/`** - Seed data for development and testing

#### `tests/`
- **`unit/`** - Unit tests for components and utilities
- **`integration/`** - Integration tests for API endpoints with PostgreSQL
- **`e2e/`** - End-to-end tests for user flows
- **`setup.ts`** - PostgreSQL test database setup and schema creation
- **`helpers/database.ts`** - Test database utilities and isolation

## Data Model

### Core Entities

#### Users & Authentication
```typescript
users {
  id: string (primary key)
  email: string (unique, @escoteiros.pt domain only)
  name: string
  image?: string
  created_at: timestamp
  updated_at: timestamp
}

user_roles {
  user_id: string (foreign key)
  role: 'user' | 'admin'
  created_at: timestamp
}
```

#### Activities
```typescript
activities {
  id: string (primary key)
  name: text // Portuguese activity name
  description: text // Portuguese activity description
  materials: text // Portuguese materials list
  approximate_duration_minutes: number
  group_size: 'small' | 'medium' | 'large'
  effort_level: 'low' | 'medium' | 'high'
  location: 'inside' | 'outside'
  age_group: 'cub_scouts' | 'scouts' | 'adventurers' | 'rovers' | 'leaders'
  format_id?: string (foreign key to activity_formats)
  focus_id?: string (foreign key to activity_focuses) // main focus
  secondary_focus_id?: string (foreign key to activity_focuses)
  approximate_duration_minutes: number // what programs use
  duration_min_minutes?: number // optional range, shown in lists and the detail
  duration_max_minutes?: number
  external_id?: string // id in the reference sheet (ATV-0001); the loader's upsert key
  external_hash?: string // hash of the loaded content, to tell unchanged rows
  image_url?: string
  created_at: timestamp
  updated_at: timestamp
  created_by?: string (foreign key to users)
  is_approved: boolean (default: true)
}
```

#### Taxonomies
```typescript
activity_formats / activity_focuses {
  id: string (primary key)
  code: string (unique) // for example 'jogo', 'cooperacao'
  name: text
  description?: text
  position: number
  is_managed: boolean // true for the values of the reference sheet: read-only for admins
}

educational_areas {
  id: string (primary key)
  name: text // Portuguese educational area name
  description?: text // Portuguese educational area description
  icon: string
  code: string (unique)
  created_at: timestamp
}

educational_paths {
  id: string (primary key)
  area_id: string (foreign key)
  code: string (unique)
  name: text
  position: number
}

general_objectives {
  id: string (primary key)
  area_id: string (foreign key)
  path_id?: string (foreign key to educational_paths)
  code: string (unique) // e.g. '4F.1'
  title: text
  position: number
  is_managed: boolean // true for the Matriz objectives loaded by db:load-reference
}

// The specific objectives of the Matriz Progresso Pessoal (e.g. '4F.1.1'); 174 in the dataset
educational_goals {
  id: string (primary key)
  area_id: string (foreign key)
  general_objective_id?: string (foreign key; required by the API for new goals)
  title: text // Portuguese objective text, as in the sheet
  description?: text
  code: string (unique)
  icon: string
  position: number
  is_managed: boolean
  created_at: timestamp
}

// An objective can belong to several divisions (a "3-4" objective has two rows).
// Dirigentes (leaders) have no objectives.
educational_goal_age_groups {
  goal_id: string (foreign key)
  age_group: string // 'cub_scouts' | 'scouts' | 'adventurers' | 'rovers'
  primary key: (goal_id, age_group)
}

// Desafios of the Matriz, each linked to the objectives it serves
challenge_types {
  id: string (primary key)
  code: string (unique)
  name: text
}

challenges {
  id: string (primary key)
  type_id: string (foreign key)
  code: string (unique)
  title: text // full text, without the integration marker
  short_title?: text // from the sheet, shown first
  age_group: string
  integration_age_groups: string[] // divisions for which the desafio is mandatory for the first etapa
}

challenge_goals {
  challenge_id: string (foreign key)
  goal_id: string (foreign key)
  primary key: (challenge_id, goal_id)
}

sdgs {
  id: string (primary key)
  number: number (1-17, unique)
  name: text // Portuguese SDG name
  description: text // Portuguese SDG description
  icon_url: string
  icon: string // Additional icon field for consistency
  created_at: timestamp
}

// Additional taxonomy tables with icon support
group_sizes {
  id: string (primary key)
  name: string // e.g., "Pequeno (4-8)", "Médio (8-12)", "Grande (12+)"
  icon: string // e.g., "👥", "👨‍👩‍👧‍👦", "👥"
  created_at: timestamp
}

effort_levels {
  id: string (primary key)
  name: string // e.g., "Baixo", "Médio", "Alto"
  icon: string // e.g., "🟢", "🟡", "🔴"
  created_at: timestamp
}

locations {
  id: string (primary key)
  name: string // e.g., "Interior", "Exterior", "Misto"
  icon: string // e.g., "🏠", "🌳", "🏕️"
  created_at: timestamp
}

age_groups {
  id: string (primary key)
  name: string // e.g., "Lobitos", "Exploradores", "Pioneiros", "Caminheiros"
  icon: string // e.g., "🦁", "🌍", "🏔️", "🎯"
  created_at: timestamp
}
```

#### Many-to-Many Relationships
```typescript
// One row per objective and division: the same objective on a two-division activity has two rows
activity_educational_goals {
  activity_id: string (foreign key)
  goal_id: string (foreign key)
  age_group: string
  observable_behaviour?: text // what a leader can observe for this objective in this division
  primary key: (activity_id, goal_id, age_group)
}

activity_challenges {
  activity_id: string (foreign key)
  challenge_id: string (foreign key)
  primary key: (activity_id, challenge_id)
}

activity_sdgs {
  activity_id: string (foreign key)
  sdg_id: string (foreign key)
  primary key: (activity_id, sdg_id)
}
```

#### Programs
```typescript
programs {
  id: string (primary key)
  name: string
  date?: date
  start_time: time
  user_id: string (foreign key)
  is_public: boolean (default: false)
  created_at: timestamp
  updated_at: timestamp
}

program_entries {
  id: string (primary key)
  program_id: string (foreign key)
  position: number
  start_time: time
  end_time: time
  entry_type: 'activity' | 'custom'
  activity_id?: string (foreign key)
  custom_title?: string
  custom_duration_minutes?: number
  created_at: timestamp
}
```

#### User Feedback
```typescript
reviews {
  id: string (primary key)
  activity_id: string (foreign key)
  user_id: string (foreign key)
  rating: number (1-5)
  comment?: string
  created_at: timestamp
  updated_at: timestamp
  primary key: (activity_id, user_id)
}

edit_suggestions {
  id: string (primary key)
  activity_id: string (foreign key)
  user_id: string (foreign key)
  field: string
  suggested_value: jsonb
  status: 'pending' | 'approved' | 'rejected'
  created_at: timestamp
  reviewed_at?: timestamp
  reviewed_by?: string (foreign key to users)
}
```

### Database Indexes

#### Performance Indexes
```sql
-- Full-text search on activities
CREATE INDEX idx_activities_fts ON activities USING gin(to_tsvector('portuguese', name || ' ' || description || ' ' || materials));

-- Trigram indexes for fuzzy search
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_activities_name_trgm ON activities USING gin(name gin_trgm_ops);
CREATE INDEX idx_activities_description_trgm ON activities USING gin(description gin_trgm_ops);

-- Filter indexes
CREATE INDEX idx_activities_group_size ON activities(group_size);
CREATE INDEX idx_activities_effort_level ON activities(effort_level);
CREATE INDEX idx_activities_location ON activities(location);
CREATE INDEX idx_activities_age_group ON activities(age_group);
CREATE INDEX idx_activities_duration ON activities(approximate_duration_minutes);

-- Program indexes
CREATE INDEX idx_programs_user ON programs(user_id);
CREATE INDEX idx_programs_public ON programs(is_public) WHERE is_public = true;
CREATE INDEX idx_program_entries_program ON program_entries(program_id);
CREATE INDEX idx_program_entries_position ON program_entries(program_id, position);

-- Review indexes
CREATE INDEX idx_reviews_activity ON reviews(activity_id);
CREATE INDEX idx_reviews_user ON reviews(user_id);
```

## Authentication & Authorization

### Auth.js Configuration
- **Provider:** Google OAuth
- **Domain Restriction:** Server-side validation for `@escoteiros.pt` emails
- **Session Strategy:** JWT with database persistence
- **Role-based Access:** User and Admin roles stored in database

### Authorization Flow
1. User signs in with Google
2. Server validates email domain
3. User record created/updated with role assignment
4. Session established with role information
5. Middleware gates protected routes

### Protected Routes
- `/admin/*` - Admin role required
- `/programs/*` - Authenticated users only
- `/api/admin/*` - Admin role required
- `/api/programs/*` - Authenticated users only

## Content Strategy

### Implementation
- **Language:** Portuguese-only interface
- **Routing:** Direct routes without locale prefixes (`/activities`, `/programs`)
- **Content Storage:** Simple text fields in Portuguese
- **No Translation System:** Simplified content management

### Content Storage
- **UI Strings:** Hardcoded Portuguese text in components
- **Content Fields:** Simple text columns in Portuguese
- **Example:**
```typescript
const activityName = "Nome da Atividade";
const activityDescription = "Descrição da atividade em português";
```

### URL Structure
- `/` - Homepage
- `/activities` - Activities list
- `/activities/[id]` - Activity details
- `/programs` - Programs list
- `/programs/[id]` - Program details
- `/admin/*` - Admin area

## Search & Filtering Strategy

### Search Implementation
- **Full-Text Search:** PostgreSQL FTS on name, description, materials
- **Fuzzy Search:** Trigram matching for typos and partial matches
- **Caching:** TanStack Query with 5-minute cache for search results
- **Debouncing:** 300ms delay on search input

### Filter Types
- **Text Search:** Name, description, materials, instructions
- **Duration:** Number input with operator (>, <, =)
- **Multi-select:** Effort level, group size, format, focus, SDGs, educational goals
- **Single-select:** Location
- **Clear Filters:** Reset all applied filters

### Search Query Structure
```sql
SELECT a.*, 
       ts_rank(to_tsvector('portuguese', name || ' ' || description), plainto_tsquery('portuguese', $1)) as rank
FROM activities a
WHERE to_tsvector('portuguese', name || ' ' || description) @@ plainto_tsquery('portuguese', $1)
  AND group_size = ANY($2)
  AND effort_level = ANY($3)
  AND approximate_duration_minutes $4 $5
ORDER BY rank DESC, name;
```

## Challenge Coverage

How much of a challenge an activity covers is **derived, never stored**. `src/lib/challenges/coverage.ts` compares the objectives a challenge requires (`challenge_goals`) with the objectives the activity has for the challenge's division (Dirigentes use the Clã objectives) and returns a band: **complete** (nothing missing), **partial** (at least half covered, so the activity contributes) or **low** (fewer than half, which does not count). `src/lib/challenges/load-coverage.ts` loads it for the activity page, which labels a partial match ("Parcial: 2 de 3 objetivos") and lists the missing objectives.

The automatic review checks (`src/lib/review/rules.ts`) use the same bands: add a complete challenge (high confidence); where a division has no complete challenge, add the best partial ones (medium confidence, "contribui"); never flag a linked partial; remove a linked low. This matches the relaxed rule of the reference sheet (column T of `atividades_v2`). `POST /api/admin/review/refresh` (`src/lib/review/refresh.ts`) adds these challenge findings to proposals that already exist: append-only, idempotent, no model call. Spec: `openspec/specs/challenge-coverage`.

## Admin Statistics and Activity Management

`/admin/estatisticas` opens on **Cobertura**; **Ranking** and the existing **Utilização** (flag `usage-tracking`, still at `/admin/utilizacao`) are its other views. Coverage and ranking read the catalogue and `program_entries` only, so they do not depend on usage tracking. `src/lib/admin/coverage.ts` builds the objective-division pairs from `educational_goal_age_groups` (Dirigentes excluded), counts distinct approved activities per pair from `activity_educational_goals`, repeats the count for activities that appear in a program, and rolls the rows up by area; desafios are counted from `activity_challenges`. `src/lib/admin/ranking.ts` counts distinct programs and distinct leaders per approved activity, with a period on the program's creation date. Nothing is stored: both are computed on request.

The activity list (`GET /api/admin/activities`) takes search, status and format, focus, division, source and "missing" filters, and reports what each row lacks (`src/lib/admin/activity-admin.ts`). Bulk approve, unapprove and delete (up to 200 ids), duplicate and the dependency counts live in the same module; a bulk delete is refused whole when a program uses one of the activities. `src/lib/admin/taxonomy-values.ts` lists formats and focuses with their use and moves activities to another value before an own value is deleted. `docs/release-notes.md` is read by `/admin/notas-de-versao` (parser in `src/lib/admin/release-notes.ts`, file declared in `outputFileTracingIncludes` so the standalone bundle carries it). Specs: `openspec/specs/admin-*` (change archived as `openspec/changes/archive/2026-12-18-admin-revamp`).

## Activity Review

An AI reviewer proposes corrections to the objectives, challenges and risk assessment of existing activities; it never edits the catalogue. An admin starts a batch from `/admin/revisoes` (flag `activity-review`; `src/lib/review/run.ts`): the next 50 unreviewed approved activities, three at a time. For each one, code checks (`rules.ts`, source "rule") run first, then one structured model call (`reviewer.ts`, rubric and safeguarding text in `knowledge/`, activity text quoted as data and built from an allow-list with no user data). Results are stored as runs, proposals and findings (`activity_review_*` tables). An admin accepts or rejects each finding; accepting applies the change in the same transaction through the normal validation (`apply.ts`) and is refused when the activity changed after the review. Earlier decisions and their reasons are fed back into the next batch (`lessons.ts`). A review made outside the app can be imported (`import.ts`), and challenge findings can be refreshed on existing proposals (`refresh.ts`). Access: admins, narrowed by `REVIEWER_EMAILS`. Specs: `openspec/specs/activity-review-agent`, `activity-review-proposals`.

## File Storage Strategy

### Image Upload Flow
1. **Client:** file input posts to `POST /api/uploads/activity-image`
2. **Server:** checks session, type (by content) and size, stores in Azure Blob with a random name
3. **Database:** Stores the relative address `/media/activity-images/<name>`
4. **Serving:** Next.js Image component with optimization

### Image Requirements
- **Formats:** JPEG, PNG, WebP
- **Max Size:** 5MB per image
- **Dimensions:** Max 2048x2048px
- **Fallback:** Default placeholder image

### Storage Structure
```
s3://bucket/
├── activities/
│   ├── activity-1/
│   │   ├── original.jpg
│   │   └── thumbnail.jpg
│   └── activity-2/
└── sdg-icons/
    ├── sdg-1.png
    └── sdg-2.png
```

## Program Builder Table Layout

### Schedule Table Structure
The program builder uses a table-based layout for displaying program entries with drag and drop functionality:

#### Table Columns
- **Start Time**: Auto-calculated based on program start time + previous entries duration
- **End Time**: Auto-calculated based on start time + current entry duration  
- **Name**: Activity name or custom block title
- **Type**: Activity or Custom block indicator
- **Group Size**: Icon + size range (e.g., "👥 8-12")
- **Effort Level**: Icon + effort level (e.g., "🟡 Médio")
- **Location**: Icon + location (e.g., "🌳 Exterior")
- **Age Group**: Icon + age group (e.g., "🌍 Exploradores")
- **Duration**: Duration display (e.g., "1h 30m")
- **Goals**: Icon + educational goals (e.g., "🎯 Natureza")
- **SDGs**: Icon + SDG numbers (e.g., "🌱 15")
- **Actions**: Drag handle, edit, delete buttons

#### Drag and Drop Implementation
- **Library**: @dnd-kit for React drag and drop
- **Behavior**: Vertical-only reordering of table rows
- **Visual Feedback**: Drag handle, hover states, drop indicators
- **Time Recalculation**: Automatic start/end time updates after reordering
- **Mobile Support**: Touch-friendly drag handles and fallback buttons

#### Mobile Responsiveness
- **Horizontal Scroll**: Table scrolls horizontally on mobile devices
- **Touch Optimization**: Larger touch targets for drag handles and buttons
- **Stacked Layout**: Alternative stacked view for very small screens
- **Responsive Columns**: Hide less important columns on mobile

#### Icon System
- **Database Storage**: Icons stored as strings in taxonomy tables
- **Fallback Handling**: Default icons for missing values
- **Consistency**: Unified icon system across all taxonomy values
- **Customization**: Icons can be updated via admin interface

## Export Strategy

### Excel Export
- **Library:** SheetJS (xlsx)
- **Format:** .xlsx with multiple sheets
- **Content:** Program schedule, activity details, summary
- **Styling:** Basic formatting with headers and borders

### PDF Export
- **Library:** Playwright
- **Generation:** Server-side HTML rendering to PDF
- **Content:** Program schedule with summary page
- **Styling:** Print-optimized CSS

### Export Structure
```
Program: [Program Name]
Date: [Date]
Start Time: [Time]

Schedule:
| Time | Activity | Duration | Location | Effort | Type |
|------|----------|----------|----------|--------|------|
| 09:00 | Activity 1 | 30 min | Outside | Medium | Game |

Summary:
Educational Goals: [Goals]
SDGs: [SDG Icons]
```

## Performance Targets

### Core Web Vitals
- **LCP (Largest Contentful Paint):** < 2.5s
- **FID (First Input Delay):** < 100ms
- **CLS (Cumulative Layout Shift):** < 0.1

### Lighthouse Scores
- **Performance:** ≥ 90
- **Accessibility:** ≥ 95
- **Best Practices:** ≥ 90
- **SEO:** ≥ 95

### Database Performance
- **Search Queries:** < 200ms
- **Filter Queries:** < 100ms
- **Program Loading:** < 500ms

## Security Considerations

### Authentication Security
- **Domain Restriction:** Server-side email validation
- **Session Security:** Secure, HTTP-only cookies
- **CSRF Protection:** Built-in Next.js protection

### Data Security
- **Input Validation:** Zod schemas for all inputs
- **SQL Injection:** Drizzle ORM prevents injection
- **XSS Protection:** React built-in protection
- **File Upload:** Type and size validation

### Authorization Security
- **Role-based Access:** Database-stored roles
- **Route Protection:** Middleware validation
- **API Security:** Server-side role checks

## Scalability Considerations

### Database Scaling
- **Read Replicas:** For search-heavy workloads
- **Connection Pooling:** PgBouncer for connection management
- **Query Optimization:** Proper indexing strategy

### Application Scaling
- **Static assets:** served by the App Service (no CDN)
- **Caching:** TanStack Query for API responses
- **Image Optimization:** Next.js automatic optimization

### Future Considerations
- **Microservices:** Separate services for search, exports
- **Real-time Features:** WebSocket integration for live updates
- **Mobile App:** React Native or PWA approach

## Epic 5: Code Quality & Architecture Refactoring

### Overview
Epic 5 focuses on improving code quality, type safety, performance, and architectural compliance. This epic addresses technical debt and ensures the codebase follows best practices.

### Key Improvements

#### Type Safety & Consistency
- **Centralized Types:** All type definitions consolidated in `src/types/`
- **API Response Types:** Unified types that match actual API responses
- **Error Types:** Consistent error handling with proper TypeScript types
- **Type Guards:** Runtime type validation for data integrity

#### Error Handling Standardization
- **Centralized Error Utilities:** Consistent error handling across the application
- **Portuguese Error Messages:** All error messages in Portuguese
- **Error Boundaries:** React error boundaries for graceful error handling
- **Logging System:** Proper logging replacing console.log statements

#### Performance Optimization
- **Database Query Optimization:** Eliminate N+1 queries and add missing indexes
- **TanStack Query Migration:** Server state management with caching
- **React Optimizations:** React.memo and useMemo where appropriate
- **Caching Strategies:** Proper cache invalidation and refetching

#### State Management Refactoring
- **TanStack Query Integration:** Migrate all data fetching hooks
- **Optimistic Updates:** Immediate UI updates for better UX
- **Cache Management:** Proper cache invalidation strategies
- **Loading States:** Consistent loading and error states

#### Code Quality & Standards
- **TODO Resolution:** Implement or remove all TODO items
- **JSDoc Documentation:** Comprehensive function documentation
- **Code Patterns:** Consistent utilities and patterns
- **Component Validation:** Proper prop validation

#### Testing Improvements
- **Test Isolation:** Fix failing integration tests
- **React Testing:** Proper act() wrapping for React tests
- **Coverage Gaps:** Add missing test coverage
- **E2E Tests:** Critical user flow testing

#### Architecture Compliance
- **OpenAPI Documentation:** Complete API documentation
- **Health Checks:** Monitoring and health check endpoints
- **Logging & Observability:** Proper logging and monitoring
- **Performance Monitoring:** Application performance tracking

### Implementation Priority
1. **High Priority:** Type safety, error handling, performance optimization
2. **Medium Priority:** State management, code quality, testing improvements
3. **Low Priority:** Architecture compliance, monitoring

## Monitoring & Observability

### Application Monitoring
- **Error Tracking:** application logs (`src/lib/errors`)
- **Performance Monitoring:** Core Web Vitals tracking
- **User Analytics:** Privacy-compliant analytics

### Database Monitoring
- **Query Performance:** Slow query logging
- **Connection Monitoring:** Connection pool metrics
- **Storage Monitoring:** Database size and growth

### Deployment Monitoring
- **Build Status:** GitHub Actions integration
- **Deployment Health:** `GET /api/health`, checked after each deploy
- **Environment Health:** Health check endpoints
