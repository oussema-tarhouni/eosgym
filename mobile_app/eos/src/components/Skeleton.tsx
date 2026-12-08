import React, { createContext, useContext, useEffect, useRef } from 'react';
import { View, Animated, Easing, StyleProp, ViewStyle } from 'react-native';

const Ctx = createContext<Animated.Value | null>(null);

// Wrap a skeleton layout in <Shimmer>: every <Sk/> inside pulses in sync.
export function Shimmer({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  return <Ctx.Provider value={v}><View style={style}>{children}</View></Ctx.Provider>;
}

// A placeholder block (the "wireframe div").
export function Sk({ w, h, r = 10, style }: { w?: number | string; h: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const v = useContext(Ctx);
  const opacity = v ? v.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) : 1;
  return (
    <Animated.View style={[{ width: (w ?? '100%') as any, height: h, borderRadius: r, backgroundColor: 'rgba(245,244,240,0.09)', opacity }, style]} />
  );
}
