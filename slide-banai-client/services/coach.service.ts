import { apiRequest } from "@/lib/queryClient";

export interface PracticeMetrics {
  content_coverage: number;
  pace_score: number;
  clarity_score: number;
  eye_contact_score: number;
  overall_score: number;
}

export interface SlideFeedback {
  slide_number: number;
  slide_title: string;
  coverage_score: number;
  key_points_missed: string[];
  recommendations: string;
  delivery_notes: string;
}

export interface StructureAnalysis {
  adherence_to_outline: number;
  transitions: string;
  logical_flow: string;
  recommendations: string;
}

export interface DeliveryRecommendations {
  pace: string;
  emphasis: string;
  vocal_variety: string;
  body_language: string;
}

export interface PracticeAnalysis extends PracticeMetrics {
  feedback: string;
  strengths: string[];
  improvement_tips: { area: string; tip: string; importance: number }[];
  practice_exercises: string[];
  slide_by_slide_feedback?: SlideFeedback[];
  structure_analysis?: StructureAnalysis;
  coach_script?: string;
  delivery_recommendations?: DeliveryRecommendations;
}

/** Send a practice recording + transcript to the AI coach. */
async function analyzePractice(
  presentationId: number,
  transcript: string,
  videoBlob: Blob | null,
  duration: number,
): Promise<PracticeAnalysis> {
  const formData = new FormData();
  formData.append("presentationId", presentationId.toString());
  formData.append("transcript", transcript);
  formData.append("duration", duration.toString());
  if (videoBlob) formData.append("videoFile", videoBlob, "recording.webm");

  try {
    const res = await apiRequest("POST", "/api/coach/analyze", formData, { isFormData: true });
    return await res.json();
  } catch (err) {
    console.error("Error analyzing practice:", err);
    throw new Error("Failed to analyze practice session");
  }
}

/** Save the results of a practice session. */
async function savePracticeSession(
  presentationId: number,
  analysis: PracticeAnalysis,
  transcript: string,
  duration: number,
  screenshotUrl?: string | null,
) {
  try {
    const res = await apiRequest("POST", "/api/coach/sessions", {
      presentation_id: presentationId,
      content_coverage: analysis.content_coverage,
      pace_score: analysis.pace_score,
      clarity_score: analysis.clarity_score,
      eye_contact_score: analysis.eye_contact_score,
      overall_score: analysis.overall_score,
      feedback: analysis.feedback,
      transcript,
      duration,
      screenshot_url: screenshotUrl || null,
    });
    return await res.json();
  } catch (err) {
    console.error("Error saving practice session:", err);
    throw new Error("Failed to save practice session");
  }
}

async function generateDemoAnalysis(_presentationId: number, _transcript: string): Promise<PracticeAnalysis> {
  console.error("Demo mode is no longer supported");
  throw new Error("Demo mode is disabled. Please use the real AI analysis.");
}

export const coachService = {
  analyzePractice,
  savePracticeSession,
  generateDemoAnalysis,
};
