import { useEffect, useRef, useState } from "react";
import { Camera, Mic, MicOff, RefreshCw, Video, VideoOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface VideoRecorderProps {
  /** Controlled recording flag: flipping it starts/stops recording. */
  isRecording?: boolean;
  /** Only show the live camera preview. */
  previewOnly?: boolean;
  /** Only show the big record button. */
  buttonOnly?: boolean;
  onStart?: () => void;
  onStop?: (videoBlob: Blob | null, screenshot: string | null) => void;
  backgroundBlur?: boolean;
  quality?: "standard" | "high";
  className?: string;
}

export function VideoRecorder({
  isRecording: isRecordingProp = false,
  previewOnly = false,
  buttonOnly = false,
  onStart,
  onStop,
  backgroundBlur = false,
  quality = "standard",
  className = "",
}: VideoRecorderProps) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [, setRecordedVideo] = useState<Blob | null>(null);
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [startAfterInit, setStartAfterInit] = useState(false);
  const [isRecording, setIsRecording] = useState(isRecordingProp);

  const videoRef = useRef<HTMLVideoElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const constraints: MediaStreamConstraints = {
    video: {
      width: quality === "high" ? { ideal: 1280 } : { ideal: 640 },
      height: quality === "high" ? { ideal: 720 } : { ideal: 480 },
      frameRate: quality === "high" ? { ideal: 30 } : { ideal: 24 },
    },
    audio: true,
  };

  const startCamera = async () => {
    try {
      setError(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError("Your browser does not support camera access. Try using Chrome, Firefox, or Edge.");
        return;
      }
      try {
        const media = await navigator.mediaDevices.getUserMedia(constraints);
        if (backgroundBlur) {
          console.log("Background blur enabled (visual effect would be applied here)");
        }
        if (videoRef.current) videoRef.current.srcObject = media;
        setStream(media);
        streamRef.current = media;
        setCameraOn(true);
        setMicOn(true);
      } catch (err: any) {
        console.error("Error accessing camera:", err);
        if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
          setError("Camera access was denied. Please allow camera access in your browser settings.");
        } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
          setError("No camera detected. Please connect a camera and try again.");
        } else if (err.name === "NotReadableError" || err.name === "TrackStartError") {
          setError("Your camera is already in use by another application.");
        } else {
          setError(`Unable to access camera: ${err.message || "Unknown error"}`);
        }
      }
    } catch (err: any) {
      console.error("Unexpected error:", err);
      setError(`Unexpected error: ${err.message || "Unknown error"}`);
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
    setStream(null);
    streamRef.current = null;
  };

  const toggleCamera = () => (cameraOn ? stopCamera() : startCamera());

  const toggleMic = () => {
    if (!streamRef.current) return;
    streamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !t.enabled;
    });
    setMicOn(!micOn);
  };

  const takeScreenshot = (): string | null => {
    if (videoRef.current) {
      const canvas = document.createElement("canvas");
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/png");
        setScreenshot(dataUrl);
        return dataUrl;
      }
    }
    return null;
  };

  const startRecording = async () => {
    if (!streamRef.current) {
      console.log("No stream available, initializing camera first");
      try {
        await startCamera();
        setStartAfterInit(true);
      } catch (err) {
        console.error("Failed to initialize camera:", err);
        setError("Could not access camera. Please check permissions and try again.");
      }
      return;
    }

    console.log("Starting recording with stream:", streamRef.current.id);
    chunksRef.current = [];

    try {
      let recorder: MediaRecorder | null = null;
      try {
        const bitrate = quality === "high" ? 2_500_000 : 1_000_000;
        // Try codecs from best to most compatible
        const candidates = [
          { mimeType: "video/webm;codecs=vp9,opus", name: "vp9", fail: "VP9 codec not supported, trying VP8" },
          { mimeType: "video/webm;codecs=vp8,opus", name: "vp8", fail: "VP8 codec not supported, trying generic WebM" },
          { mimeType: "video/webm", name: "webm", fail: "WebM format not supported, trying default recorder" },
        ];
        let codec = "default";
        for (const c of candidates) {
          try {
            recorder = new MediaRecorder(streamRef.current, { mimeType: c.mimeType, videoBitsPerSecond: bitrate });
            codec = c.name;
            break;
          } catch {
            console.log(c.fail);
          }
        }
        if (!recorder) {
          recorder = new MediaRecorder(streamRef.current);
          codec = "default";
        }
        console.log(`Using ${codec} codec for recording`);
      } catch (err) {
        console.error("Failed to initialize MediaRecorder:", err);
        setError("Your browser does not support recording. Please try a different browser.");
        return;
      }

      if (!recorder) {
        console.error("MediaRecorder initialization failed");
        setError("Failed to initialize recording. Please try again.");
        return;
      }

      const rec = recorder;
      rec.ondataavailable = (e) => {
        console.log("Data available, size:", e.data?.size);
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        console.log("Recording stopped, chunks:", chunksRef.current.length);
        let blob: Blob | null = null;
        if (chunksRef.current.length > 0) {
          blob = new Blob(chunksRef.current, { type: rec.mimeType || "video/webm" });
          setRecordedVideo(blob);
          console.log("Video blob created, size:", blob.size);
        } else {
          console.warn("No data chunks recorded");
        }
        const shot = takeScreenshot();
        if (onStop) {
          console.log("Calling onStop callback");
          onStop(blob, shot || screenshot);
        }
        setIsRecording(false);
      };
      rec.onerror = (e) => {
        console.error("MediaRecorder error:", e);
        setError("An error occurred during recording.");
        setIsRecording(false);
      };

      recorderRef.current = rec;
      rec.start(1000);
      console.log("MediaRecorder started");
      setIsRecording(true);
      if (onStart) {
        console.log("Calling onStart callback");
        onStart();
      }
    } catch (err) {
      console.error("Error starting recording:", err);
      setError("Failed to start recording. Your browser may not support this feature.");
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && isRecording) recorderRef.current.stop();
  };

  const resetRecorder = () => {
    setRecordedVideo(null);
    setScreenshot(null);
    stopCamera();
    setIsRecording(false);
  };

  // Follow the controlled isRecording prop
  useEffect(() => {
    if (isRecordingProp !== isRecording) {
      if (isRecordingProp) startRecording();
      else if (isRecording) stopRecording();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecordingProp]);

  // Turn on the camera when the full recorder is shown
  useEffect(() => {
    if (!buttonOnly && !previewOnly) startCamera();
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buttonOnly, previewOnly]);

  // Start recording once the camera finished initializing
  useEffect(() => {
    if (startAfterInit && streamRef.current) {
      startRecording();
      setStartAfterInit(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startAfterInit, stream]);

  const recordButton = (disabled = false) => (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            size="lg"
            variant={isRecording ? "destructive" : "default"}
            onClick={isRecording ? stopRecording : startRecording}
            className={`rounded-full w-16 h-16 flex items-center justify-center ${isRecording ? "animate-pulse" : ""}`}
            disabled={disabled}
          >
            {isRecording ? (
              <div className="h-6 w-6 rounded-sm bg-white" />
            ) : (
              <div className="h-6 w-6 rounded-full bg-destructive" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>{isRecording ? "Stop Recording" : "Start Recording"}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );

  const overlayButton = (onClick: () => void, icon: React.ReactNode, label: string) => (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="secondary"
            size="icon"
            className="bg-black/50 hover:bg-black/70 text-white rounded-full w-8 h-8"
            onClick={onClick}
          >
            {icon}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>{label}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );

  if (buttonOnly) {
    return <div className="flex flex-col items-center">{recordButton()}</div>;
  }

  if (previewOnly) {
    return (
      <div className="relative rounded-md overflow-hidden w-full max-w-md mx-auto aspect-video bg-black">
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
      </div>
    );
  }

  return (
    <div className={`flex flex-col items-center ${className}`}>
      {error && <div className="text-destructive text-sm mb-2">{error}</div>}

      <div className="relative rounded-md overflow-hidden w-full max-w-xl mx-auto aspect-video bg-black mb-3">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover ${backgroundBlur ? "backdrop-blur" : ""}`}
        />
        <div className="absolute bottom-2 left-2 flex space-x-2">
          {overlayButton(
            toggleCamera,
            cameraOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />,
            cameraOn ? "Turn Camera Off" : "Turn Camera On",
          )}
          {overlayButton(
            toggleMic,
            micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />,
            micOn ? "Mute Microphone" : "Unmute Microphone",
          )}
          {overlayButton(takeScreenshot, <Camera className="h-4 w-4" />, "Take Screenshot")}
        </div>
      </div>

      <div className="flex items-center space-x-2">
        {recordButton(!cameraOn)}
        {!isRecording && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="icon" onClick={resetRecorder} className="rounded-full">
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Reset Recorder</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
    </div>
  );
}
