import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { useStore } from '../state/store';

const enabled = () => Platform.OS !== 'web' && useStore.getState().settings.haptics;
const ignore = () => {};

export const haptics = {
  tap: () => enabled() && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(ignore),
  tick: () => enabled() && Haptics.selectionAsync().catch(ignore),
  drop: () => enabled() && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(ignore),
  win: () => enabled() && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(ignore),
};
