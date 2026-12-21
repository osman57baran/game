import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kristalvadisi.game',
  appName: 'Kristal Vadisi',
  webDir: 'dist',
  backgroundColor: '#05070d',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
