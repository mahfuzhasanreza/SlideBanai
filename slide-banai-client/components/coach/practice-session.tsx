import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, Mic, MicOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { VideoRecorder } from "./video-recorder";
import type { PracticeSetupValues } from "./practice-setup";
import type { Presentation, Slide } from "@shared/schema";

export interface PracticeRecording {
  videoBlob: Blob | null;
  screenshot: string | null;
  transcript: string;
  duration: number;
  presentationId: number;
}

interface PracticeSessionProps {
  presentation: Presentation;
  config: PracticeSetupValues;
  slides: Slide[];
  onComplete: (recording: PracticeRecording) => void;
  onBack: () => void;
}

// Browser speech recognition (Chrome/Edge expose it as webkitSpeechRecognition)
type SpeechRecognitionLike = any;

export function PracticeSession({ presentation, config, slides, onComplete, onBack }: PracticeSessionProps) {
  const practiceSlides =
    config.practiceMode === "full"
      ? slides
          .filter((s) => s.presentation_id === presentation.id)
          .sort((a, b) => a.slide_number - b.slide_number)
      : slides
          .filter((s) => config.selectedSlideIds?.includes(s.id))
          .sort((a, b) => a.slide_number - b.slide_number);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [transcript, setTranscript] = useState("");
  const [showNotes] = useState(config.displaySettings.showNotes);
  const [isMuted, setIsMuted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const timerRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Live speech-to-text
  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SR && !recognitionRef.current) {
      const recognition = new SR();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";
      let finalText = "";
      recognition.onresult = (event: any) => {
        let interim = "";
        let final = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const text = event.results[i][0].transcript;
          if (event.results[i].isFinal) final += text + " ";
          else interim += text;
        }
        if (final) finalText += final;
        setTranscript(finalText + (interim || ""));
      };
      recognition.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
      };
      recognition.onend = () => {
        if (isRecording) {
          try {
            recognition.start();
            console.log("Restarted speech recognition");
          } catch (err) {
            console.error("Could not restart speech recognition", err);
          }
        }
      };
      recognitionRef.current = recognition;
    }

    if (isRecording && recognitionRef.current && !isMuted) {
      try {
        recognitionRef.current.start();
        console.log("Started speech recognition");
      } catch (err) {
        console.error("Could not start speech recognition", err);
      }
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
          console.log("Stopped speech recognition");
        } catch {
          /* ignore */
        }
      }
    };
  }, [isRecording, isMuted]);

  // Elapsed-time timer
  useEffect(() => {
    if (isRecording && !timerRef.current) {
      timerRef.current = window.setInterval(() => setElapsed((t) => t + 1), 1000);
    } else if (!isRecording && timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRecording]);

  // Strict timing: auto-advance slides
  useEffect(() => {
    if (isRecording && config.timerSettings.strictTiming) {
      const perSlide = config.timerSettings.perSlideDuration;
      const offset = startedAt ? (Date.now() - startedAt) / 1000 : 0;
      if (elapsed - offset >= perSlide && currentIndex < practiceSlides.length - 1) {
        setCurrentIndex((i) => i + 1);
      }
    }
  }, [
    elapsed,
    isRecording,
    config.timerSettings.strictTiming,
    config.timerSettings.perSlideDuration,
    currentIndex,
    practiceSlides.length,
    startedAt,
  ]);

  const currentSlide = practiceSlides[currentIndex];

  const handleStart = () => {
    setIsRecording(true);
    setStartedAt(Date.now());
    if (recognitionRef.current && !isMuted) {
      try {
        recognitionRef.current.start();
      } catch (err) {
        console.error("Error starting speech recognition:", err);
      }
    }
  };

  const handleStop = (videoBlob: Blob | null, screenshot: string | null) => {
    setIsRecording(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (err) {
        console.error("Error stopping speech recognition:", err);
      }
    }
    setIsProcessing(true);
    const recording: PracticeRecording = {
      videoBlob,
      screenshot,
      transcript: transcript || "No transcript available",
      duration: elapsed,
      presentationId: presentation.id,
    };
    setTimeout(() => onComplete(recording), 500);
  };

  const nextSlide = () => {
    if (currentIndex < practiceSlides.length - 1) setCurrentIndex((i) => i + 1);
  };
  const prevSlide = () => {
    if (currentIndex > 0) setCurrentIndex((i) => i - 1);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
    if (recognitionRef.current) {
      if (isMuted && isRecording) {
        try {
          recognitionRef.current.start();
        } catch {
          /* ignore */
        }
      } else if (!isMuted) {
        try {
          recognitionRef.current.stop();
        } catch {
          /* ignore */
        }
      }
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const slideProgress = (currentIndex / (practiceSlides.length - 1)) * 100;

  if (isProcessing) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-10">
        <div className="text-center space-y-4 max-w-md mx-auto">
          <h3 className="text-xl font-semibold">Processing Your Practice Session</h3>
          <p className="text-gray-600">Analyzing your presentation and preparing feedback...</p>
          <div className="w-full mt-4">
            <Progress value={75} className="h-2" />
          </div>
        </div>
      </div>
    );
  }

  const perSlide = config.timerSettings.perSlideDuration;
  const total = config.timerSettings.totalDuration;
  const timeProgress = config.timerSettings.strictTiming
    ? ((elapsed % perSlide) / perSlide) * 100
    : (elapsed / (total * 60)) * 100;

  const layoutClass = {
    side: "md:grid-cols-3 md:grid-rows-1",
    bottom: "grid-cols-1 grid-rows-2",
    overlay: "grid-cols-1 grid-rows-1",
  }[config.displaySettings.notesPosition];

  const fontClass = { small: "text-sm", medium: "text-base", large: "text-lg" }[config.displaySettings.fontSize];

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* Header: timer, mute, slide counter */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Clock className="h-5 w-5 text-gray-500" />
            <span className="font-mono">{formatTime(elapsed)}</span>
          </div>
          {config.timerSettings.strictTiming && (
            <div className="flex items-center space-x-2">
              <Badge variant="outline">{formatTime(perSlide - (elapsed % perSlide))} per slide</Badge>
            </div>
          )}
          <Button variant="ghost" size="sm" onClick={toggleMute} className={isMuted ? "text-destructive" : ""}>
            {isMuted ? <MicOff className="h-4 w-4 mr-1" /> : <Mic className="h-4 w-4 mr-1" />}
            {isMuted ? "Unmute" : "Mute"}
          </Button>
        </div>
        <div className="flex items-center space-x-2">
          <Badge>
            Slide {currentIndex + 1} of {practiceSlides.length}
          </Badge>
        </div>
      </div>

      {config.timerSettings.strictTiming && (
        <div className="w-full">
          <Progress value={timeProgress} className="h-1" indicatorClassName={timeProgress > 80 ? "bg-destructive" : ""} />
        </div>
      )}

      {/* Slide + notes */}
      <div className={`grid ${layoutClass} flex-1 gap-4`}>
        <div className={`flex-1 ${config.displaySettings.notesPosition === "side" ? "col-span-2" : "w-full"}`}>
          <Card className="h-full overflow-hidden">
            <CardContent className="p-0 h-full flex flex-col">
              <div
                className="flex-1 flex flex-col p-6 overflow-auto"
                style={{ backgroundColor: currentSlide?.background_color || "#ffffff" }}
              >
                <h2 className="text-2xl font-bold mb-4">{currentSlide?.title || `Slide ${currentIndex + 1}`}</h2>
                <div className="flex-1">
                  {currentSlide?.content && <div className="whitespace-pre-wrap">{currentSlide.content}</div>}
                </div>
              </div>
              {config.displaySettings.showProgress && (
                <div className="p-1">
                  <Progress value={slideProgress} className="h-1" />
                </div>
              )}
              <div className="flex justify-between p-2 bg-gray-50 border-t">
                <Button variant="outline" size="sm" onClick={prevSlide} disabled={currentIndex === 0}>
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>
                <Button variant="outline" size="sm" onClick={nextSlide} disabled={currentIndex === practiceSlides.length - 1}>
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {showNotes && config.displaySettings.notesPosition !== "overlay" && (
          <div className={config.displaySettings.notesPosition === "bottom" ? "w-full" : ""}>
            <Card className="h-full">
              <CardContent className="p-4 h-full overflow-auto">
                <h3 className="text-sm font-medium text-gray-500 mb-2">Speaker Notes</h3>
                <div className={`whitespace-pre-wrap ${fontClass}`}>
                  {currentSlide?.notes || "No notes for this slide."}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {showNotes && config.displaySettings.notesPosition === "overlay" && (
          <div className="absolute bottom-32 left-0 right-0 mx-auto w-full max-w-3xl p-4 bg-black/60 text-white rounded-md">
            <div className={`whitespace-pre-wrap max-h-40 overflow-auto ${fontClass}`}>
              {currentSlide?.notes || "No notes for this slide."}
            </div>
          </div>
        )}
      </div>

      {/* Live transcript */}
      <div className="border rounded-md p-4 bg-gray-50 overflow-auto">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-gray-500">Real-time Speech Transcript</h3>
          {isRecording && (
            <div className="flex items-center">
              <span className="inline-block w-2 h-2 bg-red-500 rounded-full mr-2 animate-pulse" />
              <span className="text-xs text-red-500">Recording speech...</span>
            </div>
          )}
        </div>
        <div className={`text-sm whitespace-pre-wrap ${isRecording ? "min-h-24" : "h-32"}`}>
          {transcript || (
            <span className="text-gray-400">
              {isRecording
                ? "Your speech will appear here in real-time as you speak..."
                : "Transcription will appear here when you start recording..."}
            </span>
          )}
        </div>
      </div>

      {/* Recorder */}
      <div className="grid grid-cols-1 gap-4">
        <div className="flex flex-col items-center">
          <VideoRecorder
            onStart={handleStart}
            onStop={handleStop}
            isRecording={isRecording}
            previewOnly={false}
            buttonOnly={false}
            backgroundBlur={config.recordingSettings.backgroundBlur}
            quality={config.recordingSettings.quality === "high" ? "high" : "standard"}
            className="max-w-xl w-full"
          />

          {isRecording && (
            <div className="mt-2 w-full max-w-xl bg-primary/10 p-3 rounded-md border border-primary/20">
              <h4 className="text-sm font-medium mb-1">Speech Guidance</h4>
              <ul className="text-xs space-y-1">
                {[
                  "Speak clearly and at a moderate pace",
                  "Make eye contact with the camera",
                  "Use hand gestures appropriately",
                  "Pause between key points for emphasis",
                ].map((tip) => (
                  <li key={tip} className="flex items-center">
                    <span className="inline-block w-2 h-2 bg-green-500 rounded-full mr-2" />
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-2 text-center">
            {isRecording ? (
              <div className="animate-pulse">
                <p className="text-sm font-medium text-red-500">Recording in progress...</p>
              </div>
            ) : (
              <p className="text-sm text-gray-600">Click the record button to start your practice session.</p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4">
        <Button variant="outline" onClick={onBack} disabled={isRecording}>
          <ChevronLeft className="h-4 w-4 mr-1" />
          Back to Setup
        </Button>
      </div>
    </div>
  );
}
