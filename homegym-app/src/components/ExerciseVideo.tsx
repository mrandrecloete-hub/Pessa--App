import { useVideoPlayer, VideoView } from 'expo-video';
import React from 'react';
import { Text, View } from 'react-native';
import { videoSource } from '@/media';
import { colors } from '@/theme/tokens';

/** Exercise demonstration video from the registry. No demonstration videos have been produced yet, so today
 * this always shows the honest "not available yet" panel. It plays the file as soon as one is added and the manifest rebuilt. */
export function ExerciseVideo({ id, name }: { id: string; name: string }) {
  const source = videoSource(id);
  if (source == null) {
    return (
      <View accessible accessibilityLabel={`Demonstration video for ${name} is not available yet`} style={{ aspectRatio: 16 / 9, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: '#050805', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <Text style={{ color: colors.text2, fontSize: 13, textAlign: 'center' }}>Video demonstration not available yet. Follow the written steps.</Text>
      </View>);
  }
  return <Playable source={source} name={name} />;
}
function Playable({ source, name }: { source: number; name: string }) {
  const player = useVideoPlayer(source, (p) => { p.loop = false; });
  return <VideoView player={player} nativeControls contentFit="contain" accessibilityLabel={`Demonstration video for ${name}`} style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 16, backgroundColor: '#000' }} />;
}
