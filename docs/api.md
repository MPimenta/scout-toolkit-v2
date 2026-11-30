# API Documentation

## Overview

This document outlines the API endpoints, data structures, and integration details for the Scout Activities Platform. The API follows RESTful principles and uses JSON for data exchange. The platform is designed for Portuguese scout leaders with all content in Portuguese.

## OpenAPI Documentation

The API is fully documented using OpenAPI 3.0 specification and can be explored interactively:

- **Development:** `http://localhost:3000/api/docs`
- **Production:** `https://your-domain.com/api/docs`

**Note:** All API endpoints are thoroughly tested using PostgreSQL-based integration tests to ensure reliability and consistency with production database behavior. Epic 5 will enhance API documentation with OpenAPI/Swagger integration and improve error handling consistency.

### Features
- Interactive API explorer with Swagger UI
- Request/response examples for all endpoints
- Authentication flow documentation
- Schema definitions for all data models
- Export OpenAPI spec as JSON/YAML

### Client Generation
```bash
# Generate TypeScript client
npx openapi-generator-cli generate -i http://localhost:3000/api/docs/json -g typescript-fetch -o ./generated/client

# Generate Python client
npx openapi-generator-cli generate -i http://localhost:3000/api/docs/json -g python -o ./generated/python-client
```

## Base URL

- **Development:** `http://localhost:3000/api`
- **Production:** `https://your-domain.com/api`

## Authentication

### Authentication Flow

1. **Google OAuth Sign-in**
   ```
   POST /api/auth/signin/google
   ```

2. **Domain Validation**
   - Server validates email domain is `@escoteiros.pt`
   - Returns 403 if domain not allowed

3. **Session Management**
   - JWT tokens stored in HTTP-only cookies
   - Automatic token refresh
   - Session expires after 7 days

### Protected Endpoints

All protected endpoints require authentication and return:
- `401 Unauthorized` - No valid session
- `403 Forbidden` - Insufficient permissions

## API Endpoints

### Authentication

#### Sign In
```http
POST /api/auth/signin/google
```

**Response:**
```json
{
  "success": true,
  "user": {
    "id": "user_123",
    "email": "user@escoteiros.pt",
    "name": "João Silva",
    "image": "https://...",
    "role": "user"
  }
}
```

#### Sign Out
```http
POST /api/auth/signout
```

**Response:**
```json
{
  "success": true
}
```

#### Get Session
```http
GET /api/auth/session
```

**Response:**
```json
{
  "user": {
    "id": "user_123",
    "email": "user@escoteiros.pt",
    "name": "João Silva",
    "image": "https://...",
    "role": "user"
  }
}
```

### Activities

#### List Activities
```http
GET /api/activities?search=game&group_size=medium&effort_level=low&duration_min=30&duration_max=60&page=1&limit=20
```

**Query Parameters:**
- `search` (string) - Text search in name, description, materials and instructions (ignoring case)
- `group_size` (string[]) - Filter by group size: small, medium, large
- `effort_level` (string[]) - Filter by effort: low, medium, high
- `location` (string) - Filter by location: inside, outside
- `age_group` (string[]) - Filter by age group
- `format` (string[]) - Format IDs (what kind of activity). Several values match any of them.
- `focus` (string[]) - Focus IDs. An activity matches when the focus is its main or its secondary focus.
- `ids` (string[]) - Exactly these approved activities (at most 100), ignoring `page` and `limit`. The program page reads its activities this way.
- `sdgs` (string[]) - Filter by SDG IDs
- `educational_goals` (string[]) - Specific objective IDs
- `educational_areas` (string[]) - Educational area IDs (any objective in the area)
- `general_objectives` (string[]) - General objective IDs (any objective under them). The three objective filters combine with OR.
- `duration_min` (number) - Minimum duration in minutes (inclusive)
- `duration_max` (number) - Maximum duration in minutes (inclusive). Either bound may be omitted; `duration_operator` is accepted and ignored.
- `page` (number) - Page number (default: 1)
- `limit` (number) - Items per page (default: 20)
- `view` (string) - View type: tiles, table (default: tiles)
- `sort` (string) - Sort field: name, duration, created_at
- `order` (string) - Sort order: asc, desc (default: asc)

**Response:**
```json
{
  "activities": [
    {
      "id": "activity_123",
      "name": {
        "pt": "Jogo da Teia",
        "en": "Web Game"
      },
      "description": {
        "pt": "Um jogo cooperativo...",
        "en": "A cooperative game..."
      },
      "materials": {
        "pt": "Corda, espaço aberto",
        "en": "Rope, open space"
      },
      "approximate_duration_minutes": 30,
      "group_size": "medium",
      "effort_level": "low",
      "location": "outside",
      "age_group": "scouts",
      "format": { "id": "fmt_1", "code": "jogo", "name": "Jogo" },
      "focus": { "id": "foc_1", "code": "cooperacao", "name": "Cooperação" },
      "image_url": "https://...",
      "educational_goals": [
        {
          "id": "goal_1",
          "title": {
            "pt": "Trabalho em Equipa",
            "en": "Teamwork"
          },
          "area": {
            "id": "area_1",
            "name": {
              "pt": "Competências Sociais",
              "en": "Social Skills"
            }
          }
        }
      ],
      "sdgs": [
        {
          "id": "sdg_1",
          "number": 17,
          "name": {
            "pt": "Parcerias para os Objetivos",
            "en": "Partnerships for the Goals"
          },
          "icon_url": "https://..."
        }
      ],
      "average_rating": 4.5,
      "rating_count": 12,
      "user_rating": 5,
      "created_at": "2024-01-15T10:00:00Z",
      "updated_at": "2024-01-15T10:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "total_pages": 8
  },
  "filters": {
    "applied": {
      "search": "game",
      "group_size": ["medium"],
      "effort_level": ["low"]
    },
    "available": {
      "group_sizes": ["small", "medium", "large"],
      "effort_levels": ["low", "medium", "high"],
      "locations": ["inside", "outside"],
      "age_groups": ["cub_scouts", "scouts", "adventurers", "rovers", "leaders"],
      "sdgs": [...],
      "educational_goals": [...]
    }
  }
}
```

**Each activity** also carries `format`, `focus` and `secondary_focus` (`{ id, code, name }` or `null`) and, when the sheet gave a range, `duration_min_minutes` / `duration_max_minutes` next to `approximate_duration_minutes`. `filters.available` lists the `formats` and `focuses` ids of the current page.

#### Get Activity
```http
GET /api/activities/{id}
```

**Response:**
```json
{
  "activity": {
    "id": "activity_123",
    "name": {
      "pt": "Jogo da Teia",
      "en": "Web Game"
    },
    "description": {
      "pt": "Um jogo cooperativo...",
      "en": "A cooperative game..."
    },
    "materials": {
      "pt": "Corda, espaço aberto",
      "en": "Rope, open space"
    },
    "approximate_duration_minutes": 30,
    "group_size": "medium",
    "effort_level": "low",
    "location": "outside",
    "age_group": "scouts",
    "format": { "id": "fmt_1", "code": "jogo", "name": "Jogo" },
    "focus": { "id": "foc_1", "code": "cooperacao", "name": "Cooperação" },
    "image_url": "https://...",
    "educational_goals": [...],
    "sdgs": [...],
    "average_rating": 4.5,
    "rating_count": 12,
    "user_rating": 5,
    "reviews": [
      {
        "id": "review_1",
        "rating": 5,
        "comment": "Excelente atividade!",
        "user": {
          "id": "user_123",
          "name": "João Silva"
        },
        "created_at": "2024-01-15T10:00:00Z"
      }
    ],
    "created_at": "2024-01-15T10:00:00Z",
    "updated_at": "2024-01-15T10:00:00Z"
  }
}
```

#### Rate Activity
```http
POST /api/activities/{id}/rate
```

**Request Body:**
```json
{
  "rating": 5,
  "comment": "Excelente atividade para desenvolver trabalho em equipa!"
}
```

**Response:**
```json
{
  "success": true,
  "review": {
    "id": "review_1",
    "rating": 5,
    "comment": "Excelente atividade para desenvolver trabalho em equipa!",
    "created_at": "2024-01-15T10:00:00Z"
  }
}
```

### Programs

#### List User Programs
```http
GET /api/programs?page=1&limit=20
```

**Response:**
```json
{
  "programs": [
    {
      "id": "program_123",
      "name": "Acampamento de Verão",
      "date": "2024-07-15",
      "start_time": "09:00",
      "is_public": false,
      "entry_count": 8,
      "total_duration_minutes": 480,
      "created_at": "2024-01-15T10:00:00Z",
      "updated_at": "2024-01-15T10:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 5,
    "total_pages": 1
  }
}
```

#### Get Program
```http
GET /api/programs/{id}
```

**Response:**
```json
{
  "program": {
    "id": "program_123",
    "name": "Acampamento de Verão",
    "date": "2024-07-15",
    "start_time": "09:00",
    "is_public": false,
    "user": {
      "id": "user_123",
      "name": "João Silva"
    },
    "entries": [
      {
        "id": "entry_1",
        "position": 1,
        "start_time": "09:00",
        "end_time": "09:30",
        "entry_type": "activity",
        "activity": {
          "id": "activity_123",
          "name": {
            "pt": "Jogo da Teia",
            "en": "Web Game"
          },
          "approximate_duration_minutes": 30,
          "group_size": "medium",
          "effort_level": "low",
          "location": "outside",
          "format": { "name": "Jogo" },
          "focus": { "name": "Cooperação" }
        }
      },
      {
        "id": "entry_2",
        "position": 2,
        "start_time": "09:30",
        "end_time": "10:00",
        "entry_type": "custom",
        "custom_title": "Pequeno-almoço",
        "custom_duration_minutes": 30
      }
    ],
    "summary": {
      "educational_goals": [
        {
          "id": "goal_1",
          "title": {
            "pt": "Trabalho em Equipa",
            "en": "Teamwork"
          }
        }
      ],
      "sdgs": [
        {
          "id": "sdg_1",
          "number": 17,
          "name": {
            "pt": "Parcerias para os Objetivos",
            "en": "Partnerships for the Goals"
          }
        }
      ]
    },
    "created_at": "2024-01-15T10:00:00Z",
    "updated_at": "2024-01-15T10:00:00Z"
  }
}
```

#### Create Program
```http
POST /api/programs
```

**Request Body:**
```json
{
  "name": "Novo Programa",
  "date": "2024-07-15",
  "start_time": "09:00",
  "is_public": false
}
```

**Response:**
```json
{
  "success": true,
  "program": {
    "id": "program_124",
    "name": "Novo Programa",
    "date": "2024-07-15",
    "start_time": "09:00",
    "is_public": false,
    "created_at": "2024-01-15T10:00:00Z"
  }
}
```

#### Update Program
```http
PUT /api/programs/{id}
```

**Request Body:**
```json
{
  "name": "Programa Atualizado",
  "date": "2024-07-15",
  "start_time": "09:00",
  "is_public": true
}
```

#### Delete Program
```http
DELETE /api/programs/{id}
```

**Response:**
```json
{
  "success": true
}
```

#### Add Entry to Program
```http
POST /api/programs/{id}/entries
```

**Request Body:**
```json
{
  "entry_type": "activity",
  "activity_id": "activity_123",
  "position": 1
}
```

**Or for custom entry:**
```json
{
  "entry_type": "custom",
  "custom_title": "Pequeno-almoço",
  "custom_duration_minutes": 30,
  "position": 1
}
```

#### Update Program Entry
```http
PUT /api/programs/{id}/entries/{entry_id}
```

**Request Body:**
```json
{
  "position": 2,
  "custom_title": "Pequeno-almoço",
  "custom_duration_minutes": 45
}
```

#### Delete Program Entry
```http
DELETE /api/programs/{id}/entries/{entry_id}
```

#### Reorder Program Entries
```http
PUT /api/programs/{id}/entries/reorder
```

**Request Body:**
```json
{
  "entries": [
    {
      "id": "entry_1",
      "position": 1
    },
    {
      "id": "entry_2",
      "position": 2
    }
  ]
}
```

### Public Programs

#### List Public Programs
```http
GET /api/programs/public?search=acampamento&page=1&limit=20
```

**Query Parameters:**
- `search` (string) - Search in program names
- `page` (number) - Page number
- `limit` (number) - Items per page

**Response:**
```json
{
  "programs": [
    {
      "id": "program_123",
      "name": "Acampamento de Verão",
      "date": "2024-07-15",
      "start_time": "09:00",
      "user": {
        "id": "user_123",
        "name": "João Silva"
      },
      "entry_count": 8,
      "total_duration_minutes": 480,
      "created_at": "2024-01-15T10:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 25,
    "total_pages": 2
  }
}
```

#### Use Program as Template
```http
POST /api/programs/{id}/use-as-template
```

**Request Body:**
```json
{
  "name": "Meu Programa Baseado no Template"
}
```

**Response:**
```json
{
  "success": true,
  "program": {
    "id": "program_125",
    "name": "Meu Programa Baseado no Template",
    "based_on": {
      "id": "program_123",
      "name": "Acampamento de Verão",
      "user": {
        "name": "João Silva"
      }
    }
  }
}
```

### Exports

#### Export Program to Excel
```http
GET /api/programs/{id}/export/excel
```

**Response:** Excel file download

#### Export Program to PDF
```http
GET /api/programs/{id}/export/pdf
```

**Response:** PDF file download

### eAEP (Orgo) events

Create an eAEP event from a program. The owner only; the write token never reaches the browser.
The Orgo API findings behind these endpoints are in [orgo-api.md](./orgo-api.md). Errors use the
shared shape with Portuguese messages.

#### Options for the dialog
```http
GET /api/programs/{id}/orgo/options?q=<search>
```

Rights are read from Orgo on every call. `q` filters the member list by name or card number.

**Response:**
```json
{
  "data": {
    "pending": false,
    "stub": false,
    "units": [{ "iri": "/api/v1/units/3200", "name": "Grupo 312 Coimbra" }],
    "groupName": "Grupo 312 Coimbra",
    "canPublish": true,
    "participants": {
      "groupName": "Grupo 312 Coimbra",
      "total": 75,
      "divisions": [{ "id": "3254", "name": "Tribo de Exploradores", "userType": "Explorador", "count": 12 }],
      "members": [{ "id": "1001", "name": "Ana Exemplo", "cardId": "10001", "divisionId": "3254" }]
    },
    "attachment": { "allowed": false, "fileName": "programa_Nome_2026-11-11.pdf", "reason": "private" },
    "descriptionSummary": { "blocks": 3, "challenges": 2 }
  }
}
```

`participants` is `null` when the leader's scope cannot be determined. Member names go only to this
owner's browser and are never stored or logged. `attachment.allowed` is false for a private program.

#### Create the event
```http
POST /api/programs/{id}/orgo
```

**Body:**
```json
{
  "dateTimeEnd": "2026-07-12T16:00:00",
  "location": "Quinta",
  "unit": "/api/v1/units/3200",
  "publish": true,
  "participants": ["1001", "1002"],
  "attachment": false
}
```

Runs as steps: create the event, publish, invite, attach the PDF. Invitations need `publish: true`
(Orgo refuses invitations to a draft) and only ids offered by the options endpoint are accepted
(at most 500). `attachment` is refused for a private program. Failed steps are reported and do not
remove the event.

**Response (201):**
```json
{
  "orgo_event_uuid": "5tkcgp03qa8s89n04vej8rn445",
  "orgo_event_url": "https://eaep.escoteiros.pt/event/5tkcgp03qa8s89n04vej8rn445",
  "orgo_event_attendance_url": "https://eaep.escoteiros.pt/events/attend/5tkcgp03qa8s89n04vej8rn445",
  "published": true,
  "steps": {
    "publish": { "status": "done", "at": "2026-11-11T10:00:00.000Z" },
    "invitations": { "status": "failed", "at": "2026-11-11T10:00:01.000Z", "requested": 2, "added": 1, "failed": 1 }
  }
}
```

Errors: `400` (invalid body, unit not offered, participant not offered, attachment on a private program,
participants without publish), `401`, `404`, `409` (the program already has an event, or one is being
created), `502` (Orgo refused the event), `503` (integration not configured).

#### Repeat one step
```http
POST /api/programs/{id}/orgo/retry
```

**Body:** `{ "step": "publish" | "invitations" | "attachment", "participants": ["1001"] }`

Repeats only that step on the existing event. Never creates an event. A step that already succeeded
is not repeated. For `invitations`, send the whole selection again: a member Orgo already has counts
as added, so nobody is invited twice.

**Response:** `{ "steps": { ... } }`. Errors: `400`, `401`, `403`, `404`, `409`, `503`.

#### Invited count
```http
GET /api/programs/{id}/orgo/attendance
```

**Response:** `{ "data": { "invited": 15, "attending": 12 } }` (each `null` when Orgo cannot say).
`attending` counts members checked in on the attendance page and members who answered yes themselves
(Orgo does not tell them apart), so the page calls them "confirmados". A count only: names and
who was present stay in eAEP.

### Admin Endpoints

#### List All Users (Admin Only)
```http
GET /api/admin/users?page=1&limit=20
```

**Response:**
```json
{
  "users": [
    {
      "id": "user_123",
      "email": "user@escoteiros.pt",
      "name": "João Silva",
      "role": "user",
      "created_at": "2024-01-15T10:00:00Z",
      "last_login": "2024-01-15T10:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 50,
    "total_pages": 3
  }
}
```

#### Update User Role (Admin Only)
```http
PUT /api/admin/users/{id}/role
```

**Request Body:**
```json
{
  "role": "admin"
}
```

#### Create Activity (Admin Only)
```http
POST /api/admin/activities
```

**Request Body:**
```json
{
  "name": {
    "pt": "Nova Atividade",
    "en": "New Activity"
  },
  "description": {
    "pt": "Descrição da atividade...",
    "en": "Activity description..."
  },
  "materials": {
    "pt": "Materiais necessários",
    "en": "Required materials"
  },
  "approximate_duration_minutes": 30,
  "group_size": "medium",
  "effort_level": "low",
  "location": "outside",
  "age_group": "scouts",
  "format_id": "fmt_1",
  "focus_id": "foc_1",
  "educational_goal_ids": ["goal_1", "goal_2"],
  "sdg_ids": ["sdg_1", "sdg_2"]
}
```

#### Update Activity (Admin Only)
```http
PUT /api/admin/activities/{id}
```

#### Delete Activity (Admin Only)
```http
DELETE /api/admin/activities/{id}
```

#### Admin: statistics, list and bulk actions (admin only)

The older examples above show the early shape; these routes are the current ones. Responses use `{ "data": ... }` unless noted; errors use the shared shape.

| Route | What it does |
| --- | --- |
| `GET /api/admin/coverage?division=&area=&format_id=&focus_id=` | Coverage of the educational framework: per objective and division the approved activities (catalogue lens) and the activities that appear in programs (programs lens), roll-ups by area, totals, and the desafios with the integration marker. Unapproved activities never count; Dirigentes have no objectives |
| `GET /api/admin/coverage/export` | The same view as an Excel file (sheets Objetivos and Desafios) |
| `GET /api/admin/ranking?period=all\|30d\|90d\|365d&division=&format_id=&focus_id=&limit=` | Most and least used approved activities: distinct programs and distinct leaders. Names and counts only |
| `GET /api/admin/activities?q=&status=&format_id=&focus_id=&division=&source_id=&missing=&limit=&offset=` | Paged list with the total; each row has `missing` (image, objectives, format, focus, risk). Returns `{ activities, total, limit, offset }` |
| `POST /api/admin/activities/bulk` | `{ action: "approve" \| "unapprove" \| "delete", ids: [1..200] }`, one transaction. A delete is refused whole with 409 and `error.details.blockers` when a program uses one of the activities |
| `POST /api/admin/activities/{id}/duplicate` | An unapproved copy (no external id, no program references); 201 with the new id and name |
| `GET /api/admin/activities/{id}/dependencies` | Programs, ratings and edit suggestions that depend on the activity |
| `GET /api/admin/taxonomies/{activity-formats\|activity-focuses}` | Values with their source (`is_managed` = from the reference sheet) and the number of activities that use each. Returns `{ items }` |
| `DELETE /api/admin/taxonomies/{activity-formats\|activity-focuses}?id=&move_to=` | Deletes an own value; with `move_to` the activities move to that value first, in one transaction (a secondary focus equal to the new main focus is dropped). Sheet values answer 409 |

### Taxonomies

#### List Activity Formats and Focuses
```http
GET /api/taxonomies/activity-formats
GET /api/taxonomies/activity-focuses
```

Public. The 8 formats and 10 focuses of the reference sheet, plus any added by an admin, in sheet order. `activity_count` is the number of approved activities that use the value (for a focus, as main or secondary focus).

**Response:**
```json
{
  "activity_formats": [
    {
      "id": "…",
      "code": "jogo",
      "name": "Jogo",
      "description": "Atividade lúdica com regras, em geral com movimento.",
      "position": 1,
      "is_managed": true,
      "activity_count": 582
    }
  ]
}
```
(`activity_focuses` has the same shape.) Admin writes go through `/api/admin/taxonomies/activity-formats` and `/api/admin/taxonomies/activity-focuses`: values from the sheet (`is_managed`) answer `409` on rename and delete; an admin can add values of their own (`{ "name", "description"?, "position"? }`, the code is derived from the name), rename them and delete them when no activity uses them (`409` otherwise).

#### Breaking changes: the activity type is gone (format-focus-everywhere)
- `activity_types` is no longer returned by the activity or program endpoints, and `filters.available` no longer lists it. Read `format`, `focus` and `secondary_focus` instead (`GET /api/programs/[id]` returns them for each activity entry).
- The `activity_type` filter is ignored, `activity_type_ids` on writes is ignored, and `/api/taxonomies/activity-types` answers `404`.
- Edit suggestions: `activity_types` is no longer a suggestable field (`400`). `format_id`, `focus_id` and `secondary_focus_id` are: the value is the id of an existing format or focus, and the resulting main focus must differ from the secondary focus.
- The Excel export replaces the "Tipo de Atividade" column with "Formato", "Foco" and "Foco secundário" on the schedule and the activity details sheets; the PDF shows `Formato · Foco · Foco secundário` under the activity name.

#### Writing an activity
`POST /api/activities`, `POST /api/admin/activities` and their `PATCH` need `format_id` and `focus_id` (valid ids; `400` with a Portuguese message otherwise). `secondary_focus_id` is optional and must differ from `focus_id`. `duration_min_minutes` / `duration_max_minutes` are optional whole minutes with the minimum not above the maximum. The former `activity_type_ids` field no longer exists and is ignored. `physical_risk_level` and `psychological_risk_level` accept `low`, `low_medium`, `medium`, `medium_high` and `high`. The sheet id (`external_id`, `ATV-0001`) is returned on reads but never accepted from a request body.

#### Activity types (removed)
`GET /api/taxonomies/activity-types` and the `activity-types` admin taxonomy no longer exist: both answer `404`. What kind of activity it is, and what it works on, are the format and the focus (see above).

#### List Educational Areas
```http
GET /api/taxonomies/educational-areas
```

#### List Educational Goals
```http
GET /api/taxonomies/educational-goals?area_id=area_1
```

#### List SDGs
```http
GET /api/taxonomies/sdgs
```

## Error Responses

### Standard Error Format
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Dados de entrada inválidos",
    "details": {
      "field": "name",
      "issue": "Nome é obrigatório"
    }
  }
}
```

**Note:** Epic 5 will standardize all error messages to Portuguese and implement centralized error handling utilities for consistent error responses across all API endpoints.

### Common Error Codes
- `VALIDATION_ERROR` - Invalid input data
- `NOT_FOUND` - Resource not found
- `UNAUTHORIZED` - Authentication required
- `FORBIDDEN` - Insufficient permissions
- `CONFLICT` - Resource conflict
- `INTERNAL_ERROR` - Server error

### HTTP Status Codes
- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `422` - Validation Error
- `500` - Internal Server Error

## Usage tracking (flag `usage-tracking`)

All answer 404 when the flag is off. No endpoint returns recorded events; only administrators read them, server-side.

- `POST /api/usage/events` - record a `search` (`text`, `filters`, `result_count`) or `activity_view` (`activity_id`) event. Answers `204`; bots, Global Privacy Control, Do Not Track and the opt-out cookie are skipped silently. `400` for invalid events (Portuguese message), `429` above 60 events per minute per visitor. `program_add` is recorded by the server when `POST /api/programs/{id}/entries` creates an activity entry, never accepted here.
- `POST /api/usage/opt-out` / `DELETE /api/usage/opt-out` - turn recording off (removes the visitor cookie) or back on for this browser.
- `GET /api/admin/usage/summary?period=7d|30d|90d|13m&division=<age group>` - admin only (401/403 otherwise): totals, daily evolution, top activities viewed and added to programs with conversion, top searches, searches without results, searches per division and most active users by name. Powers `/admin/utilizacao`.
- `GET /api/usage/purge` - deletes events older than 13 months; needs `Authorization: Bearer $CRON_SECRET`; run daily by the `usage-purge` GitHub workflow.

## Rate Limiting

- **Authenticated requests:** 1000 requests per hour
- **Unauthenticated requests:** 100 requests per hour
- **File uploads:** 10 uploads per hour

## Caching

### Cache Headers
- **Activities list:** `Cache-Control: public, max-age=300` (5 minutes)
- **Taxonomies:** `Cache-Control: public, max-age=3600` (1 hour)
- **Public programs:** `Cache-Control: public, max-age=600` (10 minutes)

### Cache Invalidation
- Activities cache invalidated when activities are updated
- Taxonomies cache invalidated when taxonomies are updated
- User-specific data not cached

## File Uploads

### Image Upload
```http
POST /api/uploads/activity-image
```

Signed-in users only. **Request:** multipart form data with one `file` field.

**Response (201):**
```json
{ "url": "/media/activity-images/0b9f3e6e-7c1a-4f0e-9a52-1f2d3c4b5a69.png" }
```

Errors: 401 (guest), 400 (not a JPEG/PNG/WebP by content, or several files), 413 (over 5MB), 429 (rate limit), 503 (storage not configured). The returned address is stored as the activity's `image_url`.

### Reading an image
```http
GET /media/activity-images/{name}
```

Public. Streams the stored image with its content type, `Cache-Control: public, max-age=31536000, immutable` and `X-Content-Type-Options: nosniff`. Names that do not match the generated pattern answer 404.

### Supported Formats
- **Images:** JPEG, PNG, WebP
- **Max size:** 5MB


## Webhooks (Future)

### Program Published
```http
POST /webhook/program-published
```

**Payload:**
```json
{
  "event": "program.published",
  "data": {
    "program_id": "program_123",
    "user_id": "user_123",
    "timestamp": "2024-01-15T10:00:00Z"
  }
}
```

## SDK Examples

### JavaScript/TypeScript
```typescript
import { ScoutAPI } from '@scout/api';

const api = new ScoutAPI({
  baseURL: 'https://api.scout-toolkit.com',
  authToken: 'your-token'
});

// List activities
const activities = await api.activities.list({
  search: 'game',
  group_size: ['medium'],
  page: 1,
  limit: 20
});

// Create program
const program = await api.programs.create({
  name: 'My Program',
  date: '2024-07-15',
  start_time: '09:00'
});
```

### Python
```python
import requests

class ScoutAPI:
    def __init__(self, base_url, auth_token):
        self.base_url = base_url
        self.headers = {'Authorization': f'Bearer {auth_token}'}
    
    def list_activities(self, **params):
        response = requests.get(
            f'{self.base_url}/api/activities',
            headers=self.headers,
            params=params
        )
        return response.json()

# Usage
api = ScoutAPI('https://api.scout-toolkit.com', 'your-token')
activities = api.list_activities(search='game', group_size=['medium'])
```
