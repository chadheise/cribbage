import * as ScreenOrientation from 'expo-screen-orientation';
import { Dimensions, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GameScreen } from './src/ui/GameScreen';

// The device lies flat on the table, where the screen would turn as it's nudged. Hold it still so
// the board never turns under the players: phones in portrait, where GameScreen draws the game
// sideways, and tablets in landscape, so settings and the keyboard run along the long edge too.
// Of the two landscapes, this one puts player 1 at the same edge of the device as in portrait.
// iPads refuse this from iOS 26, so there modules/orientation-lock holds landscape once turned to it.
const { PORTRAIT_UP, LANDSCAPE_RIGHT } = ScreenOrientation.OrientationLock;
function holdScreen() {
  const { width, height } = Dimensions.get('screen');
  const isTablet = Platform.OS === 'ios' ? Platform.isPad : Platform.OS === 'android' && Math.min(width, height) >= 600;
  ScreenOrientation.lockAsync(isTablet ? LANDSCAPE_RIGHT : PORTRAIT_UP).catch(() => {});
}
holdScreen();
// An Android foldable goes from phone to tablet as it opens.
if (Platform.OS === 'android') Dimensions.addEventListener('change', holdScreen);

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <GameScreen />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
