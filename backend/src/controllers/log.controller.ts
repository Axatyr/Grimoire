import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { AuthRequest } from '../types/index.js';
import { getParam, getQueryParam } from '../utils/params.js';

export const logSchema = z.object({
  campaignId: z.string().uuid(),
  title: z.string().min(1).max(150),
  content: z.string().min(1),
  sessionDate: z.string().optional().nullable(),
});

export const getLogs = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const campaignId = getQueryParam(req, 'campaignId');

    const logs = await prisma.log.findMany({
      where: {
        deletedAt: null,
        ...(campaignId ? { campaignId } : {}),
      },
      include: {
        author: { select: { id: true, username: true, avatarUrl: true } }
      },
      orderBy: [{ sessionDate: 'desc' }, { createdAt: 'desc' }]
    });

    res.json({ logs });
  } catch (error) {
    next(error);
  }
};

export const getLogById = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, 'id');
    const log = await prisma.log.findFirst({
      where: { id, deletedAt: null },
      include: {
        author: { select: { id: true, username: true, avatarUrl: true } }
      }
    });

    if (!log) {
      res.status(404).json({ error: 'Log not found' });
      return;
    }

    res.json({ log });
  } catch (error) {
    next(error);
  }
};

export const createLog = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const data = req.body;
    const authorId = req.user!.userId;

    const log = await prisma.log.create({
      data: {
        ...data,
        sessionDate: data.sessionDate ? new Date(data.sessionDate) : new Date(),
        authorId,
      },
      include: {
        author: { select: { id: true, username: true, avatarUrl: true } }
      }
    });

    res.status(201).json({ log });
  } catch (error) {
    next(error);
  }
};

export const updateLog = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, 'id');
    const data = req.body;

    const updated = await prisma.log.update({
      where: { id },
      data: {
        ...data,
        ...(data.sessionDate !== undefined ? { sessionDate: data.sessionDate ? new Date(data.sessionDate) : null } : {}),
      },
      include: {
        author: { select: { id: true, username: true, avatarUrl: true } }
      }
    });

    res.json({ log: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteLog = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, 'id');
    await prisma.log.update({
      where: { id },
      data: { deletedAt: new Date() }
    });

    res.json({ message: 'Log deleted successfully' });
  } catch (error) {
    next(error);
  }
};
