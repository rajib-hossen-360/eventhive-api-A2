# EventHive – Event & Ticket Booking Platform API

A modular, layered REST API built with **Node.js**, **TypeScript (strict mode)**, **Express 5**, and **PostgreSQL (`pg` native `Pool`)** for managing community events, transactional ticket reservations with seat-count inventory, and role-based access control (`attendee` and `organizer`).

---

## Project Links

- **Live Deployment:** https://eventhive-api-kp4c.onrender.com
- **GitHub Repository:** https://github.com/rajib-hossen-360/eventhive-api-A2
- **Technical Interview Video:** [Video 1](https://drive.google.com/file/d/1HGXTzZadM3FFBQVi7bgThfcyty6sOfzz/view?usp=sharing) | [Video 2](https://drive.google.com/file/d/1sVgDk--quUUK9w49voKm6roSu4_YiWMa/view?usp=sharing)

---

## Features

- **JWT Authentication & Password Security:** User registration and login using `bcrypt` password hashing (10 salt rounds) and signed JWTs (`{ id, role }`). Passwords are never returned in API responses.
- **Role-Based Access Control (RBAC):** Supports `attendee` (default) and `organizer` roles. Only organizers can create, update, and delete their own events.
- **Flexible Authorization Header:** Protected routes accept both `Authorization: Bearer <JWT_TOKEN>` and `Authorization: <JWT_TOKEN>`.
- **Event Management & Search:** Public event listing ordered newest first, case-insensitive partial search (`ILIKE`) across `title` and `description`, event details populated with organizer info, partial `PATCH` updates with dynamic parameterized `SET` clauses, and automatic `available_seats` recalculation.
- **Transactional Ticket Booking & Cancellation:** Uses PostgreSQL transactions (`BEGIN` / `COMMIT` / `ROLLBACK`) with `SELECT ... FOR UPDATE` row locking to prevent race conditions, enforce seat inventory, block organizers from booking their own events (`403`), reject past events (`400`), compute `total_price` accurately in integer cents, and restore seats upon cancellation.
- **Database-Level Integrity & Cascade Rules:** Enforces `CHECK`, `UNIQUE`, `NOT NULL`, and foreign key constraints in PostgreSQL. Events with `confirmed` bookings cannot be deleted (`400`), while deleting an event with no confirmed bookings cascades to remove remaining `cancelled` bookings.
- **Centralized Validation & Error Handling:** Request `body`, `params`, and `query` validation via `zod` middleware (`400` with field-level details) and a 4-parameter Express error-handling middleware using a custom `AppError` class.

---

## Technology Stack

| Layer / Concern | Technology |
| :--- | :--- |
| **Runtime** | Node.js (LTS 22.x / 24.x) |
| **Language** | TypeScript (`5.9.3`, `strict: true`, `CommonJS`) |
| **Web Framework** | Express 5 (`express@^5.1.0`) |
| **Database Driver** | PostgreSQL via native `pg` (`Pool`, parameterized raw SQL `$1, $2` — no ORM) |
| **Password Hashing** | `bcrypt` (`^6.0.0`, 10 salt rounds) |
| **Authentication** | `jsonwebtoken` (`^9.0.2`) |
| **Validation** | `zod` (`^3.24.2`) |
| **CORS & Config** | `cors` (`^2.8.5`), `dotenv` (`^16.4.7`) |
| **Testing** | `vitest` (`^3.0.5`), `supertest` (`^7.0.0`) |

---

## Architecture & Folder Structure

The codebase follows a feature-based modular layered architecture (`route` → `controller` → `service` → `repository`):

```text
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── tsconfig.json
├── vitest.config.ts
├── README.md
├── src/
│   ├── app.ts                      # Express app setup, CORS, JSON parser, route mounting, 404 & error middleware
│   ├── server.ts                   # Database initialization, HTTP server startup, graceful shutdown
│   ├── config/
│   │   ├── db.ts                   # pg.Pool setup, SSL auto-detection, query & withTransaction helpers
│   │   └── env.ts                  # Zod-validated environment configuration
│   ├── db/
│   │   ├── init.ts                 # Standalone CLI script (`npm run db:init`)
│   │   ├── schema.sql              # Raw PostgreSQL DDL (tables, constraints, indexes)
│   │   └── schema.ts               # Idempotent schema initializer called on startup and db:init
│   ├── middleware/
│   │   ├── auth.middleware.ts      # JWT verification (`authenticate`) and role guard (`authorize`)
│   │   ├── error.middleware.ts     # `notFoundHandler` and 4-parameter `errorMiddleware`
│   │   └── validate.middleware.ts  # Zod validation middleware for body, params, and query
│   ├── types/
│   │   └── express.d.ts            # Global `Express.Request` augmentation adding `req.user`
│   ├── utils/
│   │   ├── AppError.ts             # Custom operational error class with HTTP status & field errors
│   │   ├── response.ts             # Standardized `{ success, message, data }` response helper
│   │   └── validation.ts           # Shared positive-integer `:id` param schema and parser
│   └── modules/
│       ├── auth/
│       │   ├── auth.controller.ts
│       │   ├── auth.repository.ts
│       │   ├── auth.route.ts
│       │   ├── auth.service.ts
│       │   └── auth.validation.ts
│       ├── event/
│       │   ├── event.controller.ts
│       │   ├── event.repository.ts
│       │   ├── event.route.ts
│       │   ├── event.service.ts
│       │   └── event.validation.ts
│       └── booking/
│           ├── booking.controller.ts
│           ├── booking.repository.ts
│           ├── booking.route.ts
│           ├── booking.service.ts
│           └── booking.validation.ts
└── tests/
    └── api.test.ts                 # Integration tests covering all 10 API endpoints
```

---

## Installation & Setup

### 1. Clone the Repository & Install Dependencies

```bash
git clone https://github.com/rajib-hossen-360/eventhive-api-A2.git
cd eventhive-api-A2
npm ci
```

### 2. Configure Environment Variables

Copy [`.env.example`](.env.example) to `.env` and update the values for your environment:

```bash
cp .env.example .env
```

Contents of [`.env.example`](.env.example):

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# PostgreSQL Connection String
# Local example:
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/eventhive
# NeonDB example (uncomment and replace with your Neon connection string):
# DATABASE_URL=postgresql://username:password@ep-example.us-east-2.aws.neon.tech/neondb?sslmode=require

# JWT Configuration
JWT_SECRET=replace_with_a_strong_random_secret_key
JWT_EXPIRES_IN=7d
```

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `5000` | HTTP port the server listens on |
| `NODE_ENV` | No | `development` | Runtime mode (`development`, `production`, `test`) |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string (local or NeonDB/Supabase/Aiven) |
| `JWT_SECRET` | Yes | — | Secret key used to sign and verify JWTs |
| `JWT_EXPIRES_IN` | No | `7d` | JWT expiration duration passed to `jsonwebtoken` |

> **SSL Note:** `src/config/db.ts` automatically enables `ssl: { rejectUnauthorized: false }` when `DATABASE_URL` includes `sslmode=require`, `neon.tech`, `supabase.co`, `aivencloud.com`, or when `NODE_ENV=production` with a non-localhost database host.

### 3. Initialize the Database & Run

```bash
# Create tables, constraints, and indexes (also runs automatically when the server starts)
npm run db:init

# Start development server with watch mode
npm run dev

# Type-check and compile TypeScript to dist/
npm run typecheck
npm run build

# Start compiled production server
npm start
```

> **Render Deployment Build Note:** If `NODE_ENV=production` is configured in Render's environment variables, use `npm ci --include=dev && npm run build` as the build command so `typescript` and `@types/*` `devDependencies` are installed during compilation.

---

## Available Scripts

| Script | Command | Description |
| :--- | :--- | :--- |
| `dev` | `tsx watch src/server.ts` | Starts the API server with hot reload in development |
| `build` | `tsc` | Compiles TypeScript from `src/` into `dist/` |
| `start` | `node dist/server.js` | Runs the compiled production server |
| `typecheck` | `tsc --noEmit` | Runs strict TypeScript type checking without emitting files |
| `db:init` | `tsx src/db/init.ts` | Executes idempotent table, constraint, and index creation |
| `test` | `vitest run` | Runs the automated test suite |

---

## Database Schema

Defined in `src/db/schema.sql` and `src/db/schema.ts`:

### `users`
- `id` `SERIAL PRIMARY KEY`
- `name` `VARCHAR(255) NOT NULL`
- `email` `VARCHAR(255) UNIQUE NOT NULL`
- `password` `TEXT NOT NULL`
- `role` `VARCHAR(20) NOT NULL DEFAULT 'attendee' CHECK (role IN ('attendee', 'organizer'))`
- `created_at` `TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at` `TIMESTAMPTZ NOT NULL DEFAULT NOW()`

### `events`
- `id` `SERIAL PRIMARY KEY`
- `title` `VARCHAR(255) NOT NULL`
- `description` `TEXT NOT NULL`
- `category` `VARCHAR(100) NOT NULL`
- `date` `TIMESTAMPTZ NOT NULL`
- `location` `VARCHAR(255) NOT NULL`
- `total_seats` `INTEGER NOT NULL CHECK (total_seats > 0)`
- `available_seats` `INTEGER NOT NULL CHECK (available_seats >= 0 AND available_seats <= total_seats)`
- `price` `NUMERIC(10, 2) NOT NULL CHECK (price >= 0)`
- `organizer_id` `INTEGER NOT NULL REFERENCES users(id)`
- `created_at` `TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at` `TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- Indexes: `idx_events_organizer_id` (`organizer_id`), `idx_events_created_at` (`created_at DESC`)

### `bookings`
- `id` `SERIAL PRIMARY KEY`
- `event_id` `INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE`
- `attendee_id` `INTEGER NOT NULL REFERENCES users(id)`
- `tickets_booked` `INTEGER NOT NULL CHECK (tickets_booked > 0)`
- `total_price` `NUMERIC(10, 2) NOT NULL CHECK (total_price >= 0)`
- `status` `VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled'))`
- `created_at` `TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at` `TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- Indexes: `idx_bookings_event_id` (`event_id`), `idx_bookings_attendee_id` (`attendee_id`)

---

## Authentication & Authorization

- **JWT Payload:** `{ "id": <user_id>, "role": "attendee" | "organizer" }`.
- **Accepted Header Formats:** Both `Authorization: Bearer <JWT_TOKEN>` and `Authorization: <JWT_TOKEN>` are accepted by `authenticate` (`src/middleware/auth.middleware.ts`).
- **Token Errors (`401`):** Missing, empty, malformed, expired, or invalid tokens return `401 Unauthorized`.
- **Role & Ownership Errors (`403`):**
  - Creating events (`POST /api/v1/events`) requires `organizer` role (`attendee` receives `403`).
  - Updating or deleting an event (`PATCH` / `DELETE /api/v1/events/:id`) requires an `organizer` whose `id` matches `event.organizer_id` (`403` otherwise).
  - Booking tickets for one's own event (`POST /api/v1/bookings`) is rejected with `403`.
  - Cancelling a booking belonging to another user (`PATCH /api/v1/bookings/:id/cancel`) is rejected with `403`.
- **Resource Existence Before Ownership:** On `:id` mutations (`PATCH /api/v1/events/:id`, `DELETE /api/v1/events/:id`, `PATCH /api/v1/bookings/:id/cancel`), existence is checked first (`404 Not Found`) before ownership/permission (`403 Forbidden`).

---

## Error Handling

All unhandled and operational errors are routed to `errorMiddleware` (`src/middleware/error.middleware.ts`), and unknown routes hit `notFoundHandler` (`404`):

- **Standard Error Response Format:**
  ```json
  {
    "success": false,
    "message": "Validation Error",
    "errors": [
      {
        "field": "tickets_booked",
        "message": "Must be at least 1"
      }
    ]
  }
  ```
- **Handled Cases:**
  - `AppError` → returns `err.statusCode` and `err.message` (plus optional `errors`).
  - `ZodError` → returns `400` with `"Validation Error"` and mapped `errors: [{ field, message }]`.
  - Malformed JSON (`SyntaxError` with status `400`) → returns `400` (`"Invalid JSON payload"`).
  - PostgreSQL constraint errors → `23505` (`409`), `22P02` (`400`), `23503` (`400`), `23514` (`400`).
  - Unexpected errors → returns `500` (`"Internal Server Error"`) without exposing stack traces or raw SQL errors.

---

## API Documentation

**Base URL:** `https://eventhive-api-kp4c.onrender.com` (or `http://localhost:5000` locally)

**Health Check:** `GET /` → `200 OK`
```json
{
  "success": true,
  "message": "EventHive API is running",
  "data": {
    "status": "ok"
  }
}
```

---

### Authentication Module

#### 1. User Registration
- **Method & Path:** `POST /api/v1/auth/signup`
- **Access:** Public
- **Headers:** `Content-Type: application/json`
- **Request Body:** (`role` is optional and defaults to `"attendee"`; accepts `"attendee"` or `"organizer"`)
  ```json
  {
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "password": "securePassword123",
    "role": "organizer"
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "User registered successfully",
    "data": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com",
      "role": "organizer",
      "created_at": "2026-11-15T09:00:00.000Z",
      "updated_at": "2026-11-15T09:00:00.000Z"
    }
  }
  ```
- **Error Status Codes:** `400` Validation Error · `409` Email is already registered

#### 2. User Login
- **Method & Path:** `POST /api/v1/auth/login`
- **Access:** Public
- **Headers:** `Content-Type: application/json`
- **Request Body:**
  ```json
  {
    "email": "sarah@eventhive.com",
    "password": "securePassword123"
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Login successful",
    "data": {
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "user": {
        "id": 1,
        "name": "Sarah Connor",
        "email": "sarah@eventhive.com",
        "role": "organizer"
      }
    }
  }
  ```
- **Error Status Codes:** `400` Validation Error · `401` Invalid email or password

---

### Events Module

#### 3. Create Event
- **Method & Path:** `POST /api/v1/events`
- **Access:** Protected (`organizer` role only)
- **Headers:** `Content-Type: application/json`, `Authorization: Bearer <JWT_TOKEN>` (or `Authorization: <JWT_TOKEN>`)
- **Request Body:**
  ```json
  {
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "price": 1500.00
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "Event created successfully",
    "data": {
      "id": 1,
      "title": "TypeScript Advanced Architecture",
      "description": "Deep dive into enterprise TS patterns and modular design.",
      "category": "tech",
      "date": "2026-12-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 50,
      "available_seats": 50,
      "price": "1500.00",
      "organizer_id": 1,
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T10:30:00.000Z"
    }
  }
  ```
- **Error Status Codes:** `400` Validation Error · `401` Unauthorized · `403` Forbidden (not an organizer)

#### 4. Get All Events (With Optional Search)
- **Method & Path:** `GET /api/v1/events` (or `GET /api/v1/events?search=TypeScript`)
- **Access:** Public
- **Query Parameters:** `search` (optional, single string value; case-insensitive `ILIKE` partial match on `title` or `description`; when omitted or empty, returns all events ordered by `created_at DESC, id DESC`; repeated `search` parameters such as `?search=a&search=b` return `400 Validation Error`)
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Events retrieved successfully",
    "data": [
      {
        "id": 1,
        "title": "TypeScript Advanced Architecture",
        "description": "Deep dive into enterprise TS patterns and modular design.",
        "category": "tech",
        "date": "2026-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub",
        "total_seats": 50,
        "available_seats": 50,
        "price": "1500.00",
        "organizer_id": 1,
        "created_at": "2026-11-15T10:30:00.000Z",
        "updated_at": "2026-11-15T10:30:00.000Z"
      }
    ]
  }
  ```
  *(Returns `200 OK` with `"data": []` when no events match.)*

#### 5. Get Single Event by ID
- **Method & Path:** `GET /api/v1/events/:id`
- **Access:** Public
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Event retrieved successfully",
    "data": {
      "id": 1,
      "title": "TypeScript Advanced Architecture",
      "description": "Deep dive into enterprise TS patterns and modular design.",
      "category": "tech",
      "date": "2026-12-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 50,
      "available_seats": 50,
      "price": "1500.00",
      "organizer_id": 1,
      "organizer": {
        "id": 1,
        "name": "Sarah Connor",
        "email": "sarah@eventhive.com"
      },
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T10:30:00.000Z"
    }
  }
  ```
- **Error Status Codes:** `400` Validation Error (invalid `:id`) · `404` Event not found

#### 6. Update Event
- **Method & Path:** `PATCH /api/v1/events/:id`
- **Access:** Protected (event owner `organizer` only)
- **Headers:** `Content-Type: application/json`, `Authorization: Bearer <JWT_TOKEN>` (or `Authorization: <JWT_TOKEN>`)
- **Updatable Fields:** `title`, `description`, `category`, `date`, `location`, `total_seats`, `price` (at least one required). If `total_seats` is updated, `available_seats` is recalculated as `total_seats - confirmed_tickets_sold` (rejected with `400` if negative).
- **Request Body:**
  ```json
  {
    "title": "TypeScript Masterclass",
    "total_seats": 60
  }
  ```
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Event updated successfully",
    "data": {
      "id": 1,
      "title": "TypeScript Masterclass",
      "description": "Deep dive into enterprise TS patterns and modular design.",
      "category": "tech",
      "date": "2026-12-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 60,
      "available_seats": 60,
      "price": "1500.00",
      "organizer_id": 1,
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T11:00:00.000Z"
    }
  }
  ```
- **Error Status Codes:** `400` Validation Error / empty body / `total_seats` below confirmed tickets sold · `401` Unauthorized · `403` Forbidden · `404` Event not found

#### 7. Delete Event
- **Method & Path:** `DELETE /api/v1/events/:id`
- **Access:** Protected (event owner `organizer` only)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>` (or `Authorization: <JWT_TOKEN>`)
- **Business Rule:** Blocked with `400` if any booking with status `confirmed` exists; otherwise deletes the event and cascades deletion to any remaining `cancelled` bookings.
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Event deleted successfully",
    "data": null
  }
  ```
- **Error Status Codes:** `400` Invalid `:id` / event has confirmed bookings · `401` Unauthorized · `403` Forbidden · `404` Event not found

---

### Bookings Module

#### 8. Book Event Tickets
- **Method & Path:** `POST /api/v1/bookings`
- **Access:** Protected (`attendee` or `organizer`, excluding the event's own organizer)
- **Headers:** `Content-Type: application/json`, `Authorization: Bearer <JWT_TOKEN>` (or `Authorization: <JWT_TOKEN>`)
- **Request Body:**
  ```json
  {
    "event_id": 1,
    "tickets_booked": 2
  }
  ```
- **Success Response (`201 Created`):**
  ```json
  {
    "success": true,
    "message": "Tickets booked successfully",
    "data": {
      "id": 1,
      "event_id": 1,
      "attendee_id": 2,
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z",
      "updated_at": "2026-11-15T11:15:00.000Z"
    }
  }
  ```
- **Error Status Codes:** `400` Validation Error / event already passed / insufficient available seats · `401` Unauthorized · `403` Organizers cannot book tickets for their own events · `404` Event not found

#### 9. Get User Bookings
- **Method & Path:** `GET /api/v1/bookings`
- **Access:** Protected (authenticated user; returns only bookings belonging to `req.user.id`, ordered newest first)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>` (or `Authorization: <JWT_TOKEN>`)
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Bookings retrieved successfully",
    "data": [
      {
        "id": 1,
        "event": {
          "id": 1,
          "title": "TypeScript Masterclass",
          "date": "2026-12-10T10:00:00.000Z",
          "location": "Dhaka Tech Hub"
        },
        "tickets_booked": 2,
        "total_price": "3000.00",
        "status": "confirmed",
        "created_at": "2026-11-15T11:15:00.000Z"
      }
    ]
  }
  ```
- **Error Status Codes:** `401` Unauthorized

#### 10. Cancel Booking
- **Method & Path:** `PATCH /api/v1/bookings/:id/cancel`
- **Access:** Protected (booking owner only)
- **Headers:** `Authorization: Bearer <JWT_TOKEN>` (or `Authorization: <JWT_TOKEN>`)
- **Success Response (`200 OK`):**
  ```json
  {
    "success": true,
    "message": "Booking cancelled successfully",
    "data": {
      "id": 1,
      "event_id": 1,
      "attendee_id": 2,
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "cancelled",
      "created_at": "2026-11-15T11:15:00.000Z",
      "updated_at": "2026-11-15T12:00:00.000Z"
    }
  }
  ```
- **Error Status Codes:** `400` Invalid `:id` / event already passed · `401` Unauthorized · `403` Forbidden · `404` Booking not found · `409` Booking is already cancelled

---

## Testing

Run the Vitest + Supertest integration suite (`tests/api.test.ts`, which verifies all 10 endpoints, auth/RBAC rules, error handling, and booking/seat calculations against an in-memory mock of `src/config/db.ts`):

```bash
npm test
```

To verify TypeScript compilation:

```bash
npm run typecheck
npm run build
```
