import { defineConfig, devices } from "@playwright/test";

const base = (process.env.PUBLIC_BASE ?? "/").replace(/\/?$/, "/");
// 作業環境に入っている Chromium を使う場合だけ指定する（CI では Playwright が入れたものを使う）
const executablePath = process.env.PW_CHROMIUM_PATH;

export default defineConfig({
  testDir: "test/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { baseURL: `http://localhost:4321${base}`, trace: "off" },
  webServer: {
    command: "pnpm preview --port 4321 --ignore-lock",
    url: `http://localhost:4321${base}`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: executablePath ? { executablePath } : {},
      },
      grepInvert: /@mobile/,
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], launchOptions: executablePath ? { executablePath } : {} },
      grepInvert: /@desktop/,
    },
    { name: "firefox", use: { ...devices["Desktop Firefox"] }, grep: /@xbrowser/ },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, grep: /@xbrowser/ },
  ],
});
