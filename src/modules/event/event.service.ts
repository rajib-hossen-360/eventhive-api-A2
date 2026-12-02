import { withTransaction } from '../../config/db';
import { JwtUserPayload } from '../../types/express';
import { AppError } from '../../utils/AppError';
import {
  countConfirmedTicketsSold,
  deleteEventById,
  EventRecord,
  EventWithOrganizer,
  findAllEvents,
  findEventByIdWithOrganizer,
  findEventForUpdate,
  hasConfirmedBookings,
  insertEvent,
  updateEventById,
} from './event.repository';
import { CreateEventInput, updateEventSchema } from './event.validation';

export const createEvent = async (
  input: CreateEventInput,
  organizerId: number
): Promise<EventRecord> => {
  return insertEvent({
    ...input,
    organizer_id: organizerId,
  });
};

export const getAllEvents = async (search?: string): Promise<EventRecord[]> => {
  return findAllEvents(search);
};

export const getEventById = async (
  eventId: number
): Promise<EventWithOrganizer> => {
  const event = await findEventByIdWithOrganizer(eventId);
  if (!event) {
    throw new AppError(404, 'Event not found');
  }
  return event;
};

export const updateEvent = async (
  eventId: number,
  rawBody: unknown,
  user: JwtUserPayload
): Promise<EventRecord> => {
  return withTransaction(async (client) => {
    const existing = await findEventForUpdate(client, eventId);
    if (!existing) {
      throw new AppError(404, 'Event not found');
    }

    if (user.role !== 'organizer' || existing.organizer_id !== user.id) {
      throw new AppError(
        403,
        'Forbidden: You are not authorized to update this event'
      );
    }

    const input = updateEventSchema.parse(rawBody ?? {});

    const fieldsToUpdate: Record<string, unknown> = {};

    if (input.title !== undefined) {
      fieldsToUpdate.title = input.title;
    }
    if (input.description !== undefined) {
      fieldsToUpdate.description = input.description;
    }
    if (input.category !== undefined) {
      fieldsToUpdate.category = input.category;
    }
    if (input.date !== undefined) {
      fieldsToUpdate.date = input.date;
    }
    if (input.location !== undefined) {
      fieldsToUpdate.location = input.location;
    }
    if (input.price !== undefined) {
      fieldsToUpdate.price = input.price.toFixed(2);
    }
    if (input.total_seats !== undefined) {
      const confirmedSold = await countConfirmedTicketsSold(client, eventId);
      const newAvailableSeats = input.total_seats - confirmedSold;
      if (newAvailableSeats < 0) {
        throw new AppError(
          400,
          'total_seats cannot be lower than confirmed tickets already sold'
        );
      }
      fieldsToUpdate.total_seats = input.total_seats;
      fieldsToUpdate.available_seats = newAvailableSeats;
    }

    return updateEventById(client, eventId, fieldsToUpdate);
  });
};

export const deleteEvent = async (
  eventId: number,
  user: JwtUserPayload
): Promise<void> => {
  return withTransaction(async (client) => {
    const existing = await findEventForUpdate(client, eventId);
    if (!existing) {
      throw new AppError(404, 'Event not found');
    }

    if (user.role !== 'organizer' || existing.organizer_id !== user.id) {
      throw new AppError(
        403,
        'Forbidden: You are not authorized to delete this event'
      );
    }

    const confirmedExists = await hasConfirmedBookings(client, eventId);
    if (confirmedExists) {
      throw new AppError(400, 'Cannot delete event with confirmed bookings');
    }

    await deleteEventById(client, eventId);
  });
};
