import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import { idParamSchema } from '../../utils/validation';
import * as eventController from './event.controller';
import {
  createEventSchema,
  listEventsQuerySchema,
  updateEventSchema,
} from './event.validation';

const eventRouter = Router();

eventRouter.post(
  '/',
  authenticate,
  authorize('organizer'),
  validate({ body: createEventSchema }),
  eventController.createEvent
);

eventRouter.get(
  '/',
  validate({ query: listEventsQuerySchema }),
  eventController.getAllEvents
);

eventRouter.get(
  '/:id',
  validate({ params: idParamSchema }),
  eventController.getEventById
);

eventRouter.patch(
  '/:id',
  authenticate,
  validate({ params: idParamSchema, body: updateEventSchema }),
  eventController.updateEvent
);

eventRouter.delete(
  '/:id',
  authenticate,
  validate({ params: idParamSchema }),
  eventController.deleteEvent
);

export default eventRouter;
