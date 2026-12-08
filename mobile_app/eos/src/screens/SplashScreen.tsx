import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, Easing, StyleSheet } from 'react-native';
import { colors } from '../theme/dark';

const TRACK = 120;

export default function SplashScreen() {
  const logo = useRef(new Animated.Value(0)).current;   // 0 → 1 : fade + rise + scale
  const sub = useRef(new Animated.Value(0)).current;    // tagline + loader fade
  const glow = useRef(new Animated.Value(0)).current;   // soft breathing halo
  const slide = useRef(new Animated.Value(0)).current;  // loader sweep

  useEffect(() => {
    Animated.sequence([
      Animated.timing(logo, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(sub, { toValue: 1, duration: 450, useNativeDriver: true }),
    ]).start();
    const breathe = Animated.loop(Animated.sequence([
      Animated.timing(glow, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(glow, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    const sweep = Animated.loop(Animated.timing(slide, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }));
    breathe.start(); sweep.start();
    return () => { breathe.stop(); sweep.stop(); };
  }, []);

  return (
    <View style={s.screen}>
      <Animated.View style={[s.halo, {
        opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.8] }),
        transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] }) }],
      }]} />

      <Animated.Image
        source={require('../../assets/logo.png')}
        resizeMode="contain"
        style={[s.logo, {
          opacity: logo,
          transform: [
            { translateY: logo.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
            { scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
          ],
        }]}
      />

      <Animated.View style={{ opacity: sub, alignItems: 'center', gap: 22, marginTop: 26 }}>
        <Text style={s.tag}>FITNESS & PILATES</Text>
        <View style={s.track}>
          <Animated.View style={[s.thumb, {
            transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [-TRACK * 0.45, TRACK] }) }],
          }]} />
        </View>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 300, height: 300, borderRadius: 150, backgroundColor: 'rgba(201,162,39,0.10)' },
  logo: { width: 190, height: 55 },
  tag: { color: colors.gray, fontSize: 11, fontWeight: '600', letterSpacing: 4 },
  track: { width: TRACK, height: 2, borderRadius: 1, backgroundColor: 'rgba(245,244,240,0.10)', overflow: 'hidden' },
  thumb: { width: TRACK * 0.45, height: 2, borderRadius: 1, backgroundColor: colors.gold },
});
