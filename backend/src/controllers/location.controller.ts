import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { AuthRequest } from '../types/index.js';
import { Prisma, Visibility } from '@prisma/client';
import { getParam, getQueryParam } from '../utils/params.js';
import { sanitizeEntity, sanitizeList } from '../utils/sanitize.js';

const locationLinkSchema = z.object({
  entityType: z.enum(['CHARACTER', 'MONSTER', 'ITEM']),
  entityId: z.string().uuid(),
});

const pointOfInterestSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1).max(120),
  description: z.string().optional().default(''),
});

export const locationSchema = z.object({
  campaignId: z.string().uuid(),
  name: z.string().min(1).max(100),
  description: z.string().optional().nullable(),
  parentId: z.string().uuid().optional().nullable(),
  mapImageUrl: z.string().optional().nullable(),
  pointsOfInterest: z.array(pointOfInterestSchema).optional().nullable(),
  customProperties: z.array(z.object({
    id: z.string().optional(),
    key: z.string(),
    value: z.string(),
    isSecret: z.boolean().default(false)
  })).optional(),
  visibility: z.nativeEnum(Visibility).default(Visibility.PUBLIC_PLAYERS),
  links: z.array(locationLinkSchema).optional(),
});

const updateLocationSchema = locationSchema.partial().omit({ campaignId: true });

const deduplicateLinks = (links: Array<{ entityType: 'CHARACTER' | 'MONSTER' | 'ITEM'; entityId: string }>) => {
  const seen = new Set<string>();
  return links.filter(l => {
    const key = `${l.entityType}:${l.entityId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const resolveEntityLinks = async (
  entityLinks: Array<{ id: string; entityType: string; entityId: string }>,
  isMaster: boolean
) => {
  if (!entityLinks || entityLinks.length === 0) {
    return { linkedCharacters: [], linkedMonsters: [], linkedItems: [] };
  }

  const charIds = entityLinks.filter(l => l.entityType === 'CHARACTER').map(l => l.entityId);
  const monsterIds = entityLinks.filter(l => l.entityType === 'MONSTER').map(l => l.entityId);
  const itemIds = entityLinks.filter(l => l.entityType === 'ITEM').map(l => l.entityId);

  const [characters, monsters, items] = await Promise.all([
    charIds.length > 0
      ? prisma.character.findMany({
          where: {
            id: { in: charIds },
            deletedAt: null,
            ...(!isMaster ? { visibility: Visibility.PUBLIC_PLAYERS } : {}),
          },
          select: {
            id: true,
            name: true,
            role: true,
            class: true,
            race: true,
            faction: true,
            level: true,
            isNpc: true,
            visibility: true,
            avatarUrl: true,
          },
          orderBy: { name: 'asc' },
        })
      : [],
    monsterIds.length > 0
      ? prisma.monster.findMany({
          where: {
            id: { in: monsterIds },
            deletedAt: null,
            ...(!isMaster ? { visibility: Visibility.PUBLIC_PLAYERS } : {}),
          },
          select: {
            id: true,
            name: true,
            cr: true,
            type: true,
            hp: true,
            ac: true,
            visibility: true,
            imageUrl: true,
          },
          orderBy: { name: 'asc' },
        })
      : [],
    itemIds.length > 0
      ? prisma.item.findMany({
          where: {
            id: { in: itemIds },
            deletedAt: null,
            ...(!isMaster ? { visibility: Visibility.PUBLIC_PLAYERS } : {}),
          },
          select: {
            id: true,
            name: true,
            type: true,
            rarity: true,
            value: true,
            visibility: true,
          },
          orderBy: { name: 'asc' },
        })
      : [],
  ]);

  return {
    linkedCharacters: sanitizeList(characters, isMaster),
    linkedMonsters: sanitizeList(monsters, isMaster),
    linkedItems: sanitizeList(items, isMaster),
  };
};

const baseLocationInclude = (isMaster: boolean) => ({
  parent: { select: { id: true, name: true, visibility: true } },
  children: {
    where: {
      deletedAt: null,
      ...(!isMaster ? { visibility: Visibility.PUBLIC_PLAYERS } : {}),
    },
    select: { id: true, name: true, visibility: true },
    orderBy: { name: 'asc' as const },
  },
  characters: {
    where: {
      deletedAt: null,
      ...(!isMaster ? { visibility: Visibility.PUBLIC_PLAYERS } : {}),
    },
    select: {
      id: true,
      name: true,
      role: true,
      class: true,
      race: true,
      faction: true,
      level: true,
      isNpc: true,
      visibility: true,
      avatarUrl: true,
    },
    orderBy: { name: 'asc' as const },
  },
  quests: {
    where: {
      deletedAt: null,
      ...(!isMaster ? { visibility: Visibility.PUBLIC_PLAYERS } : {}),
    },
    select: { id: true, title: true, objective: true, status: true, visibility: true },
    orderBy: { createdAt: 'desc' as const },
  },
  entityLinks: true,
});

const hydrateLocation = async (location: any, isMaster: boolean) => {
  const { linkedCharacters, linkedMonsters, linkedItems } = await resolveEntityLinks(
    location.entityLinks || [],
    isMaster
  );

  // Merge direct Character.locationId residents and explicit CHARACTER links without duplicates
  const seenCharIds = new Set<string>();
  const allCharacters = [...(location.characters || []), ...linkedCharacters].filter(c => {
    if (seenCharIds.has(c.id)) return false;
    seenCharIds.add(c.id);
    return true;
  });

  // Hide private parent reference from non-master users
  const visibleParent =
    location.parent && (!isMaster && location.parent.visibility === Visibility.PRIVATE_MASTER)
      ? null
      : location.parent;

  return sanitizeEntity(
    {
      ...location,
      parent: visibleParent,
      characters: sanitizeList(allCharacters, isMaster),
      linkedCharacters,
      linkedMonsters,
      linkedItems,
      quests: sanitizeList(location.quests || [], isMaster),
    },
    isMaster
  );
};

export const getLocations = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const campaignId = getQueryParam(req, 'campaignId');
    const isMaster = req.user?.role === 'MASTER' || req.user?.role === 'ADMIN';

    const locations = await prisma.location.findMany({
      where: {
        deletedAt: null,
        ...(campaignId ? { campaignId } : {}),
        ...(!isMaster ? { visibility: Visibility.PUBLIC_PLAYERS } : {}),
      },
      include: baseLocationInclude(isMaster),
      orderBy: { name: 'asc' }
    });

    const hydrated = await Promise.all(locations.map(loc => hydrateLocation(loc, isMaster)));
    res.json({ locations: hydrated });
  } catch (error) {
    next(error);
  }
};

export const getLocationById = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, 'id');
    const isMaster = req.user?.role === 'MASTER' || req.user?.role === 'ADMIN';

    const location = await prisma.location.findFirst({
      where: { id, deletedAt: null },
      include: baseLocationInclude(isMaster),
    });

    if (!location) {
      res.status(404).json({ error: 'Location not found' });
      return;
    }

    if (!isMaster && location.visibility === Visibility.PRIVATE_MASTER) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const hydrated = await hydrateLocation(location, isMaster);
    res.json({ location: hydrated });
  } catch (error) {
    next(error);
  }
};

export const createLocation = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const isMaster = req.user?.role === 'MASTER' || req.user?.role === 'ADMIN';
    const { links, pointsOfInterest, ...locationData } = req.body;
    const uniqueLinks = links ? deduplicateLinks(links) : [];

    const location = await prisma.location.create({
      data: {
        ...locationData,
        ...(pointsOfInterest !== undefined ? { pointsOfInterest } : {}),
        ...(uniqueLinks.length > 0
          ? {
              entityLinks: {
                create: uniqueLinks.map(l => ({
                  entityType: l.entityType,
                  entityId: l.entityId,
                })),
              },
            }
          : {}),
      },
      include: baseLocationInclude(isMaster),
    });

    const hydrated = await hydrateLocation(location, isMaster);
    res.status(201).json({ location: hydrated });
  } catch (error) {
    next(error);
  }
};

export const updateLocation = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, 'id');
    const isMaster = req.user?.role === 'MASTER' || req.user?.role === 'ADMIN';
    const parsed = updateLocationSchema.parse(req.body);
    const { links, pointsOfInterest, ...locationData } = parsed;

    if (locationData.parentId === id) {
      res.status(400).json({ error: 'Un luogo non può essere padre di se stesso.' });
      return;
    }

    const uniqueLinks = links !== undefined ? deduplicateLinks(links) : undefined;

    const updated = await prisma.location.update({
      where: { id },
      data: {
        ...locationData,
        ...(pointsOfInterest !== undefined
          ? { pointsOfInterest: pointsOfInterest === null ? Prisma.JsonNull : pointsOfInterest }
          : {}),
        ...(uniqueLinks !== undefined
          ? {
              entityLinks: {
                deleteMany: {},
                ...(uniqueLinks.length > 0
                  ? {
                      create: uniqueLinks.map(l => ({
                        entityType: l.entityType,
                        entityId: l.entityId,
                      })),
                    }
                  : {}),
              },
            }
          : {}),
      },
      include: baseLocationInclude(isMaster),
    });

    const hydrated = await hydrateLocation(updated, isMaster);
    res.json({ location: hydrated });
  } catch (error) {
    next(error);
  }
};

export const deleteLocation = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, 'id');

    // Unlink all child locations
    const unlinkedResult = await prisma.location.updateMany({
      where: { parentId: id, deletedAt: null },
      data: { parentId: null }
    });

    await prisma.location.update({
      where: { id },
      data: { deletedAt: new Date() }
    });

    res.json({
      message: 'Location deleted successfully',
      unlinkedCount: unlinkedResult.count
    });
  } catch (error) {
    next(error);
  }
};
