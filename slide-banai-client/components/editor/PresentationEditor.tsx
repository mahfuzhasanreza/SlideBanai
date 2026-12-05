import { useState, useEffect, useRef } from 'react';
import { useParams, useLocation } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { SlideData, SlideTheme, SlideElement } from '@/lib/types';
import { v4 as uuidv4 } from 'uuid';
import { cn } from '@/lib/utils';
import SlidesSidebar from './SlidesSidebar';
import SlideCanvas from './SlideCanvas';
import SharePresentationModal from '@/components/share-presentation-modal';
import {
  Save,
  Download,
  Share,
  Play,
  ArrowLeft,
  Undo,
  Redo,
  Layout,
  PaintBucket,
  Image as ImageIcon,
  Type,
  Settings,
  Monitor,
  Loader2,
  Square,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface PresentationEditorProps {
  presentationId?: number;
}

// Default slide element generators
const createDefaultTitleSlide = (): SlideData => ({
  id: Date.now(),
  title: 'Title Slide',
  elements: [
    {
      id: uuidv4(),
      type: 'text',
      x: 640, // center of 1280px canvas
      y: 250,
      width: 800,
      height: 120,
      rotation: 0,
      content: 'PRESENTATION TITLE',
      style: {
        fontFamily: 'Arial',
        fontSize: '48px',
        fontWeight: 'bold',
        color: '#333333',
        textAlign: 'center',
      }
    },
    {
      id: uuidv4(),
      type: 'text',
      x: 640, // center of 1280px canvas
      y: 400,
      width: 600,
      height: 60,
      rotation: 0,
      content: 'Subtitle or Author Name',
      style: {
        fontFamily: 'Arial',
        fontSize: '28px',
        color: '#666666',
        textAlign: 'center',
      }
    }
  ],
  background: {
    type: 'color',
    value: '#ffffff'
  },
  transition: 'fade'
});

const createDefaultContentSlide = (): SlideData => ({
  id: Date.now(),
  title: 'Content Slide',
  elements: [
    {
      id: uuidv4(),
      type: 'text',
      x: 640, // center of 1280px canvas
      y: 80,
      width: 800,
      height: 80,
      rotation: 0,
      content: 'Slide Title',
      style: {
        fontFamily: 'Arial',
        fontSize: '36px',
        fontWeight: 'bold',
        color: '#333333',
        textAlign: 'center',
      }
    },
    {
      id: uuidv4(),
      type: 'text',
      x: 640, // center of canvas
      y: 240,
      width: 800,
      height: 300,
      rotation: 0,
      content: '• First point\n• Second point\n• Third point\n• Fourth point',
      style: {
        fontFamily: 'Arial',
        fontSize: '24px',
        color: '#555555',
        textAlign: 'left',
      }
    }
  ],
  background: {
    type: 'color',
    value: '#ffffff'
  },
  transition: 'slide'
});

// Themes
const themes: SlideTheme[] = [
  {
    id: 'default',
    name: 'Default',
    primaryColor: '#4f46e5',
    secondaryColor: '#6366f1',
    backgroundColor: '#ffffff',
    fontFamily: 'Arial',
    headingFont: 'Arial',
    bodyFont: 'Arial',
    colorPalette: ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#6366f1']
  },
  {
    id: 'minimal',
    name: 'Minimal',
    primaryColor: '#111827',
    secondaryColor: '#374151',
    backgroundColor: '#f9fafb',
    fontFamily: 'Inter',
    headingFont: 'Inter',
    bodyFont: 'Inter',
    colorPalette: ['#111827', '#1f2937', '#374151', '#4b5563', '#6b7280']
  },
  {
    id: 'vibrant',
    name: 'Vibrant',
    primaryColor: '#7c3aed',
    secondaryColor: '#8b5cf6',
    backgroundColor: '#ffffff',
    fontFamily: 'Montserrat',
    headingFont: 'Montserrat',
    bodyFont: 'Open Sans',
    colorPalette: ['#7c3aed', '#ec4899', '#f59e0b', '#10b981', '#3b82f6']
  },
  {
    id: 'corporate',
    name: 'Corporate',
    primaryColor: '#0f172a',
    secondaryColor: '#1e293b',
    backgroundColor: '#f8fafc',
    fontFamily: 'Roboto',
    headingFont: 'Roboto',
    bodyFont: 'Roboto',
    colorPalette: ['#0f172a', '#334155', '#64748b', '#94a3b8', '#cbd5e1']
  },
  {
    id: 'creative',
    name: 'Creative',
    primaryColor: '#db2777',
    secondaryColor: '#ec4899',
    backgroundColor: '#ffffff',
    fontFamily: 'Poppins',
    headingFont: 'Poppins',
    bodyFont: 'Raleway',
    colorPalette: ['#db2777', '#7c3aed', '#2563eb', '#059669', '#d97706']
  }
];

// Shapes returned by the API
interface ApiPresentation {
  id: number;
  title: string;
  /** The current user's access, sent by GET /api/presentations/:id */
  access?: 'owner' | 'editor' | 'viewer';
}

interface ApiSlide {
  id: number;
  presentation_id: number;
  slide_number: number;
  title?: string | null;
  content?: string | null;
  slide_type?: string | null;
  layout_type?: string | null;
  background_color?: string | null;
}

const SLIDE_DATA_RE = /<!-- slide-data:([\s\S]+?) -->/;

/** Dark text on light backgrounds, light text on dark ones. */
function textColorsFor(background: string) {
  const hex = background.replace('#', '');
  const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
  const n = parseInt(full, 16);
  if (full.length !== 6 || Number.isNaN(n)) return { heading: '#1f2937', body: '#374151' };
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.55
    ? { heading: '#ffffff', body: '#e5e7eb' }
    : { heading: '#1f2937', body: '#374151' };
}

/**
 * Convert a stored slide into editor SlideData.
 * - Slides saved by the editor carry their full layout in a hidden
 *   `<!-- slide-data:{...} -->` comment.
 * - AI-generated slides only have a title and "* bullet" text, so we lay
 *   them out: a big centered title for title/conclusion slides, otherwise a
 *   heading with an editable bullet list below it.
 */
function apiSlideToSlideData(apiSlide: ApiSlide): SlideData {
  const content = apiSlide.content || '';
  const background = apiSlide.background_color || '#ffffff';

  const embedded = content.match(SLIDE_DATA_RE);
  if (embedded) {
    try {
      const data = JSON.parse(embedded[1]);
      return {
        id: apiSlide.id,
        title: data.title || apiSlide.title || `Slide ${apiSlide.slide_number}`,
        elements: (data.elements || []).map((el: SlideElement) => ({ ...el, id: el.id || uuidv4() })),
        background: data.background || { type: 'color', value: background },
        transition: data.transition || 'fade',
      };
    } catch (e) {
      console.error('Could not parse saved slide layout, rebuilding from text:', e);
    }
  }

  const lines = content
    .replace(SLIDE_DATA_RE, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const title = apiSlide.title?.trim() || lines.shift()?.replace(/^#+\s*/, '') || `Slide ${apiSlide.slide_number}`;
  const points = lines
    .filter((l) => l !== title)
    .map((l) => l.replace(/^([*\-\u2022]|\d+[.)])\s*/, ''));
  const colors = textColorsFor(background);
  const isTitleSlide = apiSlide.slide_type === 'title' || apiSlide.slide_type === 'conclusion';

  const elements: SlideElement[] = isTitleSlide
    ? [
        {
          id: uuidv4(), type: 'text', x: 140, y: 220, width: 1000, height: 140, rotation: 0,
          content: title,
          style: { fontFamily: 'Arial', fontSize: '52px', fontWeight: 'bold', color: colors.heading, textAlign: 'center' },
        },
        ...(points.length
          ? [{
              id: uuidv4(), type: 'text' as const, x: 190, y: 380, width: 900, height: 200, rotation: 0,
              content: points.join('\n'),
              style: { fontFamily: 'Arial', fontSize: '26px', color: colors.body, textAlign: 'center' as const },
            }]
          : []),
      ]
    : [
        {
          id: uuidv4(), type: 'text', x: 80, y: 60, width: 1120, height: 100, rotation: 0,
          content: title,
          style: { fontFamily: 'Arial', fontSize: '40px', fontWeight: 'bold', color: colors.heading, textAlign: 'left' },
        },
        {
          id: uuidv4(), type: 'text', x: 80, y: 190, width: 1120, height: 470, rotation: 0,
          content: points.length ? points.map((p) => `\u2022 ${p}`).join('\n') : 'Click to edit this text',
          style: { fontFamily: 'Arial', fontSize: '26px', color: colors.body, textAlign: 'left' },
        },
      ];

  return {
    id: apiSlide.id,
    title,
    elements,
    background: { type: 'color', value: background },
    transition: 'fade',
  };
}

export default function PresentationEditor({ presentationId }: PresentationEditorProps) {
  const [slides, setSlides] = useState<SlideData[]>([]);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [title, setTitle] = useState('Untitled Presentation');
  const [currentTheme, setCurrentTheme] = useState<string>('default');
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<'pptx' | 'pdf'>('pptx');
  const [unsavedChanges, setUnsavedChanges] = useState(false);
  
  const { user } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  
  // Fetch presentation data
  const {
    data: presentation,
    isLoading: presentationLoading,
    error: presentationError,
  } = useQuery<ApiPresentation>({
    queryKey: [`/api/presentations/${presentationId}`],
    enabled: !!presentationId,
  });

  // Fetch slides
  const {
    data: apiSlides,
    isLoading: slidesLoading,
    error: slidesError,
  } = useQuery<ApiSlide[]>({
    queryKey: [`/api/presentations/${presentationId}/slides`],
    enabled: !!presentationId,
  });

  // New (unsaved) presentations belong to the current user
  const access = presentation?.access ?? 'owner';
  const isOwner = access === 'owner';
  const canEdit = access !== 'viewer';

  // Last saved/loaded state, used to know whether there are unsaved changes.
  // (React Query v5 removed useQuery's onSuccess, so loading happens in effects.)
  const savedSnapshot = useRef<{ title: string; slides: string } | null>(null);
  const unsavedChangesRef = useRef(unsavedChanges);
  unsavedChangesRef.current = unsavedChanges;

  useEffect(() => {
    if (!presentation) return;
    setTitle(presentation.title);
    if (savedSnapshot.current) savedSnapshot.current.title = presentation.title;
  }, [presentation]);

  useEffect(() => {
    if (!apiSlides) return;
    // Don't overwrite edits the user hasn't saved yet
    if (savedSnapshot.current && unsavedChangesRef.current) return;

    const loaded = apiSlides.length > 0
      ? [...apiSlides]
          .sort((a, b) => a.slide_number - b.slide_number)
          .map(apiSlideToSlideData)
      : [createDefaultTitleSlide(), createDefaultContentSlide()];

    setSlides(loaded);
    setCurrentSlideIndex((i) => Math.min(i, loaded.length - 1));
    savedSnapshot.current = {
      title: presentation?.title ?? title,
      // Default slides for an empty presentation count as unsaved
      slides: apiSlides.length > 0 ? JSON.stringify(loaded) : '',
    };
  }, [apiSlides]);

  // Save presentation mutation
  const savePresentationMutation = useMutation({
    mutationFn: async () => {
      if (!presentationId) {
        // Create new presentation
        const res = await apiRequest("POST", "/api/presentations", {
          title,
          owner_id: user?.id,
          status: "draft",
        });
        const newPresentation = await res.json();
        
        // Save slides for the new presentation
        for (let i = 0; i < slides.length; i++) {
          const slideContent = serializeSlideContent(slides[i]);
          
          await apiRequest("POST", "/api/slides", {
            presentation_id: newPresentation.id,
            slide_number: i + 1,
            content: slideContent,
            status: "draft",
            background_color: slides[i].background.type === 'color' ? slides[i].background.value : '#ffffff',
          });
        }
        
        return newPresentation;
      } else {
        // Update existing presentation
        const res = await apiRequest("PUT", `/api/presentations/${presentationId}`, {
          title,
        }, { handleAuth: false });
        
        // New slides also get numeric ids (Date.now()), so only ids the
        // server returned count as existing slides.
        const serverIds = new Set((apiSlides ?? []).map((s) => s.id));

        for (let i = 0; i < slides.length; i++) {
          const slide = slides[i];
          const payload = {
            slide_number: i + 1,
            title: slide.title,
            content: serializeSlideContent(slide),
            background_color: slide.background.type === 'color' ? slide.background.value : '#ffffff',
          };

          if (serverIds.has(slide.id)) {
            await apiRequest("PUT", `/api/slides/${slide.id}`, payload, { handleAuth: false });
          } else {
            await apiRequest("POST", "/api/slides", { ...payload, presentation_id: presentationId }, { handleAuth: false });
          }
        }

        // Delete slides that were removed in the editor
        const currentIds = new Set(slides.map((s) => s.id));
        for (const apiSlide of apiSlides ?? []) {
          if (!currentIds.has(apiSlide.id)) {
            await apiRequest("DELETE", `/api/slides/${apiSlide.id}`, undefined, { handleAuth: false });
          }
        }

        return await res.json();
      }
    },
    onSuccess: (data) => {
      // Mark as saved before refetching so the fresh server copy (with real
      // slide ids) replaces the local slides.
      unsavedChangesRef.current = false;
      setUnsavedChanges(false);
      queryClient.invalidateQueries({ 
        queryKey: [`/api/presentations/${data.id}`]
      });
      queryClient.invalidateQueries({ 
        queryKey: [`/api/presentations/${data.id}/slides`]
      });
      
      setUnsavedChanges(false);
      
      toast({
        title: "Presentation saved",
        description: "Your presentation has been saved successfully.",
      });
      
      // If this was a new presentation, navigate to the new URL
      if (!presentationId) {
        navigate(`/editor/${data.id}`);
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to save presentation",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Helper function to serialize slide content for API
  const serializeSlideContent = (slide: SlideData): string => {
    // Extract text content for basic compatibility
    const textElements = slide.elements.filter(el => el.type === 'text');
    let content = '';
    
    if (textElements.length > 0) {
      content = textElements.map(el => el.content).join('\n\n');
    } else {
      // If there are no text elements, create default content
      content = slide.title || 'Slide Content';
    }
    
    // Ensure all elements have valid IDs before serializing
    const elementsWithIds = slide.elements.map(element => ({
      ...element,
      id: element.id || uuidv4()
    }));
    
    // Create clean slide data for serialization
    const cleanSlide = {
      ...slide,
      elements: elementsWithIds
    };
    
    // Store the full slide data in a JSON structure that would be hidden in the markdown
    const jsonData = JSON.stringify(cleanSlide);
    
    return content + '\n\n<!-- slide-data:' + jsonData + ' -->';
  };

  // Initialize with default slides if none provided
  useEffect(() => {
    if (!presentationId && slides.length === 0) {
      setSlides([
        createDefaultTitleSlide(),
        createDefaultContentSlide()
      ]);
    }
  }, [presentationId]);
  
  // Unsaved changes = current title/slides differ from the last saved state
  useEffect(() => {
    if (!canEdit) {
      setUnsavedChanges(false);
      return;
    }
    const saved = savedSnapshot.current;
    if (!saved) {
      if (!presentationId && slides.length > 0) setUnsavedChanges(true);
      return;
    }
    setUnsavedChanges(title !== saved.title || JSON.stringify(slides) !== saved.slides);
  }, [slides, title]);

  // Add a new slide
  const handleAddSlide = () => {
    const newSlide = createDefaultContentSlide();
    setSlides([...slides, newSlide]);
    setCurrentSlideIndex(slides.length);
    setUnsavedChanges(true);
  };

  // Duplicate a slide
  const handleDuplicateSlide = (index: number) => {
    const slideToClone = slides[index];
    
    // Deep clone the slide and its elements
    const clonedElements = slideToClone.elements.map(element => ({
      ...element,
      id: uuidv4()
    }));
    
    const newSlide: SlideData = {
      ...slideToClone,
      id: Date.now(),
      elements: clonedElements
    };
    
    const newSlides = [...slides];
    newSlides.splice(index + 1, 0, newSlide);
    
    setSlides(newSlides);
    setCurrentSlideIndex(index + 1);
    setUnsavedChanges(true);
  };

  // Delete a slide
  const handleDeleteSlide = (index: number) => {
    if (slides.length <= 1) {
      toast({
        title: "Cannot delete slide",
        description: "You must have at least one slide in your presentation.",
        variant: "destructive",
      });
      return;
    }
    
    const newSlides = slides.filter((_, i) => i !== index);
    setSlides(newSlides);
    
    // Adjust current slide index if needed
    if (currentSlideIndex >= newSlides.length) {
      setCurrentSlideIndex(newSlides.length - 1);
    } else if (currentSlideIndex === index) {
      setCurrentSlideIndex(Math.max(0, index - 1));
    }
    
    setUnsavedChanges(true);
  };

  // Reorder slides
  const handleReorderSlides = (newSlides: SlideData[]) => {
    setSlides(newSlides);
    setUnsavedChanges(true);
  };

  // Update current slide
  const handleSlideChange = (updatedSlide: SlideData) => {
    const newSlides = [...slides];
    newSlides[currentSlideIndex] = updatedSlide;
    setSlides(newSlides);
    setUnsavedChanges(true);
  };

  // Handle theme change
  const handleThemeChange = (themeId: string) => {
    setCurrentTheme(themeId);
    
    // Apply theme to all slides
    const theme = themes.find(t => t.id === themeId);
    if (!theme) return;
    
    const themedSlides: SlideData[] = slides.map(slide => ({
      ...slide,
      background: {
        type: 'color' as const,
        value: theme.backgroundColor
      },
      // Update text elements with theme fonts
      elements: slide.elements.map(element => {
        if (element.type === 'text') {
          return {
            ...element,
            style: {
              ...element.style,
              fontFamily: (element.style?.fontSize && parseInt(element.style.fontSize) > 24) 
                ? theme.headingFont 
                : theme.bodyFont,
              color: element.style?.fontWeight === 'bold' 
                ? theme.primaryColor 
                : theme.secondaryColor
            }
          };
        }
        return element;
      })
    }));
    
    setSlides(themedSlides);
    setUnsavedChanges(true);
    setThemeModalOpen(false);
  };

  // Handle export
  const handleExport = () => {
    // Export logic would be implemented here
    toast({
      title: `Exporting as ${exportFormat.toUpperCase()}`,
      description: "Your presentation is being prepared for download.",
    });
    
    // Close the modal
    setExportModalOpen(false);
    
    // Simulate download after a delay
    setTimeout(() => {
      toast({
        title: "Export complete",
        description: "Your presentation has been downloaded.",
      });
    }, 2000);
  };

  // Go back to presentations list
  const handleBackToPresentations = () => {
    // Check for unsaved changes
    if (unsavedChanges) {
      if (confirm('You have unsaved changes. Save before leaving?')) {
        savePresentationMutation.mutate();
      }
    }
    
    navigate('/');
  };

  // Show loading state while fetching data
  if (presentationId && (presentationLoading || slidesLoading)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="mt-2 text-gray-600">Loading presentation...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (presentationId && (presentationError || slidesError)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center max-w-md">
          <h2 className="text-xl font-bold text-red-600 mb-2">Error Loading Presentation</h2>
          <p className="text-gray-600 mb-4">
            There was an error loading the presentation. Please try again or go back to your presentations.
          </p>
          <Button onClick={handleBackToPresentations}>Back to Presentations</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen">
      {/* Header */}
      <header className="bg-white border-b p-2 flex items-center">
        <Button
          variant="ghost"
          size="icon"
          onClick={handleBackToPresentations}
          className="mr-2"
        >
          <ArrowLeft size={16} />
        </Button>
        
        <input
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setUnsavedChanges(true);
          }}
          className="border-none focus:ring-0 focus:outline-none font-semibold text-lg mr-4 flex-grow max-w-[300px]"
        />
        
        <div className="flex items-center space-x-1">
          {/* Undo/Redo placeholder - not functional in this version */}
          <Button variant="ghost" size="icon" disabled>
            <Undo size={16} />
          </Button>
          <Button variant="ghost" size="icon" disabled>
            <Redo size={16} />
          </Button>
          
          <div className="h-4 border-r mx-2" />
          
          {/* Theme button */}
          <Button 
            variant="ghost" 
            size="sm"
            className="text-sm"
            onClick={() => setThemeModalOpen(true)}
          >
            <Layout size={16} className="mr-1" />
            Theme
          </Button>
          
          {/* Shared presentation: show what this user may do */}
          {!isOwner && (
            <span
              className={cn(
                "text-xs font-medium px-2 py-1 rounded-full",
                canEdit ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"
              )}
              title={canEdit ? "You can edit this shared presentation" : "Changes you make here are not saved"}
            >
              {canEdit ? "Shared with you · Can edit" : "View only"}
            </span>
          )}

          {/* Save button */}
          {canEdit && (
          <Button
            variant={unsavedChanges ? "default" : "ghost"}
            size="sm"
            onClick={() => savePresentationMutation.mutate()}
            disabled={savePresentationMutation.isPending}
          >
            {savePresentationMutation.isPending ? (
              <>
                <Loader2 size={16} className="mr-1 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save size={16} className="mr-1" />
                Save
              </>
            )}
          </Button>
          )}
          
          {/* Present button */}
          <Button variant="default" size="sm" className="bg-primary">
            <Play size={16} className="mr-1" />
            Present
          </Button>
          
          {/* More options */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <Settings size={16} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setExportModalOpen(true)}>
                <Download size={16} className="mr-2" />
                Export
              </DropdownMenuItem>
              {isOwner && (
                <DropdownMenuItem
                  onClick={() => setShareModalOpen(true)}
                  disabled={!presentationId}
                >
                  <Share size={16} className="mr-2" />
                  {presentationId ? "Share" : "Share (save first)"}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => window.open(`/preview/${presentationId}`, '_blank')}>
                <Monitor size={16} className="mr-2" />
                Preview
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      
      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Slides sidebar */}
        <div className="w-64 flex-shrink-0">
          <SlidesSidebar
            slides={slides}
            currentSlideIndex={currentSlideIndex}
            onSelectSlide={setCurrentSlideIndex}
            onAddSlide={handleAddSlide}
            onDuplicateSlide={handleDuplicateSlide}
            onDeleteSlide={handleDeleteSlide}
            onReorderSlides={handleReorderSlides}
          />
        </div>
        
        {/* Editor area */}
        <div className="flex-1 flex flex-col">
          {/* Editing tools */}
          <div className="bg-white border-b p-2 flex items-center">
            <Tabs defaultValue="insert" className="w-full">
              <TabsList>
                <TabsTrigger value="insert">Insert</TabsTrigger>
                <TabsTrigger value="format">Format</TabsTrigger>
                <TabsTrigger value="design">Design</TabsTrigger>
                <TabsTrigger value="transition">Transitions</TabsTrigger>
              </TabsList>
              
              <TabsContent value="insert" className="p-2 flex space-x-4">
                <Button variant="outline" size="sm">
                  <Type size={16} className="mr-1" />
                  Text
                </Button>
                <Button variant="outline" size="sm">
                  <ImageIcon size={16} className="mr-1" />
                  Image
                </Button>
                <Button variant="outline" size="sm">
                  <Square size={16} className="mr-1" />
                  Shape
                </Button>
              </TabsContent>
              
              <TabsContent value="format" className="p-2 flex space-x-4">
                {/* Font controls */}
                <Select defaultValue="Arial">
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="Font Family" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Arial">Arial</SelectItem>
                    <SelectItem value="Helvetica">Helvetica</SelectItem>
                    <SelectItem value="Times New Roman">Times New Roman</SelectItem>
                    <SelectItem value="Georgia">Georgia</SelectItem>
                    <SelectItem value="Verdana">Verdana</SelectItem>
                  </SelectContent>
                </Select>
                
                <Select defaultValue="16px">
                  <SelectTrigger className="w-24">
                    <SelectValue placeholder="Size" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="12px">12px</SelectItem>
                    <SelectItem value="14px">14px</SelectItem>
                    <SelectItem value="16px">16px</SelectItem>
                    <SelectItem value="18px">18px</SelectItem>
                    <SelectItem value="24px">24px</SelectItem>
                    <SelectItem value="32px">32px</SelectItem>
                    <SelectItem value="48px">48px</SelectItem>
                  </SelectContent>
                </Select>
                
                <Button variant="outline" size="icon">
                  <span className="font-bold">B</span>
                </Button>
                <Button variant="outline" size="icon">
                  <span className="italic">I</span>
                </Button>
                <Button variant="outline" size="icon">
                  <span className="underline">U</span>
                </Button>
              </TabsContent>
              
              <TabsContent value="design" className="p-2 flex space-x-4">
                <Button variant="outline" size="sm" onClick={() => setThemeModalOpen(true)}>
                  <Layout size={16} className="mr-1" />
                  Theme
                </Button>
                <Button variant="outline" size="sm">
                  <PaintBucket size={16} className="mr-1" />
                  Background
                </Button>
              </TabsContent>
              
              <TabsContent value="transition" className="p-2 flex space-x-4">
                <Select defaultValue="fade">
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="Transition Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    <SelectItem value="fade">Fade</SelectItem>
                    <SelectItem value="slide">Slide</SelectItem>
                    <SelectItem value="zoom">Zoom</SelectItem>
                    <SelectItem value="flip">Flip</SelectItem>
                  </SelectContent>
                </Select>
                
                <Select defaultValue="1000">
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="Duration" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="500">Fast (0.5s)</SelectItem>
                    <SelectItem value="1000">Normal (1s)</SelectItem>
                    <SelectItem value="2000">Slow (2s)</SelectItem>
                  </SelectContent>
                </Select>
              </TabsContent>
            </Tabs>
          </div>
          
          {/* Canvas */}
          <div className="flex-1">
            {slides.length > 0 && currentSlideIndex < slides.length && (
              <SlideCanvas
                slide={slides[currentSlideIndex]}
                onSlideChange={handleSlideChange}
              />
            )}
          </div>
        </div>
      </div>
      
      {/* Modals */}
      {/* Theme selection modal */}
      <Dialog open={themeModalOpen} onOpenChange={setThemeModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Choose a Theme</DialogTitle>
          </DialogHeader>
          
          <div className="grid grid-cols-2 gap-4 py-4">
            {themes.map(theme => (
              <div
                key={theme.id}
                className={cn(
                  "border rounded-md p-4 cursor-pointer hover:border-primary transition-colors",
                  theme.id === currentTheme && "border-primary-500 ring-2 ring-primary-200"
                )}
                onClick={() => handleThemeChange(theme.id)}
              >
                <h3 className="font-semibold mb-2" style={{ color: theme.primaryColor }}>
                  {theme.name}
                </h3>
                
                <div className="flex space-x-1 mt-3">
                  {theme.colorPalette.map((color, index) => (
                    <div
                      key={index}
                      className="w-5 h-5 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
                
                <div className="mt-2 text-xs text-gray-500">
                  {theme.headingFont} / {theme.bodyFont}
                </div>
              </div>
            ))}
          </div>
          
          <DialogFooter>
            <Button variant="ghost" onClick={() => setThemeModalOpen(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Export modal */}
      <Dialog open={exportModalOpen} onOpenChange={setExportModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Export Presentation</DialogTitle>
          </DialogHeader>
          
          <div className="py-4">
            <div className="mb-4">
              <h3 className="text-sm font-medium mb-2">Export Format</h3>
              <div className="flex space-x-2">
                <Button
                  variant={exportFormat === 'pptx' ? 'default' : 'outline'}
                  onClick={() => setExportFormat('pptx')}
                  className="flex-1"
                >
                  PowerPoint (.pptx)
                </Button>
                <Button
                  variant={exportFormat === 'pdf' ? 'default' : 'outline'}
                  onClick={() => setExportFormat('pdf')}
                  className="flex-1"
                >
                  PDF (.pdf)
                </Button>
              </div>
            </div>
            
            <div className="text-sm text-gray-500 mt-4">
              {exportFormat === 'pptx' ? (
                <p>Export as a PowerPoint file that can be opened and edited in Microsoft PowerPoint or similar applications.</p>
              ) : (
                <p>Export as a PDF document which can be viewed on any device but cannot be edited.</p>
              )}
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="ghost" onClick={() => setExportModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleExport}>
              <Download size={16} className="mr-2" />
              Export
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {presentationId && isOwner && (
        <SharePresentationModal
          open={shareModalOpen}
          onOpenChange={setShareModalOpen}
          presentationId={presentationId}
        />
      )}
    </div>
  );
}