import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import * as eventController from './event.controller';
import {
  createEventSchema,
  listEventsQuerySchema,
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

export default eventRouter;
