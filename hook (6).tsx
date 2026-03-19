import { useState, useCallback, useRef } from 'react';
import {
  analyzeText as analyzeTextService,
  analyzeImage as analyzeImageService,
  AnalysisResult,
} from '@/services/aiService';
import * as ImagePicker from 'expo-image-picker';

export function useScreenAnalyzer() {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetTimer = (ms = 18000) => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setShowResult(false);
      setResult(null);
      setError(null);
    }, ms);
  };

  const startAnalysis = () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    setIsAnalyzing(true);
    setError(null);
    setShowResult(true);
    setResult(null);
  };

  const finishAnalysis = (data: AnalysisResult | null, err: string | null) => {
    setIsAnalyzing(false);
    if (err) setError(err);
    else setResult(data);
    resetTimer();
  };

  /** Analyse text extracted from WebView JS injection, optionally with embedded image URLs */
  const analyzeText = useCallback(async (text: string, imageUrls: string[] = []) => {
    if (isAnalyzing) return;
    startAnalysis();
    const { data, error: err } = await analyzeTextService(text, imageUrls);
    finishAnalysis(data, err);
  }, [isAnalyzing]);

  /** Open camera → take photo → send to Gemini Vision */
  const analyzeFromCamera = useCallback(async () => {
    if (isAnalyzing) return;

    // Request camera permission
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      setError('Дозвіл на камеру не надано');
      setShowResult(true);
      resetTimer(5000);
      return;
    }

    const pickerResult = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
      base64: true,
      allowsEditing: false,
    });

    if (pickerResult.canceled || !pickerResult.assets?.[0]?.base64) return;

    const asset = pickerResult.assets[0];
    startAnalysis();

    const mimeType = asset.mimeType || 'image/jpeg';
    const { data, error: err } = await analyzeImageService(asset.base64!, mimeType);
    finishAnalysis(data, err);
  }, [isAnalyzing]);

  /** Open gallery → pick image → send to Gemini Vision */
  const analyzeFromGallery = useCallback(async () => {
    if (isAnalyzing) return;

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      setError('Дозвіл на галерею не надано');
      setShowResult(true);
      resetTimer(5000);
      return;
    }

    const pickerResult = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
      base64: true,
      allowsEditing: false,
    });

    if (pickerResult.canceled || !pickerResult.assets?.[0]?.base64) return;

    const asset = pickerResult.assets[0];
    startAnalysis();

    const mimeType = asset.mimeType || 'image/jpeg';
    const { data, error: err } = await analyzeImageService(asset.base64!, mimeType);
    finishAnalysis(data, err);
  }, [isAnalyzing]);

  const dismiss = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    setShowResult(false);
    setResult(null);
    setError(null);
  }, []);

  return {
    isAnalyzing,
    result,
    showResult,
    error,
    analyzeText,
    analyzeFromCamera,
    analyzeFromGallery,
    dismiss,
  };
}
