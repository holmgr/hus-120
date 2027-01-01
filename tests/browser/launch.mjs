import { chromium, webkit } from 'playwright';
export function launchBrowser() {
  if (process.argv.includes('--webkit')) return webkit.launch();
  return chromium.launch({
    args:
      process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [],
  });
}
