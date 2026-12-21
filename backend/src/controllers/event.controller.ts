import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { AuthRequest } from '../types/index.js';
import { Visibility } from '@prisma/client';
import { getParam, getQueryParam } from '../utils/params.js';
import { sanitizeEntity, sanitizeList } from '../utils/sanitize.js';

export const eventSchema = z.object({
  campaignId: z.string().uuid(),
  title: z.string().min(1).max(150),
  dateInGame: z.string().optional().nullable(),
  realDate: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  importance: z.enum(['Low', 'Medium', 'High', 'Critical']).optional().nullable(),
  customProperties: z.array(z.object({
    id: z.string().optional(),
    key: z.string(),
    value: z.string(),
    isSecret: z.boolean().default(false)
  })).optional(),
  visibility: z.nativeEnum(Visibility).default(Visibility.PUBLIC_PLAYERS),
});

export const getEvents = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const campaignId = getQueryParam(req, 'campaignId');
    const isMaster = req.user?.role === 'MASTER' || req.user?.role === 'ADMIN';

    const events = await prisma.event.findMany({
      where: {
        deletedAt: null,
        ...(campaignId ? { campaignId } : {}),
        ...(!isMaster ? { visibility: Visibility.PUBLIC_PLAYERS } : {}),
      },
      orderBy: [{ realDate: 'desc' }, { createdAt: 'desc' }]
    });

    res.json({ events: sanitizeList(events, isMaster) });
  } catch (error) {
    next(error);
  }
};

export const getEventById = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, 'id');
    const isMaster = req.user?.role === 'MASTER' || req.user?.role === 'ADMIN';

    const event = await prisma.event.findFirst({
      where: { id, deletedAt: null },
    });

    if (!event) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }

    if (!isMaster && event.visibility === Visibility.PRIVATE_MASTER) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    res.json({ event: sanitizeEntity(event, isMaster) });
  } catch (error) {
    next(error);
  }
};

export const createEvent = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const data = req.body;
    const event = await prisma.event.create({
      data: {
        ...data,
        realDate: data.realDate ? new Date(data.realDate) : null,
      }
    });
    res.status(201).json({ event });
  } catch (error) {
    next(error);
  }
};

export const updateEvent = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, 'id');
    const data = req.body;

    const updated = await prisma.event.update({
      where: { id },
      data: {
        ...data,
        ...(data.realDate !== undefined ? { realDate: data.realDate ? new Date(data.realDate) : null } : {}),
      }
    });

    res.json({ event: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteEvent = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, 'id');
    await prisma.event.update({
      where: { id },
      data: { deletedAt: new Date() }
    });

    res.json({ message: 'Event deleted successfully' });
  } catch (error) {
    next(error);
  }
};
