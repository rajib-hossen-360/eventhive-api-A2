import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import { parseIdParam } from '../../utils/validation';
import * as bookingService from './booking.service';
import { CreateBookingInput } from './booking.validation';

export const createBooking = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const booking = await bookingService.createBooking(
    req.body as CreateBookingInput,
    req.user!.id
  );
  return sendSuccess(res, 201, 'Tickets booked successfully', booking);
};

export const getUserBookings = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const bookings = await bookingService.getUserBookings(req.user!.id);
  return sendSuccess(res, 200, 'Bookings retrieved successfully', bookings);
};

export const cancelBooking = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const bookingId = parseIdParam(req.params.id);
  const cancelledBooking = await bookingService.cancelBooking(
    bookingId,
    req.user!.id
  );
  return sendSuccess(
    res,
    200,
    'Booking cancelled successfully',
    cancelledBooking
  );
};
