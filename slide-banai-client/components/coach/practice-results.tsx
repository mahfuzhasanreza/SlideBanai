import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CirclePause,
  CirclePlay,
  Clock,
  Download,
  Repeat,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import ProgressWithText from "@/components/progress-with-text";
import { ImprovementTips } from "./improvement-tips";
import type {
  DeliveryRecommendations,
  PracticeMetrics,
  SlideFeedback,
  StructureAnalysis,
} from "@/services/coach.service";

interface PracticeResultsProps {
  videoBlob?: Blob | null;
  videoUrl?: string;
  screenshot?: string | null;
  transcript: string;
  presentationTitle: string;
  duration: number;
  date: Date;
  metrics: PracticeMetrics;
  feedback: string;
  strengths: string[];
  improvement_tips: { area: string; tip: string; importance: number }[];
  practice_exercises: string[];
  slide_by_slide_feedback?: SlideFeedback[];
  structure_analysis?: StructureAnalysis;
  coach_script?: string;
  delivery_recommendations?: DeliveryRecommendations;
  isDemoMode?: boolean;
  onBack: () => void;
  onTryAgain: () => void;
}

export function PracticeResults({
  videoBlob,
  videoUrl,
  screenshot,
  transcript,
  presentationTitle,
  duration,
  date,
  metrics,
  feedback,
  strengths,
  improvement_tips,
  practice_exercises,
  slide_by_slide_feedback = [],
  structure_analysis,
  coach_script,
  delivery_recommendations,
  onBack,
  onTryAgain,
}: PracticeResultsProps) {
  const [activeTab, setActiveTab] = useState("overview");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoSrc] = useState(() => (videoBlob ? URL.createObjectURL(videoBlob) : videoUrl));

  const formatDuration = (seconds: number) => `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  const formatDate = (d: Date) =>
    d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) videoRef.current.pause();
    else videoRef.current.play();
    setIsPlaying(!isPlaying);
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsMuted(!isMuted);
  };

  useEffect(() => {
    return () => {
      if (videoSrc && videoBlob) URL.revokeObjectURL(videoSrc);
    };
  }, [videoSrc, videoBlob]);

  const downloadRecording = () => {
    if (!videoSrc) return;
    const a = document.createElement("a");
    a.href = videoSrc;
    a.download = `${presentationTitle.replace(/\s+/g, "_")}_practice_${new Date().toISOString().split("T")[0]}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const shareResults = () => {
    alert("Sharing functionality is not implemented yet");
  };

  const hasDetailed = slide_by_slide_feedback.length > 0;

  const scoreCard = (title: string, label: string, value: number, footer?: string) => (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ProgressWithText label={label} value={value} showPercentage size="lg" colorByValue />
      </CardContent>
      {footer !== undefined && (
        <CardFooter className="pt-0 pb-4 px-6">
          <p className="text-sm text-gray-600">{footer}</p>
        </CardFooter>
      )}
    </Card>
  );

  const infoBox = (title: string, text?: string) => (
    <div className="p-4 rounded-md bg-gray-50">
      <h4 className="text-sm font-medium text-gray-700 mb-2">{title}</h4>
      <p className="text-sm text-gray-600">{text}</p>
    </div>
  );

  return (
    <div className="flex flex-col space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <Button variant="ghost" size="sm" onClick={onBack} className="mr-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <h2 className="text-xl font-semibold">Practice Results</h2>
        </div>
        <div className="flex items-center space-x-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="sm" onClick={downloadRecording} disabled={!videoSrc}>
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Download recording</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="sm" onClick={shareResults}>
                  <Share2 className="h-4 w-4 mr-2" />
                  Share
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Share your results</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <Button onClick={onTryAgain}>
            <Repeat className="h-4 w-4 mr-2" />
            Practice Again
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex justify-between">
            <div>
              <CardTitle>{presentationTitle}</CardTitle>
              <CardDescription>Practice Session</CardDescription>
            </div>
            <div className="flex flex-col items-end text-sm text-gray-500">
              <div className="flex items-center">
                <Clock className="h-4 w-4 mr-1" />
                <span>{formatDuration(duration)}</span>
              </div>
              <span>{formatDate(date)}</span>
            </div>
          </div>
        </CardHeader>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className={`w-full grid ${hasDetailed ? "grid-cols-4" : "grid-cols-3"}`}>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="recording">Recording</TabsTrigger>
          <TabsTrigger value="transcript">Transcript</TabsTrigger>
          {hasDetailed && (
            <TabsTrigger value="detailed-coach" className="flex items-center gap-1">
              <Sparkles className="h-4 w-4" />
              <span>Detailed Coach</span>
            </TabsTrigger>
          )}
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {scoreCard("Content Coverage", "Content Covered", metrics.content_coverage)}
            {scoreCard("Speaking Clarity", "Clarity Score", metrics.clarity_score)}
            {scoreCard("Pacing", "Pace Score", metrics.pace_score)}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {scoreCard("Overall Performance", "Overall Score", metrics.overall_score, feedback)}
            {scoreCard("Eye Contact", "Eye Contact Score", metrics.eye_contact_score)}
          </div>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Coach Tips</CardTitle>
              <CardDescription>Personalized recommendations to improve your presentation skills</CardDescription>
            </CardHeader>
            <CardContent>
              <ImprovementTips
                improvementTips={improvement_tips}
                strengths={strengths}
                practiceExercises={practice_exercises}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Recording */}
        <TabsContent value="recording" className="space-y-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Practice Recording</CardTitle>
              <CardDescription>Review your presentation to identify areas for improvement</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center">
              {videoSrc ? (
                <div className="relative w-full max-w-3xl mx-auto">
                  <video
                    ref={videoRef}
                    src={videoSrc}
                    className="w-full rounded-md"
                    onTimeUpdate={() => videoRef.current && setCurrentTime(Math.floor(videoRef.current.currentTime))}
                    onEnded={() => setIsPlaying(false)}
                  />
                  <div className="mt-4 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Button variant="outline" size="icon" onClick={togglePlay}>
                        {isPlaying ? <CirclePause className="h-5 w-5" /> : <CirclePlay className="h-5 w-5" />}
                      </Button>
                      <Button variant="outline" size="icon" onClick={toggleMute}>
                        {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                      </Button>
                      <span className="text-sm font-mono">
                        {formatDuration(currentTime)} / {formatDuration(duration)}
                      </span>
                    </div>
                    <Button variant="outline" size="sm" onClick={downloadRecording}>
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 border rounded-md w-full">
                  <p className="text-gray-500">Video recording not available</p>
                  {screenshot && (
                    <div className="mt-6">
                      <h4 className="text-sm font-medium mb-2">Screenshot</h4>
                      <img src={screenshot} alt="Practice Screenshot" className="max-w-full max-h-64 mx-auto rounded-md" />
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Transcript */}
        <TabsContent value="transcript" className="space-y-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Speech Transcript</CardTitle>
              <CardDescription>Full text transcript of your practice session</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="bg-gray-50 p-4 rounded-md max-h-[500px] overflow-y-auto">
                <p className="whitespace-pre-wrap">{transcript}</p>
              </div>
            </CardContent>
            <CardFooter className="flex justify-end pt-0">
              <div className="text-sm text-gray-500 flex items-center">
                <Badge variant="outline">{transcript.split(/\s+/).length} words</Badge>
              </div>
            </CardFooter>
          </Card>
        </TabsContent>

        {/* Detailed coach */}
        {hasDetailed && (
          <TabsContent value="detailed-coach" className="space-y-6">
            {coach_script && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-primary" />
                    AI Coach Script
                  </CardTitle>
                  <CardDescription>Personalized coaching session for your SlideBanai presentation</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="bg-primary/5 p-6 rounded-md border border-primary/10">
                    <p className="whitespace-pre-wrap text-gray-700 leading-relaxed">{coach_script}</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {structure_analysis && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">Structure Analysis</CardTitle>
                  <CardDescription>Evaluation of how well your presentation followed the intended structure</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-3 items-center">
                    <div className="flex-1">
                      <ProgressWithText
                        label="Adherence to Outline"
                        value={structure_analysis.adherence_to_outline}
                        showPercentage
                        size="lg"
                        colorByValue
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                    {infoBox("Transitions", structure_analysis.transitions)}
                    {infoBox("Logical Flow", structure_analysis.logical_flow)}
                  </div>
                  <div className="mt-2 p-4 rounded-md bg-gray-50">
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Recommendations</h4>
                    <p className="text-sm text-gray-600">{structure_analysis.recommendations}</p>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Slide-by-Slide Feedback</CardTitle>
                <CardDescription>Detailed analysis of how you covered each slide in your presentation</CardDescription>
              </CardHeader>
              <CardContent>
                <Accordion type="single" collapsible className="w-full">
                  {slide_by_slide_feedback.map((slide, i) => (
                    <AccordionItem key={i} value={`slide-${slide.slide_number}`}>
                      <AccordionTrigger className="hover:no-underline">
                        <div className="flex items-center justify-between w-full pr-4">
                          <div className="flex items-center gap-3">
                            <Badge variant="outline" className="h-6 w-6 flex items-center justify-center p-0">
                              {slide.slide_number}
                            </Badge>
                            <span className="font-medium">{slide.slide_title}</span>
                          </div>
                          <div className="w-20">
                            <ProgressWithText label="Coverage" value={slide.coverage_score} showPercentage size="sm" colorByValue />
                          </div>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="pt-2 pb-4 px-4 space-y-3">
                          <div>
                            <h4 className="text-sm font-medium text-gray-700 mb-1">Recommendations</h4>
                            <p className="text-sm text-gray-600">{slide.recommendations}</p>
                          </div>
                          {slide.key_points_missed.length > 0 && (
                            <div>
                              <h4 className="text-sm font-medium text-gray-700 mb-1">Key Points Missed</h4>
                              <ul className="text-sm text-gray-600 list-disc pl-5 space-y-1">
                                {slide.key_points_missed.map((p, j) => (
                                  <li key={j}>{p}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          <div>
                            <h4 className="text-sm font-medium text-gray-700 mb-1">Delivery Notes</h4>
                            <p className="text-sm text-gray-600">{slide.delivery_notes}</p>
                          </div>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </CardContent>
            </Card>

            {delivery_recommendations && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">Delivery Recommendations</CardTitle>
                  <CardDescription>Specific recommendations to enhance your presentation delivery</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {infoBox("Pace", delivery_recommendations.pace)}
                    {infoBox("Emphasis", delivery_recommendations.emphasis)}
                    {infoBox("Vocal Variety", delivery_recommendations.vocal_variety)}
                    {infoBox("Body Language", delivery_recommendations.body_language)}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
