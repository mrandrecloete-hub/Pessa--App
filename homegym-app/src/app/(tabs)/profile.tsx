import Slider from '@react-native-community/slider';
import React from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Card, Button, H1, H3, Muted, Screen } from '@/components/ui';
import { AudioSettings } from '@/core/audio-settings';
import { playCue, refreshLevels, say, initAudio } from '@/services/audio';
import { useApp } from '@/store/app-store';
import { colors } from '@/theme/tokens';

const SLIDERS: { k: 'masterVolume' | 'voiceVolume' | 'musicVolume' | 'effectsVolume'; label: string }[] = [
  { k: 'masterVolume', label: 'Master' }, { k: 'voiceVolume', label: 'Voice' }, { k: 'musicVolume', label: 'Music' }, { k: 'effectsVolume', label: 'Effects' }];
const SWITCHES: { k: 'voiceEnabled' | 'musicEnabled' | 'soundEffectsEnabled' | 'vibrationEnabled'; label: string }[] = [
  { k: 'voiceEnabled', label: 'Voice coaching' }, { k: 'musicEnabled', label: 'Beat (synthesised)' }, { k: 'soundEffectsEnabled', label: 'Sound effects' }, { k: 'vibrationEnabled', label: 'Vibration' }];

export default function Profile() {
  const { audio, setAudio, muted, setMuted, weeklyGoal, setWeeklyGoal, clearHistory, history } = useApp();
  const change = (p: Partial<AudioSettings>) => { setAudio(p); setTimeout(refreshLevels, 0); };
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: 12, paddingBottom: 28, gap: 14 }}>
        <H1>Profile</H1>
        <Card><H3>Sound</H3>
          {SLIDERS.map(({ k, label }) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
              <Text style={{ color: colors.text, width: 70, fontSize: 13 }}>{label}</Text>
              <Slider style={{ flex: 1, height: 36 }} minimumValue={0} maximumValue={1} value={audio[k]} minimumTrackTintColor={colors.lime} maximumTrackTintColor="rgba(255,255,255,0.15)" thumbTintColor={colors.lime}
                accessibilityLabel={`${label} volume`} onValueChange={(v) => change({ [k]: v })} onSlidingComplete={async () => { await initAudio(); if (k === 'voiceVolume') say('Voice check.'); else playCue(k === 'effectsVolume' ? 'go' : 'ui'); }} />
              <Text style={{ color: colors.text2, width: 34, textAlign: 'right', fontSize: 12 }}>{Math.round(audio[k] * 100)}</Text>
            </View>))}
          {SWITCHES.map(({ k, label }) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
              <Text style={{ color: colors.text, fontSize: 14 }}>{label}</Text>
              <Switch value={audio[k]} onValueChange={(v) => change({ [k]: v })} trackColor={{ true: 'rgba(183,255,0,0.4)', false: '#222' }} thumbColor={audio[k] ? colors.lime : '#777'} accessibilityLabel={label} />
            </View>))}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
            <View style={{ flex: 1 }}><Button variant="ghost" title="Test sound" onPress={async () => { await initAudio(); playCue('go'); say('Sound check. Can you hear me clearly?'); }} /></View>
            <View style={{ flex: 1 }}><Button variant="ghost" title={muted ? 'Unmute' : 'Mute all'} onPress={() => { setMuted(!muted); setTimeout(refreshLevels, 0); }} /></View>
          </View>
          <Muted style={{ marginTop: 10 }}>Volumes are capped for safe listening and your phone volume still applies. Voice uses your device&apos;s own voices. The beat is a synthesised placeholder, not a licensed track.</Muted>
        </Card>
        <Card><H3>Weekly goal</H3><Muted>Sessions per week. Your consistency figure is measured against this.</Muted>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 10 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Fewer sessions" onPress={() => setWeeklyGoal(weeklyGoal - 1)}><Text style={{ color: colors.lime, fontSize: 28 }}>-</Text></Pressable>
            <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800' }}>{weeklyGoal}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="More sessions" onPress={() => setWeeklyGoal(weeklyGoal + 1)}><Text style={{ color: colors.lime, fontSize: 28 }}>+</Text></Pressable>
          </View></Card>
        <Card><H3>Your data</H3><Muted>Saved on this device only. Accounts, sync and deletion on a server come with the backend.</Muted>
          <View style={{ marginTop: 10 }}><Button variant="ghost" title="Delete workout history" disabled={history.length === 0} onPress={() => Alert.alert('Delete history', 'This removes all recorded sessions from this device.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: clearHistory }])} /></View></Card>
      </ScrollView>
    </Screen>
  );
}
