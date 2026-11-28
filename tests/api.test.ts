import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.PORT = '5000';
process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/eventhive_test';
process.env.JWT_SECRET = 'test_jwt_secret_for_eventhive_unit_tests';
process.env.JWT_EXPIRES_IN = '1d';

interface MockUser {
  id: number;
  name: string;
  email: string;
  password: string;
  role: 'attendee' | 'organizer';
  created_at: Date;
  updated_at: Date;
}

interface MockEvent {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

interface MockBooking {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: 'confirmed' | 'cancelled';
  created_at: Date;
  updated_at: Date;
}

const mockStore = {
  users: [] as MockUser[],
  events: [] as MockEvent[],
  bookings: [] as MockBooking[],
  seq: { users: 1, events: 1, bookings: 1 },
  clock: 1_700_000_000_000,
  nextDate(): Date {
    this.clock += 1000;
    return new Date(this.clock);
  },
  reset(): void {
    this.users = [];
    this.events = [];
    this.bookings = [];
    this.seq = { users: 1, events: 1, bookings: 1 };
    this.clock = 1_700_000_000_000;
  },
};

function executeSql(sql: string, params: unknown[] = []) {
  const normalized = sql.replace(/\s+/g, ' ').trim();

  if (normalized.startsWith('SELECT id, name, email, password, role, created_at, updated_at FROM users WHERE email = $1')) {
    const email = String(params[0]);
    const row = mockStore.users.find((u) => u.email === email);
    return { rows: row ? [{ ...row }] : [], rowCount: row ? 1 : 0 };
  }

  if (normalized.startsWith('INSERT INTO users')) {
    const [name, email, password, role] = params as [string, string, string, 'attendee' | 'organizer'];
    if (mockStore.users.some((u) => u.email === email)) {
      const err = new Error('duplicate key') as Error & { code: string };
      err.code = '23505';
      throw err;
    }
    const now = mockStore.nextDate();
    const user: MockUser = {
      id: mockStore.seq.users++,
      name,
      email,
      password,
      role,
      created_at: now,
      updated_at: now,
    };
    mockStore.users.push(user);
    const { password: _pwd, ...safe } = user;
    return { rows: [safe], rowCount: 1 };
  }

  if (normalized.startsWith('INSERT INTO events')) {
    const [title, description, category, date, location, total_seats, price, organizer_id] =
      params as [string, string, string, string, string, number, string, number];
    const now = mockStore.nextDate();
    const event: MockEvent = {
      id: mockStore.seq.events++,
      title,
      description,
      category,
      date: new Date(date),
      location,
      total_seats,
      available_seats: total_seats,
      price: Number(price).toFixed(2),
      organizer_id,
      created_at: now,
      updated_at: now,
    };
    mockStore.events.push(event);
    return { rows: [{ ...event }], rowCount: 1 };
  }

  if (normalized.includes('FROM events WHERE title ILIKE $1 OR description ILIKE $1')) {
    const pattern = String(params[0]).replace(/^%|%$/g, '').toLowerCase();
    const rows = mockStore.events
      .filter(
        (e) =>
          e.title.toLowerCase().includes(pattern) ||
          e.description.toLowerCase().includes(pattern)
      )
      .sort((a, b) => b.created_at.getTime() - a.created_at.getTime() || b.id - a.id)
      .map((e) => ({ ...e }));
    return { rows, rowCount: rows.length };
  }

  if (normalized.includes('FROM events ORDER BY created_at DESC, id DESC')) {
    const rows = [...mockStore.events]
      .sort((a, b) => b.created_at.getTime() - a.created_at.getTime() || b.id - a.id)
      .map((e) => ({ ...e }));
    return { rows, rowCount: rows.length };
  }

  if (normalized.includes('INNER JOIN users u ON u.id = e.organizer_id WHERE e.id = $1')) {
    const eventId = Number(params[0]);
    const event = mockStore.events.find((e) => e.id === eventId);
    if (!event) {
      return { rows: [], rowCount: 0 };
    }
    const organizer = mockStore.users.find((u) => u.id === event.organizer_id)!;
    return {
      rows: [
        {
          ...event,
          organizer_user_id: organizer.id,
          organizer_name: organizer.name,
          organizer_email: organizer.email,
        },
      ],
      rowCount: 1,
    };
  }

  if (normalized.includes('FROM events WHERE id = $1 FOR UPDATE')) {
    const eventId = Number(params[0]);
    const event = mockStore.events.find((e) => e.id === eventId);
    return { rows: event ? [{ ...event }] : [], rowCount: event ? 1 : 0 };
  }

  if (normalized.includes("SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold FROM bookings WHERE event_id = $1 AND status = 'confirmed'")) {
    const eventId = Number(params[0]);
    const sold = mockStore.bookings
      .filter((b) => b.event_id === eventId && b.status === 'confirmed')
      .reduce((sum, b) => sum + b.tickets_booked, 0);
    return { rows: [{ sold }], rowCount: 1 };
  }

  if (normalized.includes("SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1")) {
    const eventId = Number(params[0]);
    const exists = mockStore.bookings.some(
      (b) => b.event_id === eventId && b.status === 'confirmed'
    );
    return { rows: exists ? [{ '?column?': 1 }] : [], rowCount: exists ? 1 : 0 };
  }

  if (normalized.startsWith('UPDATE events SET available_seats = available_seats - $1')) {
    const [tickets, eventId] = params as [number, number];
    const event = mockStore.events.find((e) => e.id === eventId)!;
    event.available_seats -= tickets;
    event.updated_at = mockStore.nextDate();
    return { rows: [], rowCount: 1 };
  }

  if (normalized.startsWith('UPDATE events SET available_seats = available_seats + $1')) {
    const [tickets, eventId] = params as [number, number];
    const event = mockStore.events.find((e) => e.id === eventId)!;
    event.available_seats += tickets;
    event.updated_at = mockStore.nextDate();
    return { rows: [], rowCount: 1 };
  }

  if (normalized.startsWith('UPDATE events SET ')) {
    const eventId = Number(params[params.length - 1]);
    const event = mockStore.events.find((e) => e.id === eventId)!;
    const setSection = normalized.slice('UPDATE events SET '.length, normalized.indexOf(' WHERE '));
    const assignments = setSection.split(',').map((part) => part.trim());
    assignments.forEach((assignment) => {
      if (assignment === 'updated_at = NOW()') {
        event.updated_at = mockStore.nextDate();
        return;
      }
      const [col, placeholder] = assignment.split('=').map((s) => s.trim());
      const paramIndex = Number(placeholder.slice(1)) - 1;
      const value = params[paramIndex];
      if (col === 'date') {
        event.date = new Date(String(value));
      } else {
        (event as unknown as Record<string, unknown>)[col] = value;
      }
    });
    return { rows: [{ ...event }], rowCount: 1 };
  }

  if (normalized === 'DELETE FROM events WHERE id = $1') {
    const eventId = Number(params[0]);
    mockStore.events = mockStore.events.filter((e) => e.id !== eventId);
    mockStore.bookings = mockStore.bookings.filter((b) => b.event_id !== eventId);
    return { rows: [], rowCount: 1 };
  }

  if (normalized.startsWith('INSERT INTO bookings')) {
    const [event_id, attendee_id, tickets_booked, total_price] = params as [
      number,
      number,
      number,
      string,
    ];
    const now = mockStore.nextDate();
    const booking: MockBooking = {
      id: mockStore.seq.bookings++,
      event_id,
      attendee_id,
      tickets_booked,
      total_price,
      status: 'confirmed',
      created_at: now,
      updated_at: now,
    };
    mockStore.bookings.push(booking);
    return { rows: [{ ...booking }], rowCount: 1 };
  }

  if (normalized.includes('FROM bookings b INNER JOIN events e ON e.id = b.event_id WHERE b.attendee_id = $1')) {
    const attendeeId = Number(params[0]);
    const rows = mockStore.bookings
      .filter((b) => b.attendee_id === attendeeId)
      .sort((a, b) => b.created_at.getTime() - a.created_at.getTime() || b.id - a.id)
      .map((b) => {
        const event = mockStore.events.find((e) => e.id === b.event_id)!;
        return {
          id: b.id,
          tickets_booked: b.tickets_booked,
          total_price: b.total_price,
          status: b.status,
          created_at: b.created_at,
          event_id: event.id,
          event_title: event.title,
          event_date: event.date,
          event_location: event.location,
        };
      });
    return { rows, rowCount: rows.length };
  }

  if (normalized.includes('FROM bookings WHERE id = $1 FOR UPDATE')) {
    const bookingId = Number(params[0]);
    const booking = mockStore.bookings.find((b) => b.id === bookingId);
    return { rows: booking ? [{ ...booking }] : [], rowCount: booking ? 1 : 0 };
  }

  if (normalized.startsWith("UPDATE bookings SET status = 'cancelled'")) {
    const bookingId = Number(params[0]);
    const booking = mockStore.bookings.find((b) => b.id === bookingId)!;
    booking.status = 'cancelled';
    booking.updated_at = mockStore.nextDate();
    return { rows: [{ ...booking }], rowCount: 1 };
  }

  throw new Error(`Unhandled mock SQL: ${normalized}`);
}

vi.mock('../src/config/db', () => ({
  pool: {
    query: vi.fn((sql: string, params?: unknown[]) => Promise.resolve(executeSql(sql, params))),
    end: vi.fn(),
    on: vi.fn(),
  },
  query: vi.fn((sql: string, params?: unknown[]) => Promise.resolve(executeSql(sql, params))),
  withTransaction: vi.fn(async (callback: (client: unknown) => Promise<unknown>) => {
    const snapshot = {
      users: mockStore.users.map((u) => ({ ...u })),
      events: mockStore.events.map((e) => ({ ...e })),
      bookings: mockStore.bookings.map((b) => ({ ...b })),
      seq: { ...mockStore.seq },
    };
    const fakeClient = {
      query: vi.fn((sql: string, params?: unknown[]) => Promise.resolve(executeSql(sql, params))),
    };
    try {
      return await callback(fakeClient);
    } catch (error) {
      mockStore.users = snapshot.users;
      mockStore.events = snapshot.events;
      mockStore.bookings = snapshot.bookings;
      mockStore.seq = snapshot.seq;
      throw error;
    }
  }),
}));

let app: typeof import('../src/app').default;

beforeAll(async () => {
  app = (await import('../src/app')).default;
});

beforeEach(() => {
  mockStore.reset();
});

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

async function signupAndLogin(user: {
  name: string;
  email: string;
  password: string;
  role?: 'attendee' | 'organizer';
}) {
  const signupRes = await request(app).post('/api/v1/auth/signup').send(user);
  const loginRes = await request(app).post('/api/v1/auth/login').send({
    email: user.email,
    password: user.password,
  });
  return {
    signupRes,
    loginRes,
    token: loginRes.body.data.token as string,
    userId: loginRes.body.data.user.id as number,
  };
}

describe('EventHive API End-to-End Spec Verification', () => {
  it('handles health check and unknown routes cleanly', async () => {
    const health = await request(app).get('/');
    expect(health.status).toBe(200);
    expect(health.body.success).toBe(true);

    const notFound = await request(app).get('/api/v1/nonexistent');
    expect(notFound.status).toBe(404);
    expect(notFound.body).toEqual({
      success: false,
      message: 'Route not found',
    });
  });

  it('rejects malformed JSON with 400', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  describe('Auth Module', () => {
    it('registers attendee by default, prevents duplicate email, and omits password', async () => {
      const res = await request(app).post('/api/v1/auth/signup').send({
        name: 'John Doe',
        email: 'john@eventhive.com',
        password: 'password123',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('User registered successfully');
      expect(res.body.data).toMatchObject({
        id: 1,
        name: 'John Doe',
        email: 'john@eventhive.com',
        role: 'attendee',
      });
      expect(res.body.data.password).toBeUndefined();
      expect(res.body.data.created_at).toBeDefined();
      expect(res.body.data.updated_at).toBeDefined();

      const dup = await request(app).post('/api/v1/auth/signup').send({
        name: 'John Again',
        email: 'john@eventhive.com',
        password: 'password123',
      });
      expect(dup.status).toBe(409);
      expect(dup.body.success).toBe(false);
    });

    it('rejects invalid signup roles and returns uniform 401 on bad login', async () => {
      const invalidRole = await request(app).post('/api/v1/auth/signup').send({
        name: 'Admin Attempt',
        email: 'admin@eventhive.com',
        password: 'password123',
        role: 'admin',
      });
      expect(invalidRole.status).toBe(400);
      expect(invalidRole.body.errors).toBeDefined();

      await request(app).post('/api/v1/auth/signup').send({
        name: 'Sarah Connor',
        email: 'sarah@eventhive.com',
        password: 'securePassword123',
        role: 'organizer',
      });

      const wrongEmail = await request(app).post('/api/v1/auth/login').send({
        email: 'nobody@eventhive.com',
        password: 'securePassword123',
      });
      const wrongPass = await request(app).post('/api/v1/auth/login').send({
        email: 'sarah@eventhive.com',
        password: 'wrongPassword',
      });

      expect(wrongEmail.status).toBe(401);
      expect(wrongPass.status).toBe(401);
      expect(wrongEmail.body.message).toBe(wrongPass.body.message);
    });
  });

  describe('Events Module', () => {
    it('supports Authorization with and without Bearer prefix and enforces organizer RBAC', async () => {
      const organizer = await signupAndLogin({
        name: 'Sarah Connor',
        email: 'sarah@eventhive.com',
        password: 'securePassword123',
        role: 'organizer',
      });
      const attendee = await signupAndLogin({
        name: 'Kyle Reese',
        email: 'kyle@eventhive.com',
        password: 'securePassword123',
        role: 'attendee',
      });

      const noAuth = await request(app).post('/api/v1/events').send({});
      expect(noAuth.status).toBe(401);

      const attendeeCreate = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${attendee.token}`)
        .send({
          title: 'Unauthorized Event',
          description: 'Desc',
          category: 'tech',
          date: futureDate,
          location: 'Dhaka',
          total_seats: 20,
          price: 100,
        });
      expect(attendeeCreate.status).toBe(403);

      // Raw token without Bearer prefix must also work
      const created = await request(app)
        .post('/api/v1/events')
        .set('Authorization', organizer.token)
        .send({
          title: 'TypeScript Advanced Architecture',
          description: 'Deep dive into enterprise TS patterns and modular design.',
          category: 'tech',
          date: futureDate,
          location: 'Dhaka Tech Hub',
          total_seats: 50,
          price: 1500,
        });

      expect(created.status).toBe(201);
      expect(created.body).toMatchObject({
        success: true,
        message: 'Event created successfully',
        data: {
          id: 1,
          title: 'TypeScript Advanced Architecture',
          total_seats: 50,
          available_seats: 50,
          price: '1500.00',
          organizer_id: organizer.userId,
        },
      });
    });

    it('lists, searches, fetches single event with organizer, and checks 404 before 403', async () => {
      const org1 = await signupAndLogin({
        name: 'Org One',
        email: 'org1@eventhive.com',
        password: 'password123',
        role: 'organizer',
      });
      const org2 = await signupAndLogin({
        name: 'Org Two',
        email: 'org2@eventhive.com',
        password: 'password123',
        role: 'organizer',
      });

      await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${org1.token}`)
        .send({
          title: 'TypeScript Workshop',
          description: 'Learn strict TS',
          category: 'tech',
          date: futureDate,
          location: 'Dhaka',
          total_seats: 30,
          price: 500,
        });

      await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${org1.token}`)
        .send({
          title: 'Jazz Night',
          description: 'Live music session',
          category: 'music',
          date: futureDate,
          location: 'Chattogram',
          total_seats: 100,
          price: 800,
        });

      const allEvents = await request(app).get('/api/v1/events');
      expect(allEvents.status).toBe(200);
      expect(allEvents.body.data).toHaveLength(2);
      expect(allEvents.body.data[0].title).toBe('Jazz Night');

      const searchEvents = await request(app).get('/api/v1/events?search=strict');
      expect(searchEvents.status).toBe(200);
      expect(searchEvents.body.data).toHaveLength(1);
      expect(searchEvents.body.data[0].title).toBe('TypeScript Workshop');

      const emptySearch = await request(app).get('/api/v1/events?search=nonexistent');
      expect(emptySearch.status).toBe(200);
      expect(emptySearch.body.data).toEqual([]);

      const single = await request(app).get('/api/v1/events/1');
      expect(single.status).toBe(200);
      expect(single.body.data.organizer).toEqual({
        id: org1.userId,
        name: 'Org One',
        email: 'org1@eventhive.com',
      });

      const badId = await request(app).get('/api/v1/events/abc');
      expect(badId.status).toBe(400);

      // 404 before 403 on non-existent resource even for another user
      const missingPatch = await request(app)
        .patch('/api/v1/events/999')
        .set('Authorization', `Bearer ${org2.token}`)
        .send({ title: 'Updated' });
      expect(missingPatch.status).toBe(404);

      const forbiddenPatch = await request(app)
        .patch('/api/v1/events/1')
        .set('Authorization', `Bearer ${org2.token}`)
        .send({ title: 'Hijack' });
      expect(forbiddenPatch.status).toBe(403);
    });

    it('recalculates available_seats on total_seats update and handles delete rules', async () => {
      const organizer = await signupAndLogin({
        name: 'Sarah',
        email: 'sarah@eventhive.com',
        password: 'password123',
        role: 'organizer',
      });
      const attendee = await signupAndLogin({
        name: 'Bob',
        email: 'bob@eventhive.com',
        password: 'password123',
        role: 'attendee',
      });

      const created = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Node Conf',
          description: 'Backend conference',
          category: 'tech',
          date: futureDate,
          location: 'Dhaka',
          total_seats: 50,
          price: 1000,
        });
      const eventId = created.body.data.id;

      // Book 10 seats
      const bookingRes = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${attendee.token}`)
        .send({ event_id: eventId, tickets_booked: 10 });
      expect(bookingRes.status).toBe(201);

      // Empty update body -> 400
      const emptyUpdate = await request(app)
        .patch(`/api/v1/events/${eventId}`)
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({});
      expect(emptyUpdate.status).toBe(400);

      // Lower total_seats below 10 sold -> 400
      const tooLow = await request(app)
        .patch(`/api/v1/events/${eventId}`)
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({ total_seats: 5 });
      expect(tooLow.status).toBe(400);

      // Increase total_seats to 60 -> available_seats = 60 - 10 = 50
      const validUpdate = await request(app)
        .patch(`/api/v1/events/${eventId}`)
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({ title: 'Node Conf 2026', total_seats: 60 });
      expect(validUpdate.status).toBe(200);
      expect(validUpdate.body.data.available_seats).toBe(50);

      // Cannot delete with confirmed booking -> 400
      const blockedDelete = await request(app)
        .delete(`/api/v1/events/${eventId}`)
        .set('Authorization', `Bearer ${organizer.token}`);
      expect(blockedDelete.status).toBe(400);

      // Cancel booking -> now delete should succeed & cascade cancelled booking
      await request(app)
        .patch(`/api/v1/bookings/${bookingRes.body.data.id}/cancel`)
        .set('Authorization', `Bearer ${attendee.token}`);

      const deleteOk = await request(app)
        .delete(`/api/v1/events/${eventId}`)
        .set('Authorization', `Bearer ${organizer.token}`);
      expect(deleteOk.status).toBe(200);
      expect(deleteOk.body).toEqual({
        success: true,
        message: 'Event deleted successfully',
        data: null,
      });
    });
  });

  describe('Bookings Module', () => {
    it('handles booking, self-booking prevention, past events, listing, and cancellation', async () => {
      const organizer = await signupAndLogin({
        name: 'Sarah',
        email: 'sarah@eventhive.com',
        password: 'password123',
        role: 'organizer',
      });
      const attendee = await signupAndLogin({
        name: 'Alice',
        email: 'alice@eventhive.com',
        password: 'password123',
        role: 'attendee',
      });
      const otherAttendee = await signupAndLogin({
        name: 'Eve',
        email: 'eve@eventhive.com',
        password: 'password123',
        role: 'attendee',
      });

      const futureEvt = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'TypeScript Masterclass',
          description: 'Masterclass',
          category: 'tech',
          date: futureDate,
          location: 'Dhaka Tech Hub',
          total_seats: 5,
          price: 1500,
        });
      const futureId = futureEvt.body.data.id;

      const pastEvt = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({
          title: 'Old Event',
          description: 'Already ended',
          category: 'tech',
          date: pastDate,
          location: 'Dhaka',
          total_seats: 10,
          price: 500,
        });
      const pastId = pastEvt.body.data.id;

      // Organizer booking own event -> 403
      const selfBook = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${organizer.token}`)
        .send({ event_id: futureId, tickets_booked: 1 });
      expect(selfBook.status).toBe(403);

      // Past event -> 400
      const pastBook = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${attendee.token}`)
        .send({ event_id: pastId, tickets_booked: 1 });
      expect(pastBook.status).toBe(400);

      // Too many seats -> 400
      const overBook = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${attendee.token}`)
        .send({ event_id: futureId, tickets_booked: 6 });
      expect(overBook.status).toBe(400);

      // Valid booking -> 201
      const booked = await request(app)
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${attendee.token}`)
        .send({ event_id: futureId, tickets_booked: 2 });
      expect(booked.status).toBe(201);
      expect(booked.body).toMatchObject({
        success: true,
        message: 'Tickets booked successfully',
        data: {
          event_id: futureId,
          attendee_id: attendee.userId,
          tickets_booked: 2,
          total_price: '3000.00',
          status: 'confirmed',
        },
      });
      const bookingId = booked.body.data.id;

      // List bookings -> 200 with nested event object
      const list = await request(app)
        .get('/api/v1/bookings')
        .set('Authorization', `Bearer ${attendee.token}`);
      expect(list.status).toBe(200);
      expect(list.body.data).toHaveLength(1);
      expect(list.body.data[0]).toMatchObject({
        id: bookingId,
        event: {
          id: futureId,
          title: 'TypeScript Masterclass',
          location: 'Dhaka Tech Hub',
        },
        tickets_booked: 2,
        total_price: '3000.00',
        status: 'confirmed',
      });

      // Other attendee cannot cancel -> 403
      const forbiddenCancel = await request(app)
        .patch(`/api/v1/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${otherAttendee.token}`);
      expect(forbiddenCancel.status).toBe(403);

      // Non-existent booking -> 404
      const missingCancel = await request(app)
        .patch('/api/v1/bookings/999/cancel')
        .set('Authorization', `Bearer ${attendee.token}`);
      expect(missingCancel.status).toBe(404);

      // Owner cancels -> 200 and seats restored
      const cancelOk = await request(app)
        .patch(`/api/v1/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${attendee.token}`);
      expect(cancelOk.status).toBe(200);
      expect(cancelOk.body.data.status).toBe('cancelled');

      const eventAfterCancel = await request(app).get(`/api/v1/events/${futureId}`);
      expect(eventAfterCancel.body.data.available_seats).toBe(5);

      // Cancel again -> 409 Conflict
      const doubleCancel = await request(app)
        .patch(`/api/v1/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${attendee.token}`);
      expect(doubleCancel.status).toBe(409);
    });
  });
});
