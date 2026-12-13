import { registerRootComponent } from 'expo';
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

// On the web Skia runs on CanvasKit (WebAssembly, served from /public); it must be loaded
// before any module that draws with Skia is imported.
LoadSkiaWeb({ locateFile: (file: string) => `/${file}` })
  .then(() => import('../../App'))
  .then(({ default: App }) => registerRootComponent(App));
