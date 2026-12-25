/**
 * scripts/build.js
 * Wrapper around electron-builder to:
 * 1. Point TEMP/TMP to %LOCALAPPDATA%\Temp on Windows (prevents makensis temp errors).
 * 2. Output artifacts to a versioned folder under dist/.
 * 3. Patch electron-builder's installSection.nsh for live filename streaming
 *    and elevated CHECK_APP_RUNNING.
 */
const { spawn } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

const rootDir = path.join(__dirname, '..');

if (process.platform === 'win32') {
  const userTemp = process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'Temp')
    : path.join(os.homedir(), 'AppData', 'Local', 'Temp');
  if (fs.existsSync(userTemp)) {
    process.env.TEMP = userTemp;
    process.env.TMP = userTemp;
  }
}

const args = process.argv.slice(2);
const builderArgs = args.length > 0 ? args : ['--win', '--x64'];

const outputOverride = builderArgs.some((arg) => arg.startsWith('--config.directories.output'));
if (!outputOverride) {
  let version = '1.0.0';
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    if (pkg && pkg.version) version = pkg.version;
  } catch (_) {}
  const folderName = `{{OUTPUT_PREFIX}}v${version}`;
  const buildOutput = path.join(rootDir, 'dist', folderName);
  builderArgs.push(`--config.directories.output=${buildOutput}`);
  process.env.INSTALLER_APP_BUILD_DIR = path.join(buildOutput, 'win-unpacked');
  console.log(`[build] Writing artifacts to ${buildOutput}`);
}

// Enable NSIS status text streaming above the progress bar and run
// CHECK_APP_RUNNING even when elevated via UAC_RunElevated.
const installSectionPath = path.join(
  rootDir,
  'node_modules',
  'app-builder-lib',
  'templates',
  'nsis',
  'installSection.nsh'
);
if (fs.existsSync(installSectionPath)) {
  const tpl = fs.readFileSync(installSectionPath, 'utf8');
  const updated = tpl
    .replace('SetDetailsPrint none', 'SetDetailsPrint textonly')
    .replace(
      /!else\r?\n\s*\$\{ifNot\}\s+\$\{UAC_IsInnerInstance\}\r?\n\s*!insertmacro CHECK_APP_RUNNING\r?\n\s*\$\{endif\}\r?\n!endif/,
      '!else\n  !insertmacro CHECK_APP_RUNNING\n!endif'
    );
  if (updated !== tpl) {
    fs.writeFileSync(installSectionPath, updated, 'utf8');
    console.log('[build] Enabled NSIS status text streaming & elevated app check in installSection.nsh');
  }
}

const electronBuilderCli = path.join(
  rootDir,
  'node_modules',
  'electron-builder',
  'cli.js'
);

const child = spawn(process.execPath, [electronBuilderCli, ...builderArgs], {
  stdio: 'inherit',
  env: process.env,
});

child.on('close', (code) => {
  process.exit(code || 0);
});
