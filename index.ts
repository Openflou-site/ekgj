import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { AnalysisResult } from '@/services/aiService';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface Props {
  visible: boolean;
  isAnalyzing: boolean;
  result: AnalysisResult | null;
  error: string | null;
  onDismiss: () => void;
}

export default function AnswerOverlay({ visible, isAnalyzing, result, error, onDismiss }: Props) {
  const slideAnim = useRef(new Animated.Value(300)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          tension: 80,
          friction: 10,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 300,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  if (!visible && !isAnalyzing && !result && !error) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{ translateY: slideAnim }],
          opacity: opacityAnim,
          paddingBottom: insets.bottom + 8,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.geminiDot} />
          <Text style={styles.headerTitle}>Gemini AI</Text>
        </View>
        <TouchableOpacity onPress={onDismiss} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <MaterialIcons name="close" size={18} color="#aaa" />
        </TouchableOpacity>
      </View>

      {/* Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false} nestedScrollEnabled>
        {isAnalyzing && !result && (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#4285F4" />
            <Text style={styles.loadingText}>Аналізую питання...</Text>
          </View>
        )}

        {error && (
          <View style={styles.errorRow}>
            <MaterialIcons name="error-outline" size={16} color="#ff6b6b" />
            <Text style={styles.errorText}>Помилка: {error}</Text>
          </View>
        )}

        {result && (
          <>
            {result.question ? (
              <View style={styles.questionBox}>
                <Text style={styles.label}>ПИТАННЯ</Text>
                <Text style={styles.questionText}>{result.question}</Text>
              </View>
            ) : null}

            <View style={styles.answerBox}>
              <Text style={styles.answerLabel}>ВІДПОВІДЬ</Text>
              <Text style={styles.answerText}>{result.answer}</Text>
            </View>
          </>
        )}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(10, 12, 20, 0.97)',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: 280,
    minHeight: 80,
    borderTopWidth: 1,
    borderColor: 'rgba(66, 133, 244, 0.3)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  geminiDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4285F4',
  },
  headerTitle: {
    color: '#4285F4',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  closeBtn: {
    padding: 4,
  },
  content: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  loadingText: {
    color: '#888',
    fontSize: 14,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 8,
  },
  errorText: {
    color: '#ff6b6b',
    fontSize: 13,
    flex: 1,
  },
  questionBox: {
    marginBottom: 10,
  },
  label: {
    color: '#555',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  questionText: {
    color: '#bbb',
    fontSize: 13,
    lineHeight: 18,
  },
  answerBox: {
    backgroundColor: 'rgba(66, 133, 244, 0.1)',
    borderRadius: 10,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#4285F4',
    marginBottom: 8,
  },
  answerLabel: {
    color: '#4285F4',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 6,
  },
  answerText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
  },
});
