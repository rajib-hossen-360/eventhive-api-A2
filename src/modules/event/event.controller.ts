import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import * as eventService from './event.service';
import { CreateEventInput } from './event.validation';

export const createEvent = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const event = await eventService.createEvent(
    req.body as CreateEventInput,
    req.user!.id
  );
  return sendSuccess(res, 201, 'Event created successfully', event);
};

export const getAllEvents = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const search =
    typeof req.query.search === 'string' ? req.query.search : undefined;
  const events = await eventService.getAllEvents(search);
  return sendSuccess(res, 200, 'Events retrieved successfully', events);
};
