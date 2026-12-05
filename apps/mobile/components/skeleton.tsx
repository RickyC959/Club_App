import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useAppTheme } from '../lib/theme-context';

interface SkeletonViewProps {
  width?: number | string;
  height?: number | string;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonView({
  width = '100%',
  height = 16,
  borderRadius = 6,
  style,
}: SkeletonViewProps) {
  const { tokens } = useAppTheme();
  const anim = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 0.85,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0.35,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [anim]);

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height: height as any,
          borderRadius,
          backgroundColor: tokens.bgElevated,
          opacity: anim,
        },
        style,
      ]}
    />
  );
}

export function SkeletonCard({ count = 3 }: { count?: number }) {
  const { tokens } = useAppTheme();
  return (
    <View style={styles.cardListContainer}>
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.cardContainer,
            { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline },
          ]}
        >
          <SkeletonView height={140} borderRadius={8} style={{ marginBottom: 12 }} />
          <View style={styles.cardBody}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
              <SkeletonView width={100} height={14} />
              <SkeletonView width={60} height={14} />
            </View>
            <SkeletonView width="85%" height={20} style={{ marginBottom: 8 }} />
            <SkeletonView width="60%" height={14} style={{ marginBottom: 12 }} />
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <SkeletonView width={24} height={24} borderRadius={9999} />
              <SkeletonView width={120} height={14} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

export function SkeletonRow({ count = 5 }: { count?: number }) {
  const { tokens } = useAppTheme();
  return (
    <View style={styles.rowListContainer}>
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.rowContainer,
            { backgroundColor: tokens.bgSurface, borderColor: tokens.borderHairline },
          ]}
        >
          <SkeletonView width={48} height={48} borderRadius={9999} style={{ marginRight: 12 }} />
          <View style={{ flex: 1, gap: 6 }}>
            <SkeletonView width="65%" height={16} />
            <SkeletonView width="40%" height={12} />
          </View>
          <SkeletonView width={70} height={32} borderRadius={9999} />
        </View>
      ))}
    </View>
  );
}

export function SkeletonDetail() {
  const { tokens } = useAppTheme();
  return (
    <View style={[styles.detailContainer, { backgroundColor: tokens.bgApp }]}>
      <SkeletonView height={220} borderRadius={0} style={{ marginBottom: 16 }} />
      <View style={{ paddingHorizontal: 16, gap: 12 }}>
        <SkeletonView width={140} height={16} />
        <SkeletonView width="90%" height={26} />
        <View style={{ flexDirection: 'row', gap: 10, marginVertical: 8 }}>
          <SkeletonView width={90} height={32} borderRadius={9999} />
          <SkeletonView width={90} height={32} borderRadius={9999} />
        </View>
        <SkeletonView width="100%" height={80} borderRadius={10} />
        <SkeletonView width="100%" height={120} borderRadius={10} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardListContainer: {
    padding: 16,
    gap: 16,
  },
  cardContainer: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
  },
  cardBody: {
    gap: 4,
  },
  rowListContainer: {
    padding: 16,
    gap: 12,
  },
  rowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  detailContainer: {
    flex: 1,
  },
});
