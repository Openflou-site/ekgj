import React, { useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useScreenAnalyzer } from '@/hooks/useScreenAnalyzer';
import AnswerOverlay from '@/components/AnswerOverlay';

const NAUROK_URL = 'https://naurok.ua/student/tests';

// Injected JS: deep extraction from naurok.ua test page
const EXTRACT_JS = `
(function() {
  try {
    function getText(el) {
      return el ? (el.innerText || el.textContent || '').trim() : '';
    }

    const qCandidates = [
      document.querySelector('[class*="question"] [class*="text"]'),
      document.querySelector('[class*="question"] p'),
      document.querySelector('[class*="task"] [class*="text"]'),
      document.querySelector('[class*="task"] p'),
      document.querySelector('.question-text'),
      document.querySelector('.question__text'),
      document.querySelector('[data-question]'),
      document.querySelector('[class*="QuestionText"]'),
      document.querySelector('[class*="question-body"]'),
    ];

    let question = '';
    for (const el of qCandidates) {
      const t = getText(el);
      if (t.length > 8) { question = t; break; }
    }

    const answerSelectors = [
      '[class*="answer"] [class*="text"]',
      '[class*="option"] [class*="text"]',
      '[class*="variant"] [class*="text"]',
      '[class*="choice"] [class*="text"]',
      '.answer-text',
      '.answer__text',
      '[class*="AnswerText"]',
      '[class*="answer-item"]',
      '[class*="answer_item"]',
    ];

    let options = [];
    for (const s of answerSelectors) {
      const els = document.querySelectorAll(s);
      if (els.length >= 2) {
        const texts = Array.from(els).map(e => getText(e)).filter(t => t.length > 0).slice(0, 8);
        if (texts.length >= 2) { options = texts; break; }
      }
    }

    let cleanText = '';
    if (!question || options.length < 2) {
      const body = document.body.cloneNode(true);
      const noise = body.querySelectorAll('nav, header, footer, script, style, [class*="nav"], [class*="menu"], [class*="header"], [class*="footer"], [class*="sidebar"], [class*="ad-"], [class*="banner"]');
      noise.forEach(n => n.remove());
      cleanText = (body.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 6000);
    }

    // Extract images embedded in the question area
    const imgSelectors = [
      '[class*="question"] img',
      '[class*="task"] img',
      '[class*="QuestionText"] img',
      '[class*="question-body"] img',
      '[class*="question-image"] img',
      '.question img',
      '[class*="q-image"] img',
    ];
    let imageUrls = [];
    for (const s of imgSelectors) {
      const imgs = document.querySelectorAll(s);
      if (imgs.length > 0) {
        const found = Array.from(imgs)
          .map(img => img.src || img.getAttribute('src') || '')
          .filter(src => src && (src.startsWith('http') || src.startsWith('data:')));
        if (found.length > 0) { imageUrls = found.slice(0, 4); break; }
      }
    }

    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'EXTRACTED',
      question,
      options,
      cleanText,
      imageUrls,
      url: window.location.href
    }));
  } catch(e) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ERROR', error: e.message }));
  }
})();
true;
`;

export default function MainScreen() {
  const insets = useSafeAreaInsets();
  const webViewRef = useRef<WebView>(null);

  const {
    isAnalyzing,
    result,
    showResult,
    error,
    analyzeText,
    dismiss,
  } = useScreenAnalyzer();

  const triggerExtract = useCallback(() => {
    if (isAnalyzing) return;
    webViewRef.current?.injectJavaScript(EXTRACT_JS);
  }, [isAnalyzing]);

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'EXTRACTED') {
        const parts: string[] = [];
        if (msg.question) parts.push(`ПИТАННЯ: ${msg.question}`);
        if (msg.options?.length >= 2) {
          parts.push(`ВАРІАНТИ ВІДПОВІДЕЙ:\n${msg.options.map((o: string, i: number) => `${String.fromCharCode(65 + i)}) ${o}`).join('\n')}`);
        }
        if ((!msg.question || msg.options?.length < 2) && msg.cleanText) {
          parts.push(`ЗМІСТ СТОРІНКИ:\n${msg.cleanText}`);
        }
        const text = parts.join('\n\n');
        const imageUrls: string[] = msg.imageUrls || [];
        analyzeText(text || 'Не вдалося знайти питання на сторінці.', imageUrls);
      }
    } catch (_) {}
  }, [analyzeText]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

      <WebView
        ref={webViewRef}
        source={{ uri: NAUROK_URL }}
        style={styles.flex}
        javaScriptEnabled
        domStorageEnabled
        allowsBackForwardNavigationGestures
        sharedCookiesEnabled
        cacheEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        originWhitelist={['*']}
        onMessage={handleMessage}
      />

      {/* FAB — solid blocking View prevents touch from passing to WebView beneath */}
      <View
        style={[styles.fabContainer, { bottom: insets.bottom + 24 }]}
        onStartShouldSetResponder={() => true}
      >
        <TouchableOpacity
          style={[styles.fab, isAnalyzing && styles.fabLoading]}
          onPress={triggerExtract}
          activeOpacity={0.82}
          disabled={isAnalyzing}
        >
          {isAnalyzing ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <MaterialIcons name="psychology" size={22} color="#fff" />
          )}
        </TouchableOpacity>
      </View>

      {/* Answer overlay */}
      <AnswerOverlay
        visible={showResult}
        isAnalyzing={isAnalyzing}
        result={result}
        error={error}
        onDismiss={dismiss}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  flex: { flex: 1 },
  fabContainer: {
    position: 'absolute',
    right: 16,
    width: 52,
    height: 52,
    zIndex: 100,
  },
  fab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#4285F4',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#4285F4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 10,
  },
  fabLoading: {
    backgroundColor: '#1a73e8',
  },
});
