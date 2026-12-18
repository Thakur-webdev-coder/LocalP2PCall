/**
 * React Native 0.89 ships AGP 9.2.1. This machine's Android Studio only
 * supports up to AGP 9.0.0, so re-pin after every npm install.
 */
const fs = require('fs');
const path = require('path');

const target = path.join(
  __dirname,
  '..',
  'node_modules',
  '@react-native',
  'gradle-plugin',
  'gradle',
  'libs.versions.toml',
);

if (!fs.existsSync(target)) {
  process.exit(0);
}

const original = fs.readFileSync(target, 'utf8');
const updated = original.replace(/agp\s*=\s*"[^"]+"/, 'agp = "9.0.0"');

if (updated !== original) {
  fs.writeFileSync(target, updated);
  console.log('Pinned @react-native/gradle-plugin AGP to 9.0.0');
}
