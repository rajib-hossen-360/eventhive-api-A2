import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import { parseIdParam } from '../../utils/validation';
import * as eventService from './event.service';
import { CreateEventInput, UpdateEventInput } from './event.validation';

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

export const getEventById = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const eventId = parseIdParam(req.params.id);
  const event = await eventService.getEventById(eventId);
  return sendSuccess(res, 200, 'Event retrieved successfully', event);
};

export const updateEvent = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const eventId = parseIdParam(req.params.id);
  const updatedEvent = await eventService.updateEvent(
    eventId,
    req.body as UpdateEventInput,
    req.user!
  );
  return sendSuccess(res, 200, 'Event updated successfully', updatedEvent);
};

export const deleteEvent = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const eventId = parseIdParam(req.params.id);
  await eventService.deleteEvent(eventId, req.user!);
  return sendSuccess(res, 200, 'Event deleted successfully', null);
};
