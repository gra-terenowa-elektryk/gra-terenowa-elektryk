import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';

import App from './App';
import { API_PREFIX } from './src/api/client';
import { createLogger } from './src/logging/logger';

const log = createLogger('app');
log.info('startup', { apiUrl: API_PREFIX });

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

if (Platform.OS === 'web' && !__DEV__ && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./service-worker.js').catch(() => {
      log.warn('offline_shell_unavailable');
    });
  });
}
