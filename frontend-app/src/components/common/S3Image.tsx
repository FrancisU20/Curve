import React, { useRef, useState, useEffect } from 'react';
import { Animated, ImageResizeMode, StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '@/theme';

interface Props {
  uri: string;
  style?: ViewStyle | object;
  resizeMode?: ImageResizeMode;
}

export function S3Image({ uri, style, resizeMode = 'cover' }: Props) {
  const [loaded, setLoaded]     = useState(false);
  const imgOpacity              = useRef(new Animated.Value(0)).current;
  const shimmerOpacity          = useRef(new Animated.Value(0.4)).current;
  const shimmerAnim             = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    shimmerAnim.current = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerOpacity, { toValue: 1,   duration: 700, useNativeDriver: true }),
        Animated.timing(shimmerOpacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ])
    );
    shimmerAnim.current.start();
    return () => shimmerAnim.current?.stop();
  }, []);

  const handleLoad = () => {
    shimmerAnim.current?.stop();
    setLoaded(true);
    Animated.timing(imgOpacity, { toValue: 1, duration: 250, useNativeDriver: true }).start();
  };

  return (
    <View style={[style as ViewStyle, styles.container]}>
      {!loaded && (
        <Animated.View
          style={[StyleSheet.absoluteFill, styles.shimmer, { opacity: shimmerOpacity }]}
        />
      )}
      <Animated.Image
        source={{ uri }}
        style={[StyleSheet.absoluteFill, { opacity: imgOpacity }]}
        resizeMode={resizeMode}
        onLoad={handleLoad}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden' },
  shimmer:   { backgroundColor: colors.beige100 },
});
