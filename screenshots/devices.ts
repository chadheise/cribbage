/**
 * Screens to check the layout on, in points, the way the app holds them: phones in portrait and
 * tablets in landscape. Insets are the safe areas: the notch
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
  { id: 'android-tablet-7', name: 'Small Android tablet', width: 960, height: 600, insets: ends(0, 24) },
  { id: 'android-tablet-10', name: 'Android tablet', width: 1280, height: 800, insets: ends(0, 24) },
  { id: 'ipad-mini', name: 'iPad mini', width: 1158, height: 756, insets: ends(24, 20) },
  { id: 'ipad', name: 'iPad', width: 1180, height: 820, insets: ends(24, 20) },
  { id: 'ipad-pro-13', name: 'iPad Pro 13-inch', width: 1376, height: 1032, insets: ends(24, 20) },
];

/** Padding the game screen adds inside the safe area. */
export const SCREEN_PAD = 6;

/** Whether the game is drawn a quarter turn clockwise, to run along the screen's height. */
export const isTurned = ({ width, height }: Device) => height > width;

/** The area the layout has to work with on a device, wider than tall. */
export const usable = (device: Device) => {
  const { width, height, insets } = device;
  const across = width - insets.left - insets.right - 2 * SCREEN_PAD;
  const down = height - insets.top - insets.bottom - 2 * SCREEN_PAD;
  return isTurned(device) ? { W: down, H: across } : { W: across, H: down };
};
