import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const file = name => fs.readFileSync(new URL('../' + name, import.meta.url));
const read = name => file(name).toString('utf8');
const pkg = JSON.parse(read('package.json'));

test('Windows ships exactly the APK produced by the default signed Android build', () => {
  const build = read('android/build.ps1');
  const [, version] = build.match(/\$VersionName\s*=\s*'(\d+\.\d+\.\d+)'/) ?? [];
  const [, code] = build.match(/\$VersionCode\s*=\s*(\d+)/) ?? [];
  assert.ok(version && code, 'Android build version defaults are missing');
  const [major, minor, patch] = version.split('.').map(Number);
  assert.equal(Number(code), major * 10000 + minor * 100 + patch);
  const apk = 'SuperLedger-Mobile-' + version + '.apk';
  assert.deepEqual(pkg.build.extraResources.filter(item => item.from.endsWith('.apk') || item.to.endsWith('.apk')),
    [{ from: 'android/release/' + apk, to: 'mobile/' + apk }]);
  for (const document of ['README.md', 'docs/mobile-sync-guide.md']) {
    const text = read(document);
    assert.ok(text.includes(apk), document + ' should identify the bundled mobile installer');
    assert.ok(text.includes('超级账本-安装-' + pkg.version + '.exe'), document + ' should identify the Windows installer');
  }
});

test('desktop and Android ship the same wallet and native dashboard illustrations', () => {
  const res = 'android/app/src/main/res/drawable-nodpi/';
  assert.ok(file(res + 'ledger_bloom.png').equals(file('assets/illustrations/ledger-bloom.png')));
  for (const asset of ['journal', 'savings', 'voyage']) {
    assert.match(read('assets/illustrations/' + asset + '.svg'), /<svg\b/);
    assert.equal(file(res + asset + '.png').subarray(1, 4).toString(), 'PNG');
  }
  assert.equal(file(res + 'ledger_brand.png').subarray(1, 4).toString(), 'PNG');
});
