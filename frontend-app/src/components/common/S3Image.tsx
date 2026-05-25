import React, { useRef, useState, useEffect } from 'react';
import { Animated, ImageResizeMode, StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '@/theme';
import { api } from '@/services/api';

interface Props {
  uri: string;
  style?: ViewStyle | object;
  resizeMode?: ImageResizeMode;
}

function needsPresignedUrl(uri: string): boolean {
  return uri.startsWith('s3://') ||
    (uri.startsWith('https://') && uri.includes('.s3.amazonaws.com/'));
}

export function S3Image({ uri, style, resizeMode = 'cover' }: Props) {
  const [resolvedUri, setResolvedUri] = useState<string | null>(null);
  const [loaded, setLoaded]           = useState(false);
  const imgOpacity                    = useRef(new Animated.Value(0)).current;
  const shimmerOpacity                = useRef(new Animated.Value(0.4)).current;
  const shimmerAnim                   = useRef<Animated.CompositeAnimation | null>(null);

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

  useEffect(() => {
    setLoaded(false);
    imgOpacity.setValue(0);

    const rawUri = uri.split('?')[0];

    if (!rawUri) return;

    if (needsPresignedUrl(rawUri)) {
      api.get<string>('/files/signed-url', { params: { uri: rawUri } })
        .then(res => setResolvedUri(res.data))
        .catch((e) => { console.warn('[S3Image] presigned URL fetch failed', e); setResolvedUri(null); });
    } else {
      setResolvedUri(uri);
    }
  }, [uri]);

  const handleLoad = () => {
    shimmerAnim.current?.stop();
    setLoaded(true);
    Animated.timing(imgOpacity, { toValue: 1, duration: 250, useNativeDriver: true }).start();
  };

  return (
    <View style={[style as ViewStyle, styles.container]}>
      {(!loaded || !resolvedUri) && (
        <Animated.View
          style={[StyleSheet.absoluteFill, styles.shimmer, { opacity: shimmerOpacity }]}
        />
      )}
      {resolvedUri && (
        <Animated.Image
          source={{ uri: resolvedUri }}
          style={[StyleSheet.absoluteFill, { opacity: imgOpacity }]}
          resizeMode={resizeMode}
          onLoad={handleLoad}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden' },
  shimmer:   { backgroundColor: colors.beige100 },
});
