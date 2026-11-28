import {
  EventRecord,
  findAllEvents,
  insertEvent,
} from './event.repository';
import { CreateEventInput } from './event.validation';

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
