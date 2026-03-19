import { getSupabaseClient } from '@/template';
import { FunctionsHttpError } from '@supabase/supabase-js';

export interface AnalysisResult {
  question: string;
  answer: string;
  raw: string;
}

async function invokeFunction(body: object): Promise<{ data: AnalysisResult | null; error: string | null }> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.functions.invoke('analyze-screenshot', { body });

  if (error) {
    let errorMessage = error.message;
    if (error instanceof FunctionsHttpError) {
      try {
        const statusCode = error.context?.status ?? 500;
        const textContent = await error.context?.text();
        errorMessage = `[Code: ${statusCode}] ${textContent || error.message || 'Unknown error'}`;
      } catch {
        errorMessage = error.message || 'Failed to read response';
      }
    }
    return { data: null, error: errorMessage };
  }

  const raw = data?.result ?? '';
  const questionMatch = raw.match(/ПИТАННЯ:\s*(.+?)(?=ВІДПОВІДЬ:|$)/si);
  const answerMatch = raw.match(/ВІДПОВІДЬ:\s*(.+?)(?=ПОЯСНЕННЯ:|$)/si);
  const explainMatch = raw.match(/ПОЯСНЕННЯ:\s*(.+?)$/si);

  const question = questionMatch?.[1]?.trim() ?? '';
  const answerRaw = answerMatch?.[1]?.trim() ?? '';
  const explanation = explainMatch?.[1]?.trim() ?? '';
  const answer = explanation
    ? `${answerRaw}\n\n${explanation}`
    : answerRaw || raw.trim();

  return { data: { question, answer, raw }, error: null };
}

/** Analyze text extracted from WebView, optionally with embedded image URLs */
export async function analyzeText(
  pageText: string,
  imageUrls: string[] = []
): Promise<{ data: AnalysisResult | null; error: string | null }> {
  return invokeFunction({ pageText, imageUrls });
}

/** Analyze an image (base64) taken from the camera or gallery */
export async function analyzeImage(
  imageBase64: string,
  mimeType = 'image/jpeg'
): Promise<{ data: AnalysisResult | null; error: string | null }> {
  return invokeFunction({ imageBase64, mimeType });
}
