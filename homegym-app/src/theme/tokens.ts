/** HomeGym Pro design tokens. Same values as homegym/css/hgp.css (web design system). */
export const colors = {
  bg: '#000000', surface: '#0B0E08', surface2: '#11160B', surface3: '#1A2210',
  lime: '#B7FF00', limeHi: '#D4FF3D', limeLo: '#6C9918', emerald: '#00D26A', deep: '#0A2E14',
  text: '#F5F7EF', text2: '#A2A995', text3: '#70796A',
  border: 'rgba(183,255,0,0.18)', borderStrong: 'rgba(183,255,0,0.38)', glow: 'rgba(183,255,0,0.30)',
  ok: '#67D99A', warn: '#F0BE57', bad: '#EF7777',
} as const;
export const space = { xs: 6, sm: 12, md: 18, lg: 24, xl: 32 } as const;
export const radius = { md: 18, lg: 22, xl: 30, pill: 999 } as const;
export const type = {
  h1: { fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
  h2: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  h3: { fontSize: 15, fontWeight: '700' },
  body: { fontSize: 14, fontWeight: '400' },
  small: { fontSize: 12, fontWeight: '400' },
  timer: { fontSize: 76, fontWeight: '900', letterSpacing: -3 },
} as const;
export const glow = (c: string = colors.lime, r = 14) => ({ shadowColor: c, shadowOpacity: 0.7, shadowRadius: r, shadowOffset: { width: 0, height: 0 }, elevation: 8 });
