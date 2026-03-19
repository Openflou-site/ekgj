import React, { useRef } from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  Animated,
  ActivityIndicator,
} from 'react-native';

interface Props {
  onPress: () => void;
  isLoading: boolean;
  bottomInset?: number;
}

export default function GhostButton({ onPress, isLoading, bottomInset = 0 }: Props) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.85,
      useNativeDriver: true,
      tension: 200,
      friction: 10,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 200,
      friction: 10,
    }).start();
    onPress();
  };

  return (
    <Animated.View
      style={[
        styles.wrapper,
        { bottom: bottomInset + 24, transform: [{ scale: scaleAnim }] },
      ]}
    >
      <TouchableOpacity
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={styles.button}
        activeOpacity={1}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        disabled={isLoading}
      >
        {isLoading ? (
          <ActivityIndicator size="small" color="rgba(66,133,244,0.9)" />
        ) : (
          <Text style={styles.icon}>G</Text>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    right: 14,
    zIndex: 100,
  },
  button: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(20, 24, 40, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(66, 133, 244, 0.5)',
    shadowColor: '#4285F4',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  icon: {
    color: 'rgba(66, 133, 244, 0.85)',
    fontSize: 14,
    fontWeight: '700',
  },
});
