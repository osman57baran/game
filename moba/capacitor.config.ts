import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kristalvadisi.game',
  appName: 'Kristal Vadisi',
  webDir: 'dist',
  backgroundColor: '#05070d',
  plugins: {
    // Güncellemeyi src/update.ts yönetir; eklentinin kendi sunucuları kapalı
    CapacitorUpdater: { autoUpdate: false, updateUrl: '', statsUrl: '', channelUrl: '', appReadyTimeout: 90000, autoDeleteFailed: false },
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
