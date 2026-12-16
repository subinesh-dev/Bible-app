import { Platform } from 'react-native';

export const colors = {
  bg: '#101a25',
  bgTop: '#1d2d40',
  card: '#182535',
  cardRaised: '#1f2f42',
  border: '#43546a',
  inputBorder: '#718299',
  inputBg: '#14202d',
  text: '#f8f2e5',
  muted: '#ccd5df',
  faint: '#8d9bab',
  gold: '#f1d18b',
  goldSoft: 'rgba(241, 209, 139, 0.14)',
  onGold: '#251c10',
  focus: '#93d4ff',
  danger: '#ff9b8f',
  success: '#9fdcae',
};

export const serif = Platform.select({ ios: 'Georgia', default: 'serif' });

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };
