import { Express, Request, Response } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middlewares/auth.middleware';
import { storage } from '../storage';
import { getAccess } from '../Controller/presentation.controller';
import { collaboratorRoleEnum, type Collaborator, type User } from '@shared/schema';

/** Only what other people may see about a user (never the password hash). */
function publicUser(user: User | undefined) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name ?? user.username,
    email: user.email,
    avatar_url: (user as any).avatar_url ?? null,
  };
}

async function withUser(collaborator: Collaborator) {
  return { ...collaborator, user: publicUser(await storage.getUser(collaborator.user_id)) };
}

const addCollaboratorSchema = z.object({
  presentation_id: z.coerce.number().int().positive(),
  user_id: z.coerce.number().int().positive(),
  role: collaboratorRoleEnum,
});

/**
 * Sharing a presentation with other SlideBanai users.
 *
 * - Owner: add people, change their role, remove anyone.
 * - Collaborator: see who else has access, remove themselves ("leave").
 * - Editors can change slides and the title; viewers can only look.
 */
export function setupCollaboratorRoutes(app: Express): void {
  // Find a user to share with. Exact email match only, so it can't be used to list users.
  app.get('/api/users/search', requireAuth, async (req: Request, res: Response) => {
    const email = String(req.query.email || '').trim();
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }
    const user = await storage.getUserByEmail(email);
    if (!user) {
      return res.status(404).json({
        message: `No SlideBanai account uses ${email}. Ask them to sign up first, then share again.`,
      });
    }
    res.json(publicUser(user));
  });

  // Who has access to a presentation (anyone with access may see this)
  app.get('/api/presentations/:id/collaborators', requireAuth, async (req: Request, res: Response) => {
    const presentation = await storage.getPresentationById(Number(req.params.id));
    if (!presentation) return res.status(404).json({ message: 'Presentation not found' });
    if (!(await getAccess(presentation, req.user!.id))) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const collaborators = await storage.getCollaborators(presentation.id);
    res.json(await Promise.all(collaborators.map(withUser)));
  });

  // Share with a user, or change their role if they already have access (owner only)
  app.post('/api/collaborators', requireAuth, async (req: Request, res: Response) => {
    const parsed = addCollaboratorSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'presentation_id, user_id and role ("viewer" or "editor") are required' });
    }
    const { presentation_id, user_id, role } = parsed.data;

    const presentation = await storage.getPresentationById(presentation_id);
    if (!presentation) return res.status(404).json({ message: 'Presentation not found' });
    if (presentation.owner_id !== req.user!.id) {
      return res.status(403).json({ message: 'Only the owner can share this presentation' });
    }
    if (user_id === presentation.owner_id) {
      return res.status(400).json({ message: "You already own this presentation" });
    }
    if (!(await storage.getUser(user_id))) {
      return res.status(404).json({ message: 'User not found' });
    }

    const existing = (await storage.getCollaborators(presentation_id)).find(c => c.user_id === user_id);
    if (existing) {
      if (existing.role === role) {
        return res.status(409).json({ message: `They already have ${role} access` });
      }
      await storage.removeCollaborator(presentation_id, user_id);
    }

    const collaborator = await storage.addCollaborator({ presentation_id, user_id, role });
    res.status(existing ? 200 : 201).json(await withUser(collaborator));
  });

  // Remove someone's access (owner), or leave a shared presentation (the collaborator)
  app.delete('/api/presentations/:id/collaborators/:userId', requireAuth, async (req: Request, res: Response) => {
    const presentation = await storage.getPresentationById(Number(req.params.id));
    if (!presentation) return res.status(404).json({ message: 'Presentation not found' });

    const userId = Number(req.params.userId);
    const isOwner = presentation.owner_id === req.user!.id;
    if (!isOwner && userId !== req.user!.id) {
      return res.status(403).json({ message: 'Only the owner can remove other people' });
    }

    const exists = (await storage.getCollaborators(presentation.id)).some(c => c.user_id === userId);
    if (!exists) return res.status(404).json({ message: 'That person does not have access' });

    await storage.removeCollaborator(presentation.id, userId);
    res.status(204).end();
  });
}
