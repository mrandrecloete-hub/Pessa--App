import { router, useLocalSearchParams } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Animated, AppState, Pressable, ScrollView, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Ring, RingLabel } from '@/components/Ring';
import { Button, Card, H1, H2, H3, Muted, Screen } from '@/components/ui';
import { createWorkout, WorkoutEvent } from '@/core/workout-engine';
import { findWorkout, Workout, workoutSeconds } from '@/data/workouts';
import { ExerciseVideo } from '@/components/ExerciseVideo';
import { exerciseVoiceId, videoSource, VOICE } from '@/media';
import { isVoiceBusy, playCue, playVoice, refreshLevels, say, silenceAll, startMusic, stopSpeech, vibrate, initAudio } from '@/services/audio';
import { useApp } from '@/store/app-store';
import { colors, glow } from '@/theme/tokens';

const fmt = (s: number) => { const t = Math.ceil(s - 1e-9); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

export default function WorkoutRoute() {
  const { id, resume } = useLocalSearchParams<{ id: string; resume?: string }>();
  const workout = findWorkout(id);
  if (!workout) return (<Screen bottom><View style={{ paddingTop: 40, gap: 16 }}><H2>Workout not found</H2><Button title="Back" onPress={() => router.back()} /></View></Screen>);
  return <Player workout={workout} resume={resume === '1'} />;
}

function Player({ workout, resume }: { workout: Workout; resume: boolean }) {
  useKeepAwake();
  const store = useApp;
  const [engine] = useState(() => {
    const e = createWorkout(workout.exercises, { countdown: 3 });
    const ip = resume ? useApp.getState().inProgress : null;
    if (ip && ip.workoutId === workout.id) { try { e.restore(ip.snapshot); } catch { useApp.getState().setInProgress(null); } }
    return e;
  });
  const [view, setView] = useState(() => engine.state());
  const [pop] = useState(() => new Animated.Value(1));
  const reduce = useRef(false);
  const muted = useApp((s) => s.muted);

  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then((v) => { reduce.current = v; }); }, []);
  // Every engine event drives sound, voice, vibration and animation together.
  useEffect(() => {
    const popAnim = () => { if (reduce.current) return; pop.setValue(1.6); Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 6 }).start(); };
    return engine.on((e: WorkoutEvent) => {
      switch (e.type) {
        case 'workout_start': initAudio(); playCue('ui'); startMusic(); break;
        case 'countdown': playCue('countdown'); vibrate('light'); playVoice(VOICE.countdown[e.n!] ?? null, String(e.n)); popAnim(); break;
        case 'exercise_start': playCue('go'); vibrate('heavy'); playVoice(exerciseVoiceId(e.exercise!.id), `Go. ${e.exercise!.name}. ${e.exercise!.steps[0]}`); popAnim(); break;
        case 'countdown_end': playCue('tick'); playVoice(VOICE.countdown[e.n!] ?? null, String(e.n)); break;
        case 'exercise_complete': playCue('exerciseDone'); vibrate('success'); break;
        case 'rest_start': playCue('restStart'); playVoice(VOICE.rest, `Rest. Next up, ${e.next!.name}. Shake out and breathe.`); break;
        case 'rest_ending': playCue('tick'); break;
        case 'rest_end': playCue('restEnd'); break;
        case 'paused': playCue('pause'); stopSpeech(); break;
        case 'resumed': playCue('ui'); say('Resuming.'); break;
        case 'exercise_skipped': playCue('ui'); say('Skipped.'); break;
        case 'workout_complete': {
          playCue('workoutDone'); vibrate('success'); playVoice(VOICE.workoutComplete, 'Workout complete. Well done.'); setTimeout(() => playCue('achievement'), 1500); silenceAllMusicSoon();
          const sm = e.summary!; store.getState().addSession({ ...sm, id: String(Date.now()), workoutId: workout.id, workoutName: workout.name, at: Date.now() });
          store.getState().setInProgress(null); break;
        }
        case 'cancelled': silenceAll(); store.getState().setInProgress(null); break;
      }
    });
  }, [engine, pop, store, workout]);

  useEffect(() => {
    let n = 0, halfSaid = engine.state().overallProgress >= 0.5;
    const t = setInterval(() => {
      engine.update(Date.now()); const s = engine.state(); setView(s);
      // Halfway line: once, after real progress passes 50 percent, and only when no other clip is playing.
      if (!halfSaid && s.status === 'IN_PROGRESS' && s.phase !== 'COUNTDOWN' && s.overallProgress >= 0.5 && !isVoiceBusy()) { halfSaid = true; playVoice(VOICE.halfway, "You're halfway through. Keep going.", { interrupt: false }); }
      if (++n % 20 === 0 && (s.status === 'IN_PROGRESS' || s.status === 'PAUSED')) store.getState().setInProgress({ workoutId: workout.id, snapshot: engine.snapshot() });
    }, 100);
    const sub = AppState.addEventListener('change', (st) => { if (st !== 'active') { engine.pause(); if (engine.state().status === 'PAUSED') store.getState().setInProgress({ workoutId: workout.id, snapshot: engine.snapshot() }); } });
    return () => { clearInterval(t); sub.remove(); silenceAll(); };
  }, [engine, store, workout.id]);

  const s = view;
  const endNow = () => Alert.alert('End workout?', 'Progress so far is not saved as a completed session.', [{ text: 'Keep going', style: 'cancel' }, { text: 'End', style: 'destructive', onPress: () => { engine.cancel(); router.back(); } }]);

  if (s.status === 'NOT_STARTED') return (
    <Screen bottom><View style={{ flex: 1, paddingTop: 12, paddingBottom: 24, gap: 14 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()}><Icon name="back" size={28} /></Pressable>
      <H1>{workout.name}</H1><Muted>{workout.blurb} About {Math.ceil(workoutSeconds(workout) / 60)} minutes.</Muted>
      <ScrollView contentContainerStyle={{ gap: 10 }}>{workout.exercises.map((e, i) => (<Card key={e.id}><H3>{i + 1}. {e.name}</H3><Muted>{e.seconds}s work{e.rest ? `, ${e.rest}s rest` : ''} . {e.area}</Muted>{videoSource(`videos/exercise-demonstrations/${e.id}`) != null && <View style={{ marginTop: 10 }}><ExerciseVideo id={`videos/exercise-demonstrations/${e.id}`} name={e.name} /></View>}</Card>))}</ScrollView>
      <Muted>Stop if you feel pain or dizziness. If you have a medical condition, check with a qualified professional first.</Muted>
      <Button title="Start workout" onPress={() => { initAudio(); engine.start(); }} />
    </View></Screen>);

  if (s.status === 'COMPLETED' || s.status === 'CANCELLED') {
    const sm = engine.summary();
    return (
      <Screen bottom><View style={{ flex: 1, paddingTop: 40, paddingBottom: 24, gap: 16 }}>
        <View style={{ alignItems: 'center', gap: 8 }}><View style={{ width: 110, height: 110, borderRadius: 55, borderWidth: 3, borderColor: colors.lime, alignItems: 'center', justifyContent: 'center', ...glow(colors.lime, 26) }}><Icon name="check" size={56} /></View>
          <H1>{s.status === 'COMPLETED' ? 'Workout complete' : 'Workout ended'}</H1></View>
        <Card hot>
          {[['Exercises completed', `${sm.completed} of ${sm.totalExercises}`], ['Active time', fmt(sm.activeSeconds)], ['Reps you recorded', String(sm.repsRecorded)]].map(([k, v]) => (
            <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 5 }}><Muted>{k}</Muted><Text style={{ color: '#fff', fontWeight: '700' }}>{v}</Text></View>))}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 5 }}><Muted>Heart rate</Muted><Text style={{ color: colors.text3 }}>Not measured</Text></View>
        </Card>
        <View style={{ flex: 1 }} /><Button title="Done" onPress={() => router.replace('/(tabs)')} />
      </View></Screen>);
  }

  const rest = s.phase === 'REST', x = s.exercise!;
  return (
    <Screen bottom>
      <View style={{ flex: 1, paddingBottom: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="End workout" onPress={endNow} hitSlop={12}><Icon name="back" size={28} /></Pressable>
          <View style={{ alignItems: 'center' }}><H3>{rest ? 'Rest' : x.name}</H3><Muted>{rest ? `Next: ${s.next?.name ?? ''}` : `${x.area} . ${s.index + 1} of ${s.count}`}</Muted></View>
          <Pressable accessibilityRole="button" accessibilityLabel={muted ? 'Unmute' : 'Mute'} hitSlop={12} onPress={() => { store.getState().setMuted(!muted); if (!muted) silenceAll(); else refreshLevels(); }}><Icon name={muted ? 'mute' : 'sound'} size={26} /></Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: 5, marginTop: 14 }}>
          {workout.exercises.map((_, i) => { const f = s.completed.includes(i) ? 1 : i === s.index && s.phase === 'WORK' ? s.phaseProgress : 0;
            return (<View key={i} style={{ flex: 1, height: 6, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.09)', overflow: 'hidden' }}><View style={{ width: `${f * 100}%`, height: '100%', backgroundColor: colors.lime }} /></View>); })}
        </View>
        <View style={{ alignItems: 'center', marginTop: 10 }}>
          <Ring progress={s.phase === 'COUNTDOWN' ? 0 : s.phaseProgress} tone={rest ? 'emerald' : 'lime'} size={248}>
            <RingLabel small={s.status === 'PAUSED' ? 'PAUSED' : rest ? 'REST' : s.phase === 'COUNTDOWN' ? 'GET READY' : 'WORK'} big={fmt(s.remaining)} />
          </Ring>
        </View>
        <ScrollView style={{ marginTop: 10 }} contentContainerStyle={{ gap: 8 }}>
          {rest ? <Muted>Recovery: slow breaths in through the nose, out through the mouth. Sip water if you need to.</Muted> : <>
            {x.steps.map((t, i) => <Muted key={i}>{i + 1}. {t}</Muted>)}
            <Muted>{x.modification} {x.safety}</Muted></>}
        </ScrollView>
        {!rest && (<Card style={{ marginBottom: 12 }}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View><H3>Reps</H3><Muted>You enter this. It is not auto detected.</Muted></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Fewer reps" hitSlop={10} onPress={() => engine.recordReps(s.reps - 1)}><Text style={{ color: colors.lime, fontSize: 30 }}>-</Text></Pressable>
            <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800', minWidth: 34, textAlign: 'center' }}>{s.reps}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="More reps" hitSlop={10} onPress={() => { engine.recordReps(s.reps + 1); playCue('ui'); }}><Text style={{ color: colors.lime, fontSize: 30 }}>+</Text></Pressable>
          </View></View></Card>)}
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={s.status === 'PAUSED' ? 'Resume' : 'Pause'} onPress={() => (s.status === 'PAUSED' ? engine.resume() : engine.pause())}
            style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center', ...glow(colors.lime, 10) }}><Icon name={s.status === 'PAUSED' ? 'play' : 'pause'} size={26} /></Pressable>
          <View style={{ flex: 1 }}><Button title="Skip" onPress={() => engine.skip()} disabled={s.phase === 'COUNTDOWN'} /></View>
        </View>
      </View>
      {s.phase === 'COUNTDOWN' && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.86)', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.text2, letterSpacing: 4, fontSize: 13 }}>GET READY</Text>
          <Animated.Text accessibilityLiveRegion="assertive" style={{ transform: [{ scale: pop }], color: colors.lime, fontSize: 180, fontWeight: '900', textShadowColor: colors.lime, textShadowRadius: 40 }}>{Math.ceil(s.remaining - 1e-9)}</Animated.Text>
        </View>)}
    </Screen>
  );
}
function silenceAllMusicSoon() { setTimeout(() => { import('@/services/audio').then((m) => m.stopMusic()); }, 2200); }
