import { Router } from 'express';
import {
  getTags,
  createTag,
  deleteTag,
  tagSchema
} from '../controllers/tag.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

export const tagRouter = Router();

tagRouter.use(authenticate);

tagRouter.get('/', getTags);
tagRouter.post('/', validate(tagSchema), createTag);
tagRouter.delete('/:id', deleteTag);
