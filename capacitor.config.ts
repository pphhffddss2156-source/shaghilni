/**
 * إعداد Capacitor لتحويل تطبيق شغلني – SHAGHILNI إلى تطبيق Android أصلي.
 * لتفعيل البناء على أندرويد راجع ملف README_AR.md.
 */
const config = {
  appId: 'sy.shaghilni.app',
  appName: 'شغلني - SHAGHILNI',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    backgroundColor: '#F6F7F8',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#0E6251',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0E6251',
    },
  },
};

export default config;
