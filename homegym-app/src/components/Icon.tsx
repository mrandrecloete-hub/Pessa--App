import React from 'react';
import Svg, { Path } from 'react-native-svg';
const c = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
export const ICONS = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10M10 19.5v-5h4v5',
  workouts: 'M3 9.5v5M6 7v10M18 7v10M21 9.5v5M6 12h12',
  progress: 'M3 17l5-6 4 3 5-8 4 4M3 21h18',
  coach: c(12, 12, 3.2) + 'M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8',
  profile: c(12, 8.5, 3.6) + 'M4.5 20c.9-4 4-5.6 7.5-5.6s6.6 1.6 7.5 5.6',
  play: 'M8 5.5v13l11-6.5z', pause: 'M8 5v14M16 5v14', back: 'M15 5l-7 7 7 7M8 12h12', gear: c(12, 12, 3) + 'M12 3l1.6 2.4 2.8-.6.9 2.7 2.6 1.2-.8 2.7 1.7 2.3-2 2 .2 2.8-2.8.5-1.5 2.4-2.6-1.2-2.6 1.2-1.5-2.4-2.8-.5.2-2.8-2-2 1.7-2.3-.8-2.7L5.7 7.5l.9-2.7 2.8.6z',
  moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z', check: 'M5 12.5l4.5 4.5L19 7.5', mute: 'M4 9v6h4l5 4V5L8 9zM17 9l4 6M21 9l-4 6', sound: 'M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7',
  clock: c(12, 12, 8.5) + 'M12 7v5l3.2 2', flame: 'M12 21c-4 0-6.5-2.8-6.5-6.2 0-3.6 3-5.6 3.8-9.3 2.6 1.3 4 3.7 4.2 6 1-.6 1.6-1.6 1.7-2.8 1.6 1.6 2.3 3.4 2.3 5.4 0 3.9-2.5 6.9-5.5 6.9z',
} as const;
export type IconName = keyof typeof ICONS;
export function Icon({ name, size = 24, color = '#B7FF00' }: { name: IconName; size?: number; color?: string }) {
  return (<Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><Path d={ICONS[name]} /></Svg>);
}
