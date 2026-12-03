import { router } from 'expo-router';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MediaImage } from '@/components/MediaImage';
import { WORKOUT_COVER } from '@/media';
import { Card, Button, H1, H2, H3, Muted, Screen, Tile } from '@/components/ui';
import { Ring } from '@/components/Ring';
import { allTime, weekStats } from '@/core/stats';
import { WORKOUTS, workoutSeconds } from '@/data/workouts';
import { useNow } from '@/hooks/use-now';
import { useApp } from '@/store/app-store';
import { colors, glow } from '@/theme/tokens';

export default function Home() {
  const { history, weeklyGoal, inProgress } = useApp();
  const now = useNow(), wk = weekStats(history, weeklyGoal, now), tot = allTime(history), next = WORKOUTS[0];
  const resumeName = inProgress ? WORKOUTS.find((w) => w.id === inProgress.workoutId)?.name : undefined;
  const dayLabel = (t: number) => ['S', 'M', 'T', 'W', 'T', 'F', 'S'][new Date(t).getDay()];
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: 12, paddingBottom: 28, gap: 16 }} showsVerticalScrollIndicator={false}>
        <View><H1>HomeGym Pro</H1><Muted>{new Date(now).toDateString()}</Muted></View>
        {resumeName && inProgress && (
          <Card hot><H3>Unfinished session</H3><Muted>{resumeName} was saved when the app closed.</Muted>
            <View style={{ marginTop: 12 }}><Button title="Resume" onPress={() => router.push({ pathname: '/workout/[id]', params: { id: inProgress.workoutId, resume: '1' } })} /></View></Card>
        )}
        <MediaImage id={WORKOUT_COVER[next.id]} label={`Suggested workout: ${next.name}`} style={{ height: 190, borderRadius: 26, borderWidth: 1, borderColor: colors.borderStrong, ...glow(colors.lime, 20) }}>
          <LinearGradient colors={['rgba(0,0,0,0.88)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.15)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ padding: 18 }}>
            <Text style={{ color: colors.lime, fontSize: 11, fontWeight: '700', letterSpacing: 2 }}>SUGGESTED TODAY</Text>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 6 }}>{next.name}</Text>
            <Muted>{Math.ceil(workoutSeconds(next) / 60)} min . {next.level}</Muted>
            <View style={{ marginTop: 14, width: 130 }}><Button title="Start" a11y={`Start ${next.name}`} onPress={() => router.push({ pathname: '/workout/[id]', params: { id: next.id } })} /></View>
          </View>
        </MediaImage>
        <H2>My report</H2>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Tile label="Workouts" value={String(tot.sessions)} /><Tile label="Minutes" value={String(tot.activeMinutes)} /><Tile label="Exercises" value={String(tot.exercises)} />
        </View>
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><H3>This week</H3><Muted>{wk.sessions} of {wk.goal} sessions</Muted></View>
          {tot.sessions === 0 ? <Muted style={{ marginTop: 10 }}>No sessions recorded yet. Complete a workout and your week appears here.</Muted> : (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 80, marginTop: 14 }}>
              {wk.perDay.map((n, i) => (<View key={i} style={{ alignItems: 'center', gap: 6 }}>
                <View style={{ width: 22, height: n ? 20 + Math.min(n, 3) * 14 : 6, borderRadius: 8, backgroundColor: n ? colors.lime : 'rgba(255,255,255,0.08)', ...(n ? glow(colors.lime, 8) : {}) }} />
                <Text style={{ color: colors.text3, fontSize: 10 }}>{dayLabel(wk.days[i])}</Text></View>))}
            </View>)}
        </Card>
        <Card style={{ flexDirection: 'row' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Ring size={96} stroke={10} progress={wk.consistency}><Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>{Math.round(wk.consistency * 100)}%</Text></Ring>
            <View style={{ flex: 1 }}><H3>Weekly consistency</H3><Muted>Sessions this week against your goal of {wk.goal}. Change the goal in Profile.</Muted></View>
          </View>
        </Card>
      </ScrollView>
    </Screen>
  );
}
