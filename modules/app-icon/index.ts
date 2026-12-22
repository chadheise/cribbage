import { requireOptionalNativeModule } from 'expo';

/** The icon's look: `system` follows the device's light and dark appearance. */
export type AppIcon = 'system' | 'light' | 'dark';

/** Names of the alternate icons, as plugins/with-alternate-icons.js adds them. */
const NAMES: Record<Exclude<AppIcon, 'system'>, string> = { light: 'AppIconLight', dark: 'AppIconDark' };

interface Native {
  supported(): Promise<boolean>;
  get(): Promise<string | null>;
  set(name: string | null): Promise<void>;
}

// Only iOS has the module.
const native = requireOptionalNativeModule<Native>('AppIcon');

/** The icon in use, or null where it can't be changed. */
export async function getAppIcon(): Promise<AppIcon | null> {
  if (!native || !(await native.supported())) return null;
  const name = await native.get();
  return name === NAMES.dark ? 'dark' : name === NAMES.light ? 'light' : 'system';
}

export async function setAppIcon(icon: AppIcon): Promise<void> {
  await native?.set(icon === 'system' ? null : NAMES[icon]);
}
