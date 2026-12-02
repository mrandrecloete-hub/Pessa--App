import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors } from '@/theme/tokens';
/** Progress ring. `progress` is 0..1 from real state. Layered strokes give the neon glow. */
export function Ring({ progress, size = 236, stroke = 12, tone = 'lime', children }: { progress: number; size?: number; stroke?: number; tone?: 'lime' | 'emerald'; children?: React.ReactNode }) {
  const r = (size - stroke) / 2 - 4, C = 2 * Math.PI * r, p = Math.min(1, Math.max(0, progress)), a = tone === 'lime' ? colors.lime : colors.emerald;
  const arc = { fill: 'none', strokeLinecap: 'round' as const, strokeDasharray: `${C * p} ${C}`, rotation: -90, originX: size / 2, originY: size / 2, cx: size / 2, cy: size / 2, r };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Defs><LinearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={colors.emerald} /><Stop offset="1" stopColor={tone === 'lime' ? colors.limeHi : colors.emerald} /></LinearGradient></Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} fill="none" />
        {p > 0 && <Circle {...arc} stroke={a} strokeOpacity={0.18} strokeWidth={stroke + 16} />}
        {p > 0 && <Circle {...arc} stroke={a} strokeOpacity={0.35} strokeWidth={stroke + 8} />}
        {p > 0 && <Circle {...arc} stroke="url(#rg)" strokeWidth={stroke} />}
      </Svg>
      {children}
    </View>
  );
}
export const RingLabel = ({ small, big }: { small: string; big: string }) => (
  <View style={{ alignItems: 'center' }}><Text style={{ color: colors.lime, letterSpacing: 3, fontWeight: '700', fontSize: 12 }}>{small}</Text><Text style={{ color: '#fff', fontSize: 64, fontWeight: '900', letterSpacing: -2, fontVariant: ['tabular-nums'] }}>{big}</Text></View>
);
