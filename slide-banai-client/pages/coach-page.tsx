import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Sidebar from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import { PracticeSetup, type PracticeSetupValues } from "@/components/coach/practice-setup";
import { PracticeSession, type PracticeRecording } from "@/components/coach/practice-session";
import { PracticeResults } from "@/components/coach/practice-results";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { getQueryFn } from "@/lib/queryClient";
import { coachService, type PracticeAnalysis } from "@/services/coach.service";
import type { PresentationWithMeta } from "@/lib/types";
import type { Slide } from "@shared/schema";

type View = "setup" | "session" | "results" | null;

/** Saved practice session as returned by /api/coach/sessions */
interface CoachSessionRecord {
  id: number;
  presentation_id: number;
  created_at?: string;
  content_coverage?: number;
  pace_score?: number;
  clarity_score?: number;
  eye_contact_score?: number;
  seconds_duration?: number;
  feedback?: string;
  strengths?: string[];
  improvement_tips?: any[];
}

export default function CoachPage() {
  useAuth();
  const { toast } = useToast();
  const [view, setView] = useState<View>(null);
  const [selectedPresentationId, setSelectedPresentationId] = useState<number | null>(null);
  const [practiceConfig, setPracticeConfig] = useState<PracticeSetupValues | null>(null);
  const [recording, setRecording] = useState<PracticeRecording | null>(null);
  const [analysis, setAnalysis] = useState<PracticeAnalysis | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [showAllSessions, setShowAllSessions] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);

  const {
    data: presentations = [],
    isLoading: presentationsLoading,
    error: presentationsError,
  } = useQuery<PresentationWithMeta[]>({
    queryKey: ["/api/presentations"],
    queryFn: getQueryFn({ on401: "mockData" }),
    retry: false,
  });

  const {
    data: sessions = [],
    isLoading: sessionsLoading,
    error: sessionsError,
  } = useQuery<CoachSessionRecord[]>({
    queryKey: ["/api/coach/sessions"],
    queryFn: getQueryFn({ on401: "mockData" }),
    retry: false,
  });

  useEffect(() => {
    if (presentationsError || sessionsError) {
      console.warn("Error fetching coach data:", { presentationsError, sessionsError });
    }
  }, [presentationsError, sessionsError, toast]);

  const { data: slides = [], isLoading: slidesLoading } = useQuery<Slide[]>({
    queryKey: ["/api/slides", selectedPresentationId],
    queryFn: getQueryFn({ on401: "mockData" }),
    enabled: !!selectedPresentationId && view === "setup",
  });

  // Fallback slides so practice works even without a backend
  const now = new Date();
  const sampleSlides: Slide[] = [
    { title: "Introduction", content: "Welcome to the presentation", notes: "Greeting and overview" },
    { title: "Key Points", content: "Main discussion points", notes: "Discuss key findings" },
    { title: "Summary", content: "Recap and conclusion", notes: "Summarize and thank audience" },
  ].map((s, i) => ({
    id: 10001 + i,
    presentation_id: selectedPresentationId as number,
    slide_number: i + 1,
    background_color: "#ffffff",
    created_at: now,
    updated_at: now,
    ...s,
  }));

  const practiceSlides =
    (Array.isArray(slides) && slides.length > 0) || !selectedPresentationId
      ? (Array.isArray(slides) ? slides : [])
      : sampleSlides;

  const selectedPresentation =
    (selectedPresentationId && presentations.find((p) => p.id === selectedPresentationId)) || null;

  const handleSetupComplete = (config: PracticeSetupValues) => {
    setSelectedPresentationId(config.presentationId);
    setPracticeConfig(config);
    setView("session");
  };

  const showResults = (result: PracticeAnalysis, demo = false) => {
    setAnalysis(result);
    setIsDemoMode(demo);
    setView("results");
  };

  const analyzeRecording = async (rec: PracticeRecording) => {
    try {
      toast({ title: "Analyzing presentation", description: "Processing your practice session with AI..." });
      const result = await coachService.analyzePractice(rec.presentationId, rec.transcript, rec.videoBlob, rec.duration);
      showResults(result, false);
    } catch (err) {
      console.error("Error analyzing practice:", err);
      toast({
        title: "Analysis error",
        description: "There was an error analyzing your practice. Please try again.",
        variant: "destructive",
      });
      setView("setup");
    }
  };

  const handleSessionComplete = (rec: PracticeRecording) => {
    setRecording(rec);
    analyzeRecording(rec);
  };

  const handleTryAgain = () => {
    setView("setup");
    setRecording(null);
    setAnalysis(null);
  };

  const handleBack = () => {
    setView(view === "session" ? "setup" : view === "results" ? "session" : null);
  };

  const resetAll = () => {
    setView(null);
    setSelectedPresentationId(null);
    setPracticeConfig(null);
    setRecording(null);
    setAnalysis(null);
    setShowAllSessions(false);
  };

  const backButton = (onClick: () => void, label: string) => (
    <Button onClick={onClick} variant="ghost" size="sm" className="mr-4">
      <ArrowLeft className="h-4 w-4 mr-2" />
      {label}
    </Button>
  );

  const renderSetup = () => (
    <div className="space-y-4">
      <div className="flex items-center">
        {backButton(resetAll, "Back")}
        <h2 className="text-xl font-semibold">Practice Setup</h2>
      </div>
      <PracticeSetup
        presentations={presentations}
        slides={practiceSlides}
        isLoading={presentationsLoading || slidesLoading}
        onComplete={handleSetupComplete}
      />
    </div>
  );

  const renderSession = () => {
    if (!practiceConfig || !selectedPresentation) return null;
    return (
      <div className="space-y-4">
        <div className="flex items-center">
          {backButton(handleBack, "Back to Setup")}
          <h2 className="text-xl font-semibold">Practice Session</h2>
        </div>
        <PracticeSession
          presentation={selectedPresentation}
          config={practiceConfig}
          slides={practiceSlides}
          onComplete={handleSessionComplete}
          onBack={handleBack}
        />
      </div>
    );
  };

  const renderResults = () => {
    if (!analysis || !recording || !selectedPresentation) return null;
    return (
      <PracticeResults
        videoBlob={recording.videoBlob}
        screenshot={recording.screenshot}
        transcript={recording.transcript}
        metrics={{
          content_coverage: analysis.content_coverage,
          pace_score: analysis.pace_score,
          clarity_score: analysis.clarity_score,
          eye_contact_score: analysis.eye_contact_score,
          overall_score:
            analysis.content_coverage * 0.3 +
            analysis.pace_score * 0.25 +
            analysis.clarity_score * 0.25 +
            analysis.eye_contact_score * 0.2,
        }}
        feedback={analysis.feedback}
        strengths={analysis.strengths || []}
        improvement_tips={analysis.improvement_tips}
        practice_exercises={analysis.practice_exercises || []}
        slide_by_slide_feedback={analysis.slide_by_slide_feedback || []}
        structure_analysis={analysis.structure_analysis}
        coach_script={analysis.coach_script}
        delivery_recommendations={analysis.delivery_recommendations}
        presentationTitle={selectedPresentation.title}
        duration={recording.duration}
        date={new Date()}
        isDemoMode={isDemoMode}
        onBack={handleBack}
        onTryAgain={handleTryAgain}
      />
    );
  };

  const renderSessionDetails = () => {
    if (!selectedSessionId) return null;
    const session = sessions.find((s) => s.id === selectedSessionId);
    if (!session) return null;
    const presentation = presentations.find((p) => p.id === session.presentation_id);
    const overall = Math.round(
      (session.content_coverage || 0) * 0.3 +
        (session.pace_score || 0) * 0.25 +
        (session.clarity_score || 0) * 0.25 +
        (session.eye_contact_score || 0) * 0.2,
    );

    const metric = (label: string, value?: number) => (
      <div>
        <h4 className="text-sm text-gray-500">{label}</h4>
        <div className="text-2xl font-semibold">{value}%</div>
      </div>
    );

    return (
      <div className="space-y-6">
        <div className="flex items-center">
          {backButton(() => setSelectedSessionId(null), "Back to Sessions")}
          <h2 className="text-xl font-semibold">Session Details: {presentation?.title || "Untitled Presentation"}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="bg-white p-6 rounded-lg shadow-sm">
              <h3 className="text-lg font-medium mb-4">Performance Metrics</h3>
              <div className="grid grid-cols-2 gap-4">
                {metric("Content Coverage", session.content_coverage)}
                {metric("Clarity", session.clarity_score)}
                {metric("Pace", session.pace_score)}
                {metric("Eye Contact", session.eye_contact_score)}
                <div className="col-span-2">
                  <h4 className="text-sm text-gray-500">Overall Score</h4>
                  <div className="text-3xl font-semibold text-primary">{overall}%</div>
                </div>
              </div>
            </div>
            <div className="bg-white p-6 rounded-lg shadow-sm">
              <h3 className="text-lg font-medium mb-4">Session Information</h3>
              <div className="space-y-2">
                <div>
                  <span className="text-sm text-gray-500">Date</span>
                  <div>{session.created_at ? new Date(session.created_at).toLocaleString() : "N/A"}</div>
                </div>
                <div>
                  <span className="text-sm text-gray-500">Duration</span>
                  <div>
                    {session.seconds_duration ? `${Math.round(session.seconds_duration / 60)} minutes` : "N/A"}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-white p-6 rounded-lg shadow-sm">
              <h3 className="text-lg font-medium mb-4">Feedback</h3>
              <p className="whitespace-pre-wrap">{session.feedback}</p>
            </div>
            <div className="bg-white p-6 rounded-lg shadow-sm">
              <h3 className="text-lg font-medium mb-4">Strengths</h3>
              <ul className="list-disc pl-5 space-y-1">
                {session.strengths && session.strengths.length > 0 ? (
                  session.strengths.map((s, i) => <li key={i}>{s}</li>)
                ) : (
                  <li>No strengths recorded</li>
                )}
              </ul>
            </div>
            <div className="bg-white p-6 rounded-lg shadow-sm">
              <h3 className="text-lg font-medium mb-4">Improvement Tips</h3>
              <ul className="list-disc pl-5 space-y-1">
                {Array.isArray(session.improvement_tips) && session.improvement_tips.length > 0 ? (
                  session.improvement_tips.map((tip, i) => (
                    <li key={i}>
                      <strong>{tip.area || "Improvement"}:</strong> {tip.tip || tip}
                    </li>
                  ))
                ) : (
                  <li>No improvement tips recorded</li>
                )}
              </ul>
            </div>
          </div>
        </div>

        <div className="text-center mt-6">
          <Button onClick={() => setView("setup")} className="ml-2">
            Start New Practice
          </Button>
        </div>
      </div>
    );
  };

  const renderHome = () => (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
        <h1 className="text-2xl font-bold">Presentation Coach</h1>
        <Button onClick={() => setView("setup")}>Start Practicing</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">{showAllSessions ? "All Practice Sessions" : "Recent Practice Sessions"}</h2>
          {sessionsLoading ? (
            <p>Loading sessions...</p>
          ) : sessions.length > 0 ? (
            <div className="space-y-4">
              {(showAllSessions ? sessions : sessions.slice(0, 3)).map((session) => (
                <div
                  key={session.id}
                  className="border rounded-lg p-4 cursor-pointer hover:border-primary transition-colors"
                  onClick={() => setSelectedSessionId(session.id)}
                >
                  <div className="flex justify-between">
                    <h3 className="font-medium">
                      {presentations.find((p) => p.id === session.presentation_id)?.title || "Untitled Presentation"}
                    </h3>
                    <span className="text-sm text-gray-500">
                      {session.created_at ? new Date(session.created_at).toLocaleDateString() : "N/A"}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 mt-2">
                    <div>
                      <span className="text-sm text-gray-500">Content Coverage</span>
                      <div className="font-medium">{session.content_coverage}%</div>
                    </div>
                    <div>
                      <span className="text-sm text-gray-500">Clarity</span>
                      <div className="font-medium">{session.clarity_score}%</div>
                    </div>
                    <div>
                      <span className="text-sm text-gray-500">Pace</span>
                      <div className="font-medium">{session.pace_score}%</div>
                    </div>
                  </div>
                </div>
              ))}
              <Button variant="outline" className="w-full" onClick={() => setShowAllSessions(!showAllSessions)}>
                {showAllSessions ? "Show Recent Sessions" : "View All Sessions"}
              </Button>
            </div>
          ) : (
            <div className="text-center py-8 border rounded-lg">
              <p className="text-gray-500">No practice sessions yet</p>
              <Button onClick={() => setView("setup")} className="mt-4">
                Start Practicing
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Available Presentations</h2>
          {presentationsLoading ? (
            <p>Loading presentations...</p>
          ) : presentations.length > 0 ? (
            <div className="space-y-4">
              {presentations.slice(0, 5).map((p) => (
                <div
                  key={p.id}
                  className="border rounded-lg p-4 cursor-pointer hover:border-primary transition-colors"
                  onClick={() => {
                    setSelectedPresentationId(p.id);
                    setView("setup");
                  }}
                >
                  <h3 className="font-medium">{p.title}</h3>
                  <div className="flex justify-between mt-2">
                    <span className="text-sm text-gray-500">
                      {(Array.isArray(slides) ? slides.filter((s) => s.presentation_id === p.id).length : 0) || 0} slides
                    </span>
                    <span className="text-sm text-gray-500">Last edited {p.lastEditedAgo || "recently"}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 border rounded-lg">
              <p className="text-gray-500">No presentations available</p>
              <p className="text-sm text-gray-400 mt-2">Create a presentation first to start practicing</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col md:flex-row h-screen bg-gray-50">
      <Sidebar />
      <main className="flex-1 p-6 md:p-10 overflow-auto">
        {view === "setup" && renderSetup()}
        {view === "session" && renderSession()}
        {view === "results" && renderResults()}
        {!view && selectedSessionId && renderSessionDetails()}
        {!view && !selectedSessionId && renderHome()}
      </main>
    </div>
  );
}
