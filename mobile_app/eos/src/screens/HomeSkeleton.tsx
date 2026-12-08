import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Shimmer, Sk } from '../components/Skeleton';
import { colors, cardShadow } from '../theme/dark';

// Wireframe of the Home screen, shown while its data loads (same spacing as the real layout).
export default function HomeSkeleton() {
  return (
    <Shimmer style={s.content}>
      {/* top bar: greeting + bell */}
      <View style={s.topbar}>
        <View style={{ gap: 8 }}>
          <Sk w={90} h={10} />
          <Sk w={170} h={22} r={8} />
        </View>
        <Sk w={46} h={46} r={23} />
      </View>

      {/* membership card */}
      <View style={[s.card, { gap: 14 }]}>
        <Sk w={150} h={12} />
        <Sk w={220} h={10} />
        <Sk h={8} r={4} style={{ marginTop: 10 }} />
        <View style={s.row}><Sk w={80} h={10} /><Sk w={60} h={10} /></View>
      </View>

      {/* weekly stats */}
      <View style={s.row}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[s.card, s.stat]}>
            <Sk w={36} h={20} r={6} />
            <Sk w={50} h={9} />
          </View>
        ))}
      </View>

      {/* today's classes */}
      <Sk w={130} h={14} />
      {[0, 1].map((i) => (
        <View key={i} style={[s.card, s.rowCard]}>
          <Sk w={52} h={52} r={14} />
          <View style={{ flex: 1, gap: 8 }}>
            <Sk w="70%" h={13} />
            <Sk w="45%" h={10} />
          </View>
          <Sk w={64} h={30} r={15} />
        </View>
      ))}

      {/* trainers */}
      <Sk w={100} h={14} />
      <View style={s.row}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={{ alignItems: 'center', gap: 8 }}>
            <Sk w={64} h={64} r={32} />
            <Sk w={50} h={9} />
          </View>
        ))}
      </View>
    </Shimmer>
  );
}

const s = StyleSheet.create({
  content: { flex: 1, padding: 20, paddingTop: 56, gap: 20 },
  topbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  card: { borderRadius: 20, padding: 18, backgroundColor: colors.charcoal2, ...cardShadow, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  stat: { flex: 1, alignItems: 'center', gap: 8, padding: 14 },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
});
