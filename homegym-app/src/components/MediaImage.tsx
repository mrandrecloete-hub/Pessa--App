import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { ActivityIndicator, Image, StyleProp, Text, View, ViewStyle } from 'react-native';
import { imageSource } from '@/media';
import { colors } from '@/theme/tokens';

/** Registry photo with a loading state and a branded fallback tile. The fallback shows when the id is not in the
 * registry or the file fails to decode. It is a plain tile, not a drawing standing in for a photograph. */
export function MediaImage({ id, thumb, label, style, children }: { id: string | null | undefined; thumb?: boolean; label: string; style?: StyleProp<ViewStyle>; children?: React.ReactNode }) {
  const source = id ? (thumb ? imageSource(id + '.thumb') ?? imageSource(id) : imageSource(id)) : null;
  const [state, setState] = useState<'loading' | 'ready' | 'error'>(source ? 'loading' : 'error');
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: '#050805' }, style]} accessible accessibilityRole="image" accessibilityLabel={state === 'error' ? `${label}. Photo not available.` : label}>
      {source && state !== 'error' && (
        <Image source={source} resizeMode="cover" style={{ position: 'absolute', width: '100%', height: '100%' }} onLoad={() => setState('ready')} onError={() => setState('error')} />)}
      {state === 'loading' && <View style={{ ...fill, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.lime} /></View>}
      {state === 'error' && (
        <LinearGradient colors={['#000000', '#06241a']} style={{ ...fill, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.text3, fontSize: 11, letterSpacing: 1.5 }}>PHOTO NOT AVAILABLE</Text>
        </LinearGradient>)}
      {children}
    </View>
  );
}
const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;
