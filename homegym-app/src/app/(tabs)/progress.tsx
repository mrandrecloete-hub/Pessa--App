import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Card, H1, H2, H3, Muted, Screen, Tile } from '@/components/ui';
import { allTime, weekStats } from '@/core/stats';
import { useNow } from '@/hooks/use-now';
import { useApp } from '@/store/app-store';
import { colors } from '@/theme/tokens';

export default function Progress() {
  const { history, weeklyGoal } = useApp(); const now = useNow(), wk = weekStats(history, weeklyGoal, now), tot = allTime(history);
  const recent = [...history].reverse().slice(0, 10);
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: 12, paddingBottom: 28, gap: 14 }}>
        <H1>Progress</H1>
        <View style={{ flexDirection: 'row', gap: 10 }}><Tile label="This week" value={String(wk.sessions)} /><Tile label="Active min" value={String(wk.activeMinutes)} /><Tile label="All time" value={String(tot.sessions)} /></View>
        <Card><H3>Heart rate and calories</H3><Muted>Not measured. They need a wearable or sensor, and this app does not estimate them.</Muted></Card>
        <H2>History</H2>
        {recent.length === 0 ? <Card><Muted>No sessions yet. Nothing is shown here until you complete a workout, so every number in this app is one you actually did.</Muted></Card> :
          recent.map((s) => (<Card key={s.id}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><H3>{s.workoutName}</H3><Muted>{new Date(s.at).toLocaleDateString()}</Muted></View>
            <Text style={{ color: colors.text2, marginTop: 6, fontSize: 12 }}>{s.completed} of {s.totalExercises} exercises . {Math.round(s.activeSeconds / 60 * 10) / 10} min active . {s.repsRecorded} reps you recorded</Text></Card>))}
      </ScrollView>
    </Screen>
  );
}
