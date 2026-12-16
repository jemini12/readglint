'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const bundleId = process.argv[2];
const usage = '사용법: npm run safari:project -- <Apple에 등록할 앱 번들 ID>';
if (process.argv.length !== 3 || !/^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(bundleId)) {
  console.error(usage);
  process.exit(1);
}
if (process.platform !== 'darwin') {
  console.error('Safari용 Xcode 프로젝트를 생성하려면 macOS와 Xcode가 필요합니다.');
  process.exit(1);
}

const output = path.join(root, 'dist', 'xcode');
if (fs.existsSync(output)) {
  console.error('기존 Xcode 프로젝트를 보존합니다. 다시 생성하기 전에 dist/xcode를 다른 위치로 옮기세요.');
  process.exit(1);
}

const staging = fs.mkdtempSync(path.join(root, '.safari-project-'));
try {
  const converter = ['safari-web-extension-packager', 'safari-web-extension-converter'].find(name =>
    spawnSync('xcrun', ['--find', name], { stdio: 'ignore' }).status === 0);
  if (!converter) throw new Error('Xcode에서 Safari Web Extension Packager를 찾을 수 없습니다.');

  const result = spawnSync('xcrun', [
    converter, path.join(root, 'extension'),
    '--macos-only', '--swift', '--copy-resources', '--no-open', '--no-prompt',
    '--app-name', 'readglint', '--bundle-identifier', bundleId,
    '--project-location', staging
  ], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Xcode 프로젝트 생성에 실패했습니다.');
  const project = path.join('readglint', 'readglint.xcodeproj', 'project.pbxproj');
  if (!fs.existsSync(path.join(staging, project))) {
    throw new Error('생성된 readglint Xcode 프로젝트를 찾을 수 없습니다.');
  }
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.renameSync(staging, output);
  console.log('생성 완료: dist/xcode/readglint/readglint.xcodeproj');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  fs.rmSync(staging, { recursive: true, force: true });
}
