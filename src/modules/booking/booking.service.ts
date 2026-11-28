import { withTransaction } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { findEventForUpdate } from '../event/event.repository';
import {
  BookingRecord,
  cancelBookingById,
  decrementEventSeats,
  findBookingForUpdate,
  findBookingsByAttendeeId,
  incrementEventSeats,
  insertBooking,
  UserBookingItem,
} from './booking.repository';
import { CreateBookingInput } from './booking.validation';

export const createBooking = async (
  input: CreateBookingInput,
  userId: number
): Promise<BookingRecord> => {
  return withTransaction(async (client) => {
    const event = await findEventForUpdate(client, input.event_id);
    if (!event) {
      throw new AppError(404, 'Event not found');
    }

    if (event.organizer_id === userId) {
      throw new AppError(
        403,
        'Organizers cannot book tickets for their own events'
      );
    }

    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(
        400,
        'Cannot book tickets for an event that has already passed'
      );
    }

    if (event.available_seats < input.tickets_booked) {
      throw new AppError(400, 'Insufficient available seats for this event');
    }

    // Calculate in integer cents to avoid floating-point rounding drift.
    const unitPriceInCents = Math.round(Number(event.price) * 100);
    const totalPrice = ((unitPriceInCents * input.tickets_booked) / 100).toFixed(2);

    await decrementEventSeats(client, event.id, input.tickets_booked);

    return insertBooking(client, {
      event_id: event.id,
      attendee_id: userId,
      tickets_booked: input.tickets_booked,
      total_price: totalPrice,
    });
  });
};

export const getUserBookings = async (
  userId: number
): Promise<UserBookingItem[]> => {
  return findBookingsByAttendeeId(userId);
};

export const cancelBooking = async (
  bookingId: number,
  userId: number
): Promise<BookingRecord> => {
  return withTransaction(async (client) => {
    const booking = await findBookingForUpdate(client, bookingId);
    if (!booking) {
      throw new AppError(404, 'Booking not found');
    }

    if (booking.attendee_id !== userId) {
      throw new AppError(
        403,
        'Forbidden: You can only cancel your own bookings'
      );
    }

    if (booking.status === 'cancelled') {
      throw new AppError(409, 'Booking is already cancelled');
    }

    const event = await findEventForUpdate(client, booking.event_id);
    if (!event) {
      throw new AppError(404, 'Event not found');
    }

    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(
        400,
        'Cannot cancel booking for an event that has already passed'
      );
    }

    const updatedBooking = await cancelBookingById(client, booking.id);
    await incrementEventSeats(client, booking.event_id, booking.tickets_booked);

    return updatedBooking;
  });
};
