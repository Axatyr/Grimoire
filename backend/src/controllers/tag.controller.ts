import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { AuthRequest } from '../types/index.js';
import { getParam, getQueryParam } from '../utils/params.js';

export const tagSchema = z.object({
  campaignId: z.string().uuid(),
  name: z.string().min(1).max(60).transform(v => v.trim()),
});

export const getTags = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const campaignId = getQueryParam(req, 'campaignId');

    const tags = await prisma.tag.findMany({
      where: campaignId ? { campaignId } : {},
      orderBy: { name: 'asc' }
    });

    res.json({ tags });
  } catch (error) {
    next(error);
  }
};

export const createTag = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { campaignId, name } = req.body;

    const tag = await prisma.tag.upsert({
      where: {
        campaignId_name: { campaignId, name }
      },
      update: {},
      create: { campaignId, name }
    });

    res.status(201).json({ tag });
  } catch (error) {
    next(error);
  }
};

export const deleteTag = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, 'id');
    await prisma.tag.delete({
      where: { id }
    });

    res.json({ message: 'Tag deleted successfully' });
  } catch (error) {
    next(error);
  }
};
