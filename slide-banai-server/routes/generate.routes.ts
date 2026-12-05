import { Express, Request, Response } from 'express';
import { requireAuth } from '../middlewares/auth.middleware';
import { storage } from '../storage';
import { generateOutline, generatePresentationSlides } from '../openai';
import type { InsertSlide } from '@shared/schema';

/**
 * AI generation endpoints used by the "Create presentation" modal
 * (slide-banai-client/components/create-presentation-modal.tsx).
 *
 * The client only ever uses the first design variant, so we ask the model
 * for one variant to save time and free-tier quota.
 */
export function setupGenerateRoutes(app: Express): void {
  // Prompt/uploaded text -> editable outline
  app.post('/api/generate-outline', requireAuth, async (req: Request, res: Response) => {
    const { prompt } = req.body;
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ message: 'Prompt is required' });
    }
    try {
      res.json(await generateOutline(req.body));
    } catch (error) {
      sendAiError(res, error);
    }
  });

  // Prompt -> slides. The client saves the returned slides itself.
  app.post('/api/generate-slides', requireAuth, async (req: Request, res: Response) => {
    const { prompt, numberOfSlides } = req.body;
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ message: 'Prompt is required' });
    }
    try {
      const variants = await generatePresentationSlides(prompt, clampSlides(numberOfSlides), 1);
      if (!variants.length || !variants[0]?.slides?.length) {
        return res.status(502).json({ message: 'AI returned no slides. Please try again.' });
      }
      res.json({ variants });
    } catch (error) {
      sendAiError(res, error);
    }
  });

  // Edited outline -> slides saved into an existing presentation
  app.post('/api/generate-slides-from-outline', requireAuth, async (req: Request, res: Response) => {
    const presentationId = Number(req.body.presentationId);
    const outline = req.body.outline;
    // Client sends { title, slides: [...] }; also accept the editor's { outline: [...] } shape.
    const outlineSlides: any[] = outline?.slides || outline?.outline || [];

    if (!presentationId || outlineSlides.length === 0) {
      return res.status(400).json({ message: 'presentationId and an outline with slides are required' });
    }

    const presentation = await storage.getPresentationById(presentationId);
    if (!presentation) {
      return res.status(404).json({ message: 'Presentation not found' });
    }
    if (presentation.owner_id !== req.user!.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    try {
      const [variant] = await generatePresentationSlides(
        outlineToPrompt(outline?.title || presentation.title, outlineSlides),
        outlineSlides.length,
        1,
      );
      const slides: any[] = variant?.slides || [];
      if (slides.length === 0) {
        return res.status(502).json({ message: 'AI returned no slides. Please try again.' });
      }

      for (const [i, slide] of slides.entries()) {
        await storage.createSlide(toInsertSlide(presentationId, i, slide));
      }

      res.json({ presentationId, slidesCreated: slides.length });
    } catch (error) {
      sendAiError(res, error);
    }
  });
}

function clampSlides(n: unknown): number {
  return Math.min(Math.max(Number(n) || 5, 1), 30);
}

function outlineToPrompt(title: string, slides: any[]): string {
  const lines = slides.map((s, i) => {
    const points = Array.isArray(s.key_points) ? s.key_points.join('; ') : s.content || s.key_points || '';
    return `${i + 1}. [${s.slide_type || s.type || 'content'}] ${s.title || ''}${points ? ` - ${points}` : ''}`;
  });
  return (
    `Create the presentation "${title}" following this outline exactly, ` +
    `one slide per line, in the same order and language:\n\n${lines.join('\n')}`
  );
}

function toInsertSlide(presentationId: number, index: number, slide: any): InsertSlide {
  const str = (v: unknown) => (v == null ? null : String(v));
  return {
    presentation_id: presentationId,
    slide_number: index + 1,
    title: str(slide.title),
    content: str(slide.content),
    slide_type: str(slide.slide_type) || 'content',
    layout_type: str(slide.layout_type) || 'standard',
    background_color: str(slide.background_color) || '#ffffff',
    notes: str(slide.notes ?? slide.suggested_visuals),
  };
}

function sendAiError(res: Response, error: unknown) {
  const message = error instanceof Error ? error.message : 'AI request failed';
  const status = /rate limit|quota/i.test(message) ? 429 : 502;
  res.status(status).json({ message });
}
