import { useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface OutlineSlide {
  slide_number?: number;
  title?: string;
  type?: string;
  key_points?: string[] | string;
  notes?: string;
}

export interface OutlineSection {
  title: string;
  slide_numbers?: number[];
  key_message?: string;
}

export interface PresentationOutline {
  title?: string;
  theme?: string;
  estimated_duration?: string;
  outline?: OutlineSlide[];
  sections?: OutlineSection[];
  audience_takeaways?: string[];
}

type Tab = "overview" | "slides" | "slideList" | "sections" | "takeaways";

interface OutlineEditorProps {
  outline: PresentationOutline;
  setOutline: (outline: PresentationOutline) => void;
  promptForm: UseFormReturn<any>;
  uploadForm: UseFormReturn<any>;
  creationMethod: "idea" | "upload";
}

export function OutlineEditor({
  outline,
  setOutline,
  promptForm,
  uploadForm,
  creationMethod,
}: OutlineEditorProps) {
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [currentSlide, setCurrentSlide] = useState(0);
  const totalSlides = outline?.outline?.length || 0;

  const nextSlide = () => {
    if (outline.outline && currentSlide < outline.outline.length - 1) setCurrentSlide(currentSlide + 1);
  };
  const prevSlide = () => {
    if (currentSlide > 0) setCurrentSlide(currentSlide - 1);
  };

  const tabClass = (tab: Tab) =>
    `mr-1 py-2 px-4 text-sm font-medium ${
      activeTab === tab
        ? "border-b-2 border-primary-500 text-primary-600"
        : "text-gray-500 hover:text-gray-700"
    }`;

  const renderSlideEditor = () => {
    if (!outline.outline || outline.outline.length === 0) {
      return <div className="py-4 text-center">No slides available</div>;
    }
    const slide = outline.outline[currentSlide];

    return (
      <div className="space-y-4 py-4">
        <div className="flex items-center mb-4">
          <div className="bg-primary text-white w-8 h-8 rounded-full flex items-center justify-center mr-3 flex-shrink-0">
            {slide.slide_number || currentSlide + 1}
          </div>
          <div className="text-lg font-medium">Edit Slide</div>
          <div className="ml-auto text-sm text-gray-500">
            {currentSlide + 1} of {totalSlides}
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Slide Title</Label>
            <Input
              value={slide.title || ""}
              onChange={(e) => {
                const updated = { ...outline };
                if (updated.outline && updated.outline[currentSlide]) {
                  updated.outline[currentSlide].title = e.target.value;
                  setOutline(updated);
                }
              }}
              className="font-medium"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between">
              <Label>Key Points</Label>
              <div className="px-2 py-1 bg-gray-100 rounded text-xs">{slide.type || "content"}</div>
            </div>
            <Textarea
              value={
                Array.isArray(slide.key_points)
                  ? slide.key_points.join("\n• ")
                  : slide.key_points || ""
              }
              onChange={(e) => {
                const updated = { ...outline };
                if (updated.outline && updated.outline[currentSlide]) {
                  updated.outline[currentSlide].key_points = e.target.value
                    .split(/\n[•\-*]?\s*/)
                    .map((p) => p.trim())
                    .filter(Boolean);
                  setOutline(updated);
                }
              }}
              className="min-h-[120px] text-sm"
              placeholder="• Enter key points here"
            />
          </div>

          {slide.notes && (
            <div className="space-y-2">
              <Label>Notes</Label>
              <div className="p-3 bg-gray-50 rounded-md text-sm">{slide.notes}</div>
            </div>
          )}
        </div>

        <div className="flex justify-between mt-6">
          <Button type="button" variant="outline" onClick={prevSlide} disabled={currentSlide <= 0} className="flex items-center">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-1">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Previous Slide
          </Button>
          <Button type="button" variant="outline" onClick={nextSlide} disabled={currentSlide >= totalSlides - 1} className="flex items-center">
            Next Slide
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="ml-1">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </Button>
        </div>
      </div>
    );
  };

  const renderSlideList = () => (
    <div className="p-2 space-y-2 max-h-[350px] overflow-y-auto">
      {outline.outline?.map((slide, index) => (
        <div
          key={index}
          className={`p-2 border rounded-md cursor-pointer hover:bg-gray-50 flex items-center ${
            currentSlide === index ? "border-primary-500 bg-primary-50" : ""
          }`}
          onClick={() => {
            setCurrentSlide(index);
            setActiveTab("slides");
          }}
        >
          <div
            className={`w-6 h-6 rounded-full flex items-center justify-center mr-2 flex-shrink-0 ${
              currentSlide === index ? "bg-primary text-white" : "bg-gray-200"
            }`}
          >
            {slide.slide_number || index + 1}
          </div>
          <div className="flex-1 truncate">{slide.title || `Slide ${index + 1}`}</div>
          <div className="ml-2 px-2 py-1 bg-gray-100 rounded text-xs">{slide.type || "content"}</div>
        </div>
      ))}
    </div>
  );

  const renderSections = () => (
    <div className="p-2 space-y-3 max-h-[350px] overflow-y-auto">
      {outline.sections?.map((section, index) => (
        <div key={index} className="p-3 border rounded-md">
          <div className="font-medium">{section.title}</div>
          <div className="text-sm text-gray-500 mt-1">Slides: {section.slide_numbers?.join(", ")}</div>
          <div className="text-sm mt-2">{section.key_message}</div>
        </div>
      ))}
    </div>
  );

  const renderTakeaways = () => (
    <div className="p-2 max-h-[350px] overflow-y-auto">
      <ul className="list-disc pl-5 space-y-2">
        {outline.audience_takeaways?.map((t, index) => (
          <li key={index} className="text-sm">{t}</li>
        ))}
      </ul>
    </div>
  );

  const listIcon = (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
      <line x1="8" y1="6" x2="21" y2="6" />
      <line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" />
      <line x1="3" y1="6" x2="3.01" y2="6" />
      <line x1="3" y1="12" x2="3.01" y2="12" />
      <line x1="3" y1="18" x2="3.01" y2="18" />
    </svg>
  );

  const renderOverview = () => (
    <div className="space-y-6 py-4">
      <div className="space-y-4">
        <div className="space-y-2">
          <Label>Presentation Title</Label>
          <Input
            value={
              outline.title ||
              (creationMethod === "idea" ? promptForm.getValues("title") : uploadForm.getValues("title"))
            }
            onChange={(e) => {
              setOutline({ ...outline, title: e.target.value });
              if (creationMethod === "idea") promptForm.setValue("title", e.target.value);
              else uploadForm.setValue("title", e.target.value);
            }}
            className="font-medium"
          />
        </div>

        {outline.theme && (
          <div className="space-y-2">
            <Label>Theme</Label>
            <div className="p-3 bg-gray-50 rounded-md text-sm">{outline.theme}</div>
          </div>
        )}

        <div className="flex items-center justify-between mt-4">
          <div className="text-sm text-gray-500">Estimated duration: {outline.estimated_duration || "Unknown"}</div>
          <div className="text-sm text-gray-500">Total slides: {totalSlides}</div>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-2">
          <Button onClick={() => setActiveTab("slides")} className="flex items-center justify-center" variant="outline">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <line x1="3" y1="9" x2="21" y2="9" />
            </svg>
            Edit Slides
          </Button>
          <Button
            onClick={() => setActiveTab("sections")}
            className="flex items-center justify-center"
            variant="outline"
            disabled={!outline.sections || outline.sections.length === 0}
          >
            {listIcon}
            View Sections
          </Button>
          <Button onClick={() => setActiveTab("slideList")} className="flex items-center justify-center" variant="outline">
            {listIcon}
            Slide List
          </Button>
          <Button
            onClick={() => setActiveTab("takeaways")}
            className="flex items-center justify-center"
            variant="outline"
            disabled={!outline.audience_takeaways || outline.audience_takeaways.length === 0}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
            Takeaways
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <h3 className="text-lg font-medium">Edit Your Presentation Outline</h3>
        <p className="text-sm text-gray-500">
          Review and edit the generated outline before creating your presentation
        </p>

        <div className="border-b border-gray-200">
          <div className="flex -mb-px">
            <button className={tabClass("overview")} onClick={() => setActiveTab("overview")}>Overview</button>
            <button className={tabClass("slides")} onClick={() => setActiveTab("slides")}>Edit Slides</button>
            <button className={tabClass("slideList")} onClick={() => setActiveTab("slideList")}>Slide List</button>
            {outline.sections && outline.sections.length > 0 && (
              <button className={tabClass("sections")} onClick={() => setActiveTab("sections")}>Sections</button>
            )}
            {outline.audience_takeaways && outline.audience_takeaways.length > 0 && (
              <button className={tabClass("takeaways")} onClick={() => setActiveTab("takeaways")}>Takeaways</button>
            )}
          </div>
        </div>

        <div className="pt-2">
          {activeTab === "overview" && renderOverview()}
          {activeTab === "slides" && renderSlideEditor()}
          {activeTab === "slideList" && renderSlideList()}
          {activeTab === "sections" && renderSections()}
          {activeTab === "takeaways" && renderTakeaways()}
        </div>
      </div>
    </div>
  );
}
