import { defineConfig, devices } from '@playwright/test';

/**
 * 端到端验证与视觉检查。
 * 先构建，再用 vite preview 提供离线产物（无任何外部网络请求）。
 */
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/makeCompleteSave.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  outputDir: 'test-results',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    // 该工作目录位于 OneDrive 同步盘，trace 产物偶发 ENOENT，关闭 trace 保证 CI/本地稳定。
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://127.0.0.1:4173',
    timeout: 180_000,
    reuseExistingServer: true,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
