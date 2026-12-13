import { registerRootComponent } from 'expo';
import App from '../../App';

// Native platforms ship Skia with the app, so the root can register immediately.
registerRootComponent(App);
