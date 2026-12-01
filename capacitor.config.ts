import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.krona.atlas',
  appName: 'Crona',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_crown',
      iconColor: '#f8d6a5',
    },
  },
};

export default config;
