import React from 'react';
import { ScrollView, View } from 'react-native';
import { Card, H1, H3, Muted, Screen } from '@/components/ui';

export default function Coach() {
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: 12, paddingBottom: 28, gap: 14 }}>
        <H1>AI Coach</H1>
        <Card hot><H3>Not connected yet</H3>
          <Muted>The coach needs an AI provider configured on the server. There is no coach in this build, so nothing here pretends to answer you. Your workout voice guidance still works.</Muted></Card>
        <Card><H3>What it will follow when connected</H3>
          <View style={{ gap: 8, marginTop: 8 }}>
            <Muted>If you report pain, it stops suggesting exercise and tells you to stop and seek qualified guidance.</Muted>
            <Muted>It refuses extreme weight loss targets and dangerous diets, and offers safe general education instead.</Muted>
            <Muted>Medical questions get general information only and a pointer to a qualified professional.</Muted>
          </View></Card>
      </ScrollView>
    </Screen>
  );
}
