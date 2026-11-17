import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { Colors } from '../theme/colors';

interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: any;
}

export function SkeletonBox({
  width = '100%',
  height = 18,
  borderRadius = 8,
  style,
}: SkeletonProps) {
  const opacityAnim = useRef(new Animated.Value(0.25)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacityAnim, {
          toValue: 0.65,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0.25,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacityAnim]);

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: Colors.charcoalLight,
          opacity: opacityAnim,
        },
        style,
      ]}
    />
  );
}

export function ProductSkeletonGrid() {
  return (
    <View style={styles.gridRow}>
      {[1, 2, 3, 4].map((key) => (
        <View key={key} style={styles.cardSkeleton}>
          <View style={styles.cardTopRow}>
            <SkeletonBox width={32} height={32} borderRadius={10} />
            <SkeletonBox width={50} height={16} borderRadius={8} />
          </View>
          <SkeletonBox width="85%" height={16} borderRadius={4} style={{ marginTop: 12 }} />
          <SkeletonBox width="60%" height={12} borderRadius={4} style={{ marginTop: 6 }} />
          <View style={styles.cardBottomRow}>
            <SkeletonBox width={60} height={20} borderRadius={6} />
            <SkeletonBox width={32} height={32} borderRadius={10} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 12,
  },
  cardSkeleton: {
    width: '48%',
    backgroundColor: Colors.onyx,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
  },
});
