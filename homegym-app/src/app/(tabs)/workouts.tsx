import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Card, H1, H3, Muted, Pill, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { MediaImage } from '@/components/MediaImage';
import { WORKOUT_COVER } from '@/media';
import { WORKOUTS, workoutSeconds } from '@/data/workouts';
import { colors } from '@/theme/tokens';

export default function Workouts() {
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: 12, paddingBottom: 28, gap: 14 }}>
        <H1>Workouts</H1>
        <Muted>Starter sessions. Video demonstrations are not produced yet, so each exercise has written steps, a beginner option and a safety note.</Muted>
        {WORKOUTS.map((w) => (
          <Pressable key={w.id} accessibilityRole="button" accessibilityLabel={`${w.name}, ${w.level}, ${Math.ceil(workoutSeconds(w) / 60)} minutes`} onPress={() => router.push({ pathname: '/workout/[id]', params: { id: w.id } })}>
            <Card>
              {WORKOUT_COVER[w.id] && <MediaImage id={WORKOUT_COVER[w.id]} thumb label={`${w.name} cover`} style={{ height: 120, borderRadius: 16, marginBottom: 12 }} />}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ flex: 1, gap: 6 }}><H3>{w.name}</H3><Muted>{w.blurb}</Muted>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}><Pill label={w.level} on /><Pill label={`${Math.ceil(workoutSeconds(w) / 60)} min`} /><Pill label={w.equipment} /></View></View>
              <View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' }}><Icon name="play" size={20} /></View>
            </View></Card>
          </Pressable>))}
      </ScrollView>
    </Screen>
  );
}
