import { writeFileSync, statSync } from 'node:fs';

const BRIDGE_URL = process.env.BRIDGE_URL || 'http://127.0.0.1:8787';
const SCREENSHOT_PATH = '/home/keef/pandaforge/dashboard-verification.png';
const ALT_SCREENSHOT_PATH = '/tmp/dashboard-verification.png';

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendCommand(cmd, args = {}, tabId) {
  const payload = { cmd, args };
  if (tabId !== undefined) payload.tabId = tabId;
  const res = await fetch(`${BRIDGE_URL}/api/command`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`Command ${cmd} failed: ${data.error || JSON.stringify(data)}`);
  return data.result;
}

async function verifyHealth() {
  console.log(`[1/4] Polling ${BRIDGE_URL}/health for extension connection...`);
  const start = Date.now();
  while (Date.now() - start < 30000) {
    try {
      const res = await fetch(`${BRIDGE_URL}/health`);
      if (res.ok) {
        const body = await res.json();
        if (body.driver && body.driver.connected === true) {
          console.log(`✔ Extension connected! Agent: ${body.driver.agent}`);
          return body;
        }
      }
    } catch (e) {}
    await sleep(1000);
  }
  throw new Error(`Timeout waiting for extension connection on ${BRIDGE_URL}`);
}

async function verifyDashboardTab() {
  console.log(`[2/4] Polling active tabs for PandaForge Dashboard...`);
  const start = Date.now();
  while (Date.now() - start < 20000) {
    const tabs = await sendCommand('tabs', { action: 'list' });
    console.log(`Current open tabs: ${JSON.stringify(tabs)}`);
    const dashboardTab = tabs.find((t) => t.url && t.url.includes('pandaforge-dashboard.vercel.app'));
    if (dashboardTab) {
      console.log(`✔ Found dashboard tab: [${dashboardTab.id}] "${dashboardTab.title}" (${dashboardTab.url})`);
      await sendCommand('tabs', { action: 'switch', id: dashboardTab.id });
      return dashboardTab;
    }
    await sleep(1000);
  }
  throw new Error(`FAIL: Dashboard tab not found!`);
}

async function verifySnapshot(tabId) {
  console.log(`[3/4] Capturing DOM snapshot for tab ${tabId}...`);
  await sleep(1500);
  const snapshot = await sendCommand('snapshot', {}, tabId);
  if (!snapshot.url || !snapshot.url.includes('pandaforge-dashboard.vercel.app')) {
    throw new Error(`FAIL: Snapshot URL does not match dashboard: ${snapshot.url}`);
  }
  console.log(`✔ Snapshot verified: Title="${snapshot.title}", URL="${snapshot.url}", Refs=${snapshot.refCount}`);
  return snapshot;
}

async function verifyScreenshot(tabId) {
  console.log(`[4/4] Capturing screenshot (kind: annotated) for tab ${tabId}...`);
  const shot = await sendCommand('screenshot', { kind: 'annotated' }, tabId);
  if (!shot || !shot.base64) throw new Error(`Screenshot failed: no base64 returned in result`);
  const buf = Buffer.from(shot.base64, 'base64');
  if (buf.length < 1000) throw new Error(`Screenshot payload suspiciously small: ${buf.length} bytes`);
  writeFileSync(SCREENSHOT_PATH, buf);
  try {
    writeFileSync(ALT_SCREENSHOT_PATH, buf);
  } catch (e) {}
  console.log(`✔ Screenshot saved to ${SCREENSHOT_PATH} (${statSync(SCREENSHOT_PATH).size} bytes)`);
  return SCREENSHOT_PATH;
}

async function main() {
  console.log('=== Starting Hardened PandaForge Pairing Verification ===');
  await verifyHealth();
  const dashboardTab = await verifyDashboardTab();
  await verifySnapshot(dashboardTab.id);
  await verifyScreenshot(dashboardTab.id);
  console.log('=== All verification checks PASSED strictly! ===');
}

main().catch((err) => {
  console.error('✖ Verification failed:', err.message);
  process.exit(1);
});
