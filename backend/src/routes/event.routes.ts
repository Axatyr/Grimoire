import { Router } from 'express';
import {
  getEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
  eventSchema
} from '../controllers/event.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

export const eventRouter = Router();

eventRouter.use(authenticate);

eventRouter.get('/', getEvents);
eventRouter.post('/', validate(eventSchema), createEvent);
eventRouter.get('/:id', getEventById);
eventRouter.put('/:id', updateEvent);
eventRouter.delete('/:id', deleteEvent);
