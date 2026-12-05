import { Request, Response } from 'express';
import { storage } from '../storage';
import { requireAuth } from '../middlewares/auth.middleware';
import { ZodError } from 'zod';
import { fromZodError } from 'zod-validation-error';
import { insertPresentationSchema, insertSlideSchema, type Presentation } from '@shared/schema';

export type PresentationAccess = 'owner' | 'editor' | 'viewer' | null;

/** What the user may do with a presentation: owner, editor, viewer, or nothing. */
export async function getAccess(presentation: Presentation, userId: number): Promise<PresentationAccess> {
  if (presentation.owner_id === userId) return 'owner';
  const collaborators = await storage.getCollaborators(presentation.id);
  return collaborators.find(c => c.user_id === userId)?.role ?? null;
}

/**
 * Controller for presentation operations
 */
export class PresentationController {
  /**
   * Handle error responses consistently
   */
  private handleError(error: unknown, res: Response, message: string) {
    console.error(`Presentation Error - ${message}:`, error);
    
    if (error instanceof ZodError) {
      return res.status(400).json({
        message: fromZodError(error).message
      });
    }
    
    const statusCode = error instanceof Error && 'status' in error ? (error as any).status : 500;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    res.status(statusCode).json({
      error: true,
      message: `${message}: ${errorMessage}`
    });
  }
  
  /**
   * Create a new presentation
   */
  async createPresentation(req: Request, res: Response) {
    try {
      const presentationData = insertPresentationSchema.parse({
        ...req.body,
        owner_id: req.user!.id
      });
      
      const presentation = await storage.createPresentation(presentationData);
      res.status(201).json(presentation);
    } catch (error) {
      this.handleError(error, res, 'Failed to create presentation');
    }
  }
  
  /**
   * Get presentations owned by the current user
   */
  async getUserPresentations(req: Request, res: Response) {
    try {
      const presentations = await storage.getPresentationsByUserId(req.user!.id);
      res.json(presentations);
    } catch (error) {
      this.handleError(error, res, 'Failed to fetch presentations');
    }
  }
  
  /**
   * Get presentations shared with the current user
   */
  async getSharedPresentations(req: Request, res: Response) {
    try {
      const presentations = await storage.getSharedPresentations(req.user!.id);
      res.json(presentations);
    } catch (error) {
      this.handleError(error, res, 'Failed to fetch shared presentations');
    }
  }
  
  /**
   * Get a specific presentation by ID
   */
  async getPresentationById(req: Request, res: Response) {
    try {
      const presentationId = parseInt(req.params.id);
      const presentation = await storage.getPresentationById(presentationId);
      
      if (!presentation) {
        return res.status(404).json({ message: "Presentation not found" });
      }
      
      const access = await getAccess(presentation, req.user!.id);
      if (!access) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // `access` tells the client whether to open the editor read-only
      res.json({ ...presentation, access });
    } catch (error) {
      this.handleError(error, res, 'Failed to fetch presentation');
    }
  }
  
  /**
   * Update a presentation
   */
  async updatePresentation(req: Request, res: Response) {
    try {
      const presentationId = parseInt(req.params.id);
      const presentation = await storage.getPresentationById(presentationId);
      
      if (!presentation) {
        return res.status(404).json({ message: "Presentation not found" });
      }
      
      // Owners can change the details; editors can rename (the editor's Save
      // sends the title). id, owner and counters are never client-editable.
      const access = await getAccess(presentation, req.user!.id);
      if (access !== 'owner' && access !== 'editor') {
        return res.status(403).json({ message: "You don't have permission to edit this presentation" });
      }
      
      const allowed = access === 'owner'
        ? ['title', 'description', 'template_id', 'thumbnail_url', 'is_public']
        : ['title'];
      const changes = Object.fromEntries(
        Object.entries(req.body || {}).filter(([key]) => allowed.includes(key))
      );
      if (typeof changes.title === 'string' && !changes.title.trim()) {
        return res.status(400).json({ message: "Title can't be empty" });
      }
      
      const updatedPresentation = await storage.updatePresentation(presentationId, changes);
      res.json(updatedPresentation);
    } catch (error) {
      this.handleError(error, res, 'Failed to update presentation');
    }
  }
  
  /**
   * Delete a presentation
   */
  async deletePresentation(req: Request, res: Response) {
    try {
      const presentationId = parseInt(req.params.id);
      const presentation = await storage.getPresentationById(presentationId);
      
      if (!presentation) {
        return res.status(404).json({ message: "Presentation not found" });
      }
      
      // Only owner can delete presentation
      if (presentation.owner_id !== req.user!.id) {
        return res.status(403).json({ message: "Only the owner can delete this presentation" });
      }
      
      await storage.deletePresentation(presentationId);
      res.status(204).send();
    } catch (error) {
      this.handleError(error, res, 'Failed to delete presentation');
    }
  }
  
  /**
   * Create a new slide
   */
  async createSlide(req: Request, res: Response) {
    try {
      const slideData = insertSlideSchema.parse(req.body);
      
      // Check if user has access to the presentation
      const presentation = await storage.getPresentationById(slideData.presentation_id);
      if (!presentation) {
        return res.status(404).json({ message: "Presentation not found" });
      }
      
      if (presentation.owner_id !== req.user!.id) {
        const collaborators = await storage.getCollaborators(slideData.presentation_id);
        const isEditor = collaborators.some(c => c.user_id === req.user!.id && c.role === 'editor');
        
        if (!isEditor) {
          return res.status(403).json({ message: "You don't have permission to add slides" });
        }
      }
      
      const slide = await storage.createSlide(slideData);
      res.status(201).json(slide);
    } catch (error) {
      this.handleError(error, res, 'Failed to create slide');
    }
  }
  
  /**
   * Get slides for a presentation
   */
  async getPresentationSlides(req: Request, res: Response) {
    try {
      const presentationId = parseInt(req.params.id);
      const presentation = await storage.getPresentationById(presentationId);
      
      if (!presentation) {
        return res.status(404).json({ message: "Presentation not found" });
      }
      
      // Check if user has access
      if (presentation.owner_id !== req.user!.id) {
        const collaborators = await storage.getCollaborators(presentationId);
        const isCollaborator = collaborators.some(c => c.user_id === req.user!.id);
        
        if (!isCollaborator) {
          return res.status(403).json({ message: "Access denied" });
        }
      }
      
      const slides = await storage.getSlidesByPresentationId(presentationId);
      res.json(slides);
    } catch (error) {
      this.handleError(error, res, 'Failed to fetch slides');
    }
  }
  
  /**
   * Load a slide and check the current user may edit it (owner or editor
   * collaborator). Sends the error response and returns null if not.
   */
  private async getEditableSlide(req: Request, res: Response) {
    const slideId = parseInt(req.params.id);
    const slide = Number.isFinite(slideId) ? await storage.getSlideById(slideId) : undefined;
    if (!slide) {
      res.status(404).json({ message: "Slide not found" });
      return null;
    }

    const presentation = await storage.getPresentationById(slide.presentation_id);
    if (!presentation) {
      res.status(404).json({ message: "Presentation not found" });
      return null;
    }

    if (presentation.owner_id !== req.user?.id) {
      const collaborators = await storage.getCollaborators(slide.presentation_id);
      const isEditor = collaborators.some(c => c.user_id === req.user?.id && c.role === 'editor');
      if (!isEditor) {
        res.status(403).json({ message: "You don't have permission to edit slides" });
        return null;
      }
    }
    return slide;
  }

  /**
   * Update a slide
   */
  async updateSlide(req: Request, res: Response) {
    try {
      const slide = await this.getEditableSlide(req, res);
      if (!slide) return;

      // A slide can't be moved to another presentation or have its id changed
      const { id: _id, presentation_id: _pid, created_at: _c, ...changes } = req.body || {};
      const updatedSlide = await storage.updateSlide(slide.id, changes);
      res.json(updatedSlide);
    } catch (error) {
      this.handleError(error, res, 'Failed to update slide');
    }
  }

  /**
   * Delete a slide
   */
  async deleteSlide(req: Request, res: Response) {
    try {
      const slide = await this.getEditableSlide(req, res);
      if (!slide) return;

      await storage.deleteSlide(slide.id);
      res.status(204).end();
    } catch (error) {
      this.handleError(error, res, 'Failed to delete slide');
    }
  }

  /**
   * Register all routes
   */
  registerRoutes(app: any) {
    // Bind methods to the instance
    const createPresentation = this.createPresentation.bind(this);
    const getUserPresentations = this.getUserPresentations.bind(this);
    const getSharedPresentations = this.getSharedPresentations.bind(this);
    const getPresentationById = this.getPresentationById.bind(this);
    const updatePresentation = this.updatePresentation.bind(this);
    const deletePresentation = this.deletePresentation.bind(this);
    const createSlide = this.createSlide.bind(this);
    const getPresentationSlides = this.getPresentationSlides.bind(this);
    const updateSlide = this.updateSlide.bind(this);
    const deleteSlide = this.deleteSlide.bind(this);
    
    // Register presentation routes
    app.post("/api/presentations", requireAuth, createPresentation);
    app.get("/api/presentations", requireAuth, getUserPresentations);
    app.get("/api/presentations/shared", requireAuth, getSharedPresentations);
    app.get("/api/presentations/:id", requireAuth, getPresentationById);
    app.put("/api/presentations/:id", requireAuth, updatePresentation);
    app.delete("/api/presentations/:id", requireAuth, deletePresentation);
    
    // Register slide routes
    app.post("/api/slides", requireAuth, createSlide);
    app.get("/api/presentations/:id/slides", requireAuth, getPresentationSlides);
    app.put("/api/slides/:id", requireAuth, updateSlide);
    app.delete("/api/slides/:id", requireAuth, deleteSlide);
  }
}