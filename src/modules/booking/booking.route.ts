import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { idParamSchema } from '../../utils/validation';
import * as bookingController from './booking.controller';
import { createBookingSchema } from './booking.validation';

const bookingRouter = Router();

bookingRouter.post(
  '/',
  authenticate,
  validate({ body: createBookingSchema }),
  bookingController.createBooking
);

bookingRouter.get('/', authenticate, bookingController.getUserBookings);

bookingRouter.patch(
  '/:id/cancel',
  authenticate,
  validate({ params: idParamSchema }),
  bookingController.cancelBooking
);

export default bookingRouter;
