/**
 * Screens to check the layout on, in portrait points. Insets are the safe areas: the notch
 * or Dynamic Island above (the app hides the status bar, but iPads may keep its space), and the home indicator below.
 */
export interface Device {
  id: string;
  name: string;
  width: number;
  height: number;
  insets: { top: number; right: number; bottom: number; left: number };
}

const ends = (top: number, bottom: number) => ({ top, right: 0, bottom, left: 0 });

export const DEVICES: Device[] = [
  { id: 'small-android', name: 'Small Android phone', width: 360, height: 640, insets: ends(0, 0) },
  { id: 'iphone-se', name: 'iPhone SE', width: 375, height: 667, insets: ends(0, 0) },
  { id: 'iphone-13-mini', name: 'iPhone 13 mini', width: 375, height: 812, insets: ends(50, 34) },
  { id: 'iphone-17', name: 'iPhone 17', width: 402, height: 874, insets: ends(62, 34) },
  { id: 'iphone-18-pro-max', name: 'iPhone 18 Pro Max', width: 440, height: 956, insets: ends(62, 34) },
  { id: 'iphone-duo', name: 'iPhone Duo', width: 466, height: 678, insets: ends(0, 21) },
  { id: 'ipad-mini', name: 'iPad mini', width: 756, height: 1158, insets: ends(24, 20) },
  { id: 'ipad', name: 'iPad', width: 820, height: 1180, insets: ends(24, 20) },
  { id: 'ipad-pro-13', name: 'iPad Pro 13-inch', width: 1032, height: 1376, insets: ends(24, 20) },
];

/** Padding the game screen adds inside the safe area. */
export const SCREEN_PAD = 6;

/** The area the layout has to work with on a device. The game runs along the screen's height. */
export const usable = ({ width, height, insets }: Device) => ({
  W: height - insets.top - insets.bottom - 2 * SCREEN_PAD,
  H: width - insets.left - insets.right - 2 * SCREEN_PAD,
});
