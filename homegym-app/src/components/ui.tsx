import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, glow, radius, space, type } from '@/theme/tokens';

export function Screen({ children, glowTop = true, pad = true, bottom = false }: { children: React.ReactNode; glowTop?: boolean; pad?: boolean; bottom?: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {glowTop && <LinearGradient pointerEvents="none" colors={['rgba(183,255,0,0.22)', 'rgba(0,210,106,0.08)', 'transparent']} style={StyleSheet.absoluteFill} start={{ x: 0.9, y: 0 }} end={{ x: 0.3, y: 0.6 }} />}
      <SafeAreaView style={{ flex: 1, paddingHorizontal: pad ? space.md + 2 : 0 }} edges={bottom ? ['top', 'bottom'] : ['top']}>{children}</SafeAreaView>
    </View>
  );
}
export function Card({ children, hot, style }: { children: React.ReactNode; hot?: boolean; style?: StyleProp<ViewStyle> }) {
  // The gradient sits behind the content instead of wrapping it, so layout is plain Views on every device.
  return (
    <View style={[{ borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: hot ? colors.borderStrong : colors.border, backgroundColor: '#0B0F07' }, hot && glow(colors.lime, 18), style]}>
      <LinearGradient pointerEvents="none" colors={['rgba(30,40,18,0.92)', 'rgba(7,10,5,0.95)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={{ padding: space.md - 2 }}>{children}</View>
    </View>
  );
}
export function Button({ title, onPress, variant = 'primary', disabled, a11y }: { title: string; onPress: () => void; variant?: 'primary' | 'ghost'; disabled?: boolean; a11y?: string }) {
  const primary = variant === 'primary';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y ?? title} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ height: 52, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: primary ? '#B7FF00' : '#0A0E06', opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, primary && glow(colors.lime, 16), !primary && { borderWidth: 1, borderColor: colors.borderStrong }]}>
      <LinearGradient pointerEvents="none" colors={primary ? ['#E3FF6B', '#B7FF00', '#7FC400'] : ['#171F0E', '#0A0E06']} style={StyleSheet.absoluteFill} />
      <Text style={{ color: primary ? '#0A1200' : colors.lime, fontSize: 16, fontWeight: '800' }}>{title}</Text>
    </Pressable>
  );
}
export const H1 = ({ children }: { children: React.ReactNode }) => <Text style={[type.h1, { color: colors.text }]}>{children}</Text>;
export const H2 = ({ children }: { children: React.ReactNode }) => <Text style={[type.h2, { color: colors.text }]}>{children}</Text>;
export const H3 = ({ children }: { children: React.ReactNode }) => <Text style={[type.h3, { color: colors.text }]}>{children}</Text>;
export const Muted = ({ children, style }: { children: React.ReactNode; style?: object }) => <Text style={[type.small, { color: colors.text2, lineHeight: 18 }, style]}>{children}</Text>;
export function Tile({ label, value }: { label: string; value: string }) {
  return (<Card style={{ flex: 1 }}><Text style={{ color: colors.text2, fontSize: 11 }}>{label}</Text><Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', marginTop: 4 }}>{value}</Text></Card>);
}
export function Pill({ label, on }: { label: string; on?: boolean }) {
  return (<View style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: on ? colors.lime : 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: on ? 'transparent' : 'rgba(255,255,255,0.1)' }}><Text style={{ color: on ? '#0A1200' : colors.text2, fontSize: 12, fontWeight: '700' }}>{label}</Text></View>);
}
