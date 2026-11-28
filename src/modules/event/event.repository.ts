import { PoolClient } from 'pg';
import { query } from '../../config/db';

export interface EventRecord {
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

export interface EventWithOrganizer extends EventRecord {
  organizer: {
    id: number;
    name: string;
    email: string;
  };
}

interface EventWithOrganizerRow extends EventRecord {
  organizer_user_id: number;
  organizer_name: string;
  organizer_email: string;
}

const EVENT_COLUMNS = `
  id, title, description, category, date, location,
  total_seats, available_seats, price, organizer_id,
  created_at, updated_at
`;

export const insertEvent = async (data: {
  title: string;
  description: string;
  category: string;
  date: string;
  location: string;
  total_seats: number;
  price: number;
  organizer_id: number;
}): Promise<EventRecord> => {
  const result = await query<EventRecord>(
    `INSERT INTO events (
       title, description, category, date, location,
       total_seats, available_seats, price, organizer_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${EVENT_COLUMNS}`,
    [
      data.title,
      data.description,
      data.category,
      data.date,
      data.location,
      data.total_seats,
      data.price.toFixed(2),
      data.organizer_id,
    ]
  );
  return result.rows[0];
};

export const findAllEvents = async (search?: string): Promise<EventRecord[]> => {
  const trimmedSearch = search?.trim();
  if (trimmedSearch) {
    const result = await query<EventRecord>(
      `SELECT ${EVENT_COLUMNS}
       FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC, id DESC`,
      [`%${trimmedSearch}%`]
    );
    return result.rows;
  }

  const result = await query<EventRecord>(
    `SELECT ${EVENT_COLUMNS}
     FROM events
     ORDER BY created_at DESC, id DESC`
  );
  return result.rows;
};

export const findEventByIdWithOrganizer = async (
  eventId: number
): Promise<EventWithOrganizer | null> => {
  const result = await query<EventWithOrganizerRow>(
    `SELECT
       e.id, e.title, e.description, e.category, e.date, e.location,
       e.total_seats, e.available_seats, e.price, e.organizer_id,
       e.created_at, e.updated_at,
       u.id AS organizer_user_id,
       u.name AS organizer_name,
       u.email AS organizer_email
     FROM events e
     INNER JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [eventId]
  );

  const row = result.rows[0];
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    date: row.date,
    location: row.location,
    total_seats: row.total_seats,
    available_seats: row.available_seats,
    price: row.price,
    organizer_id: row.organizer_id,
    organizer: {
      id: row.organizer_user_id,
      name: row.organizer_name,
      email: row.organizer_email,
    },
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
};

export const findEventForUpdate = async (
  client: PoolClient,
  eventId: number
): Promise<EventRecord | null> => {
  const result = await client.query<EventRecord>(
    `SELECT ${EVENT_COLUMNS}
     FROM events
     WHERE id = $1
     FOR UPDATE`,
    [eventId]
  );
  return result.rows[0] ?? null;
};

export const countConfirmedTicketsSold = async (
  client: PoolClient,
  eventId: number
): Promise<number> => {
  const result = await client.query<{ sold: number }>(
    `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
     FROM bookings
     WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId]
  );
  return result.rows[0]?.sold ?? 0;
};

export const hasConfirmedBookings = async (
  client: PoolClient,
  eventId: number
): Promise<boolean> => {
  const result = await client.query(
    `SELECT 1
     FROM bookings
     WHERE event_id = $1 AND status = 'confirmed'
     LIMIT 1`,
    [eventId]
  );
  return (result.rowCount ?? 0) > 0;
};

export const updateEventById = async (
  client: PoolClient,
  eventId: number,
  fields: Record<string, unknown>
): Promise<EventRecord> => {
  const entries = Object.entries(fields);
  const setClauses = entries.map(
    ([column], index) => `${column} = $${index + 1}`
  );
  setClauses.push('updated_at = NOW()');

  const values = entries.map(([, value]) => value);
  values.push(eventId);

  const result = await client.query<EventRecord>(
    `UPDATE events
     SET ${setClauses.join(', ')}
     WHERE id = $${values.length}
     RETURNING ${EVENT_COLUMNS}`,
    values
  );

  return result.rows[0];
};

export const deleteEventById = async (
  client: PoolClient,
  eventId: number
): Promise<void> => {
  await client.query('DELETE FROM events WHERE id = $1', [eventId]);
};
