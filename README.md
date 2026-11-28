# EventHive – Event & Ticket Booking Platform API

A modular, layered REST API built with **Node.js**, **TypeScript (strict mode)**, **Express 5**, and **PostgreSQL (`pg` native Pool)** for managing community events, ticket reservations with transactional seat inventory, and role-based access control (`attendee` and `organizer`).

---

## Links

- **GitHub Repository:** https://github.com/rajib-hossen-360/eventhive-api-A2
- **Live Deployment:** `https://your-live-deployment-url.onrender.com` *(add after deployment)*
- **Technical Interview Video:** `https://your-video-link` *(add after recording)*

---

## Tech Stack

- **Runtime:** Node.js (22.x / 24.x LTS)
- **Language:** TypeScript (`strict: true`)
- **Framework:** Express 5 (`express@^5.1.0`)
- **Database:** PostgreSQL using native `pg` (`Pool`) with parameterized raw SQL queries (`$1, $2`) — no ORMs
- **Authentication & Security:** `bcrypt` password hashing (10 salt rounds), `jsonwebtoken` (JWT)
- **Validation:** `zod` via centralized validation middleware
- **Testing:** `vitest` + `supertest`

---

## Architecture & Folder Structure

```text
├── .env.example
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── config/
│   │   ├── db.ts
│   │   └── env.ts
│   ├── db/
│   │   ├── init.ts
│   │   ├── schema.sql
│   │   └── schema.ts
│   ├── middleware/
│   │   ├── auth.middleware.ts
│   │   ├── error.middleware.ts
│   │   └── validate.middleware.ts
│   ├── types/
│   │   └── express.d.ts
│   ├── utils/
│   │   ├── AppError.ts
│   │   ├── response.ts
│   │   └── validation.ts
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
    └── api.test.ts
```

---

## Setup & Installation

### 1. Clone and Install Dependencies

```bash
git clone https://github.com/rajib-hossen-360/eventhive-api-A2.git
cd eventhive-api-A2
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```env
PORT=5000
NODE_ENV=development

# PostgreSQL Connection String
# Local example:
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/eventhive
# NeonDB example:
# DATABASE_URL=postgresql://username:password@ep-example.us-east-2.aws.neon.tech/neondb?sslmode=require

JWT_SECRET=replace_with_a_strong_random_secret_key
JWT_EXPIRES_IN=7d
```

SSL is enabled automatically in `src/config/db.ts` when connecting to NeonDB / Supabase / Aiven / `sslmode=require` or remote production hosts.

### 3. Initialize Database & Run

```bash
# Create PostgreSQL tables and constraints (also runs automatically on server startup)
npm run db:init

# Development server with auto-reload
npm run dev

# Typecheck and compile to dist/
npm run typecheck
npm run build

# Start compiled production server
npm start

# Run test suite
npm test
```

---

## Database Schema

- **`users`**: `id`, `name`, `email` (`UNIQUE`), `password` (bcrypt hash), `role` (`attendee` | `organizer`, default `attendee`), `created_at`, `updated_at`
- **`events`**: `id`, `title`, `description`, `category`, `date`, `location`, `total_seats` (`> 0`), `available_seats` (`0 .. total_seats`), `price` (`NUMERIC(10, 2) >= 0`), `organizer_id` (`FK -> users.id`), `created_at`, `updated_at`
- **`bookings`**: `id`, `event_id` (`FK -> events.id ON DELETE CASCADE`), `attendee_id` (`FK -> users.id`), `tickets_booked` (`> 0`), `total_price` (`NUMERIC(10, 2) >= 0`), `status` (`confirmed` | `cancelled`, default `confirmed`), `created_at`, `updated_at`

---

## API Endpoints

All protected endpoints accept either `Authorization: Bearer <JWT_TOKEN>` or `Authorization: <JWT_TOKEN>`.

### Response Formats

- **Success:**
  ```json
  {
    "success": true,
    "message": "Operation description",
    "data": {}
  }
  ```
- **Error:**
  ```json
  {
    "success": false,
    "message": "Error message",
    "errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }]
  }
  ```

### Authentication

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/signup` | Public | Register a new `attendee` (default) or `organizer` (`201`, `400`, `409`) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user and return `{ token, user }` (`200`, `400`, `401`) |

### Events

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/events` | Organizer | Create event with `available_seats = total_seats` (`201`, `400`, `401`, `403`) |
| `GET` | `/api/v1/events` | Public | List events newest first; optional `?search=` `ILIKE` on `title`/`description` (`200`) |
| `GET` | `/api/v1/events/:id` | Public | Get event details with nested `organizer` (`200`, `400`, `404`) |
| `PATCH` | `/api/v1/events/:id` | Owner Organizer | Partially update event and recalculate `available_seats` (`200`, `400`, `401`, `403`, `404`) |
| `DELETE` | `/api/v1/events/:id` | Owner Organizer | Delete event if no `confirmed` bookings exist; cascades `cancelled` bookings (`200`, `400`, `401`, `403`, `404`) |

### Bookings

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/bookings` | Authenticated | Book tickets atomically (`403` for own event, `400` if past/insufficient seats, `201`, `401`, `404`) |
| `GET` | `/api/v1/bookings` | Authenticated | Get authenticated user's bookings newest first with nested `event` (`200`, `401`) |
| `PATCH` | `/api/v1/bookings/:id/cancel` | Booking Owner | Cancel booking (`409` if already cancelled, `400` if event passed) and restore seats (`200`, `401`, `403`, `404`) |
