import { registerRootComponent } from 'expo';

import App from './App';
import { API_PREFIX } from './src/api/client';
import { createLogger } from './src/logging/logger';

const log = createLogger('app');
log.info('startup', { apiUrl: API_PREFIX });

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
