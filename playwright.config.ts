import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  // software rendering: one page at a time, and time for the hole to build
  timeout: 240_000,
  workers: 1,
  use: {
    baseURL: 'http://localhost:5520',
    // software WebGL so the hole renders in a headless browser
    launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--use-gl=angle', '--autoplay-policy=no-user-gesture-required'] },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'yarn dev',
    url: 'http://localhost:5520',
    reuseExistingServer: true,
  },
});
