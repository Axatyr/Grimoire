import { Router } from 'express';
import {
  getLogs,
  getLogById,
  createLog,
  updateLog,
  deleteLog,
  logSchema
} from '../controllers/log.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

export const logRouter = Router();

logRouter.use(authenticate);

logRouter.get('/', getLogs);
logRouter.post('/', validate(logSchema), createLog);
logRouter.get('/:id', getLogById);
logRouter.put('/:id', updateLog);
logRouter.delete('/:id', deleteLog);
