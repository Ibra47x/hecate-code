const { app, BrowserWindow, session } = require('electron'); const path = require('path');
const fs = require('fs'), root = fs.existsSync(path.join(__dirname, 'web')) ? __dirname : path.resolve(__dirname, '..');   // packaged: web/ and core/ next to main.js; dev: ../web
function win() {
  const w = new BrowserWindow({ width: 1280, height: 820, backgroundColor: '#0a0a1c', title: 'Hecate Code', autoHideMenuBar: true, webPreferences: { contextIsolation: true, nodeIntegration: false, webSecurity: false } });
  w.loadFile(path.join(root, 'web', 'index.html')); if (process.env.HECATE_SHOT) w.webContents.once('did-finish-load', () => setTimeout(async () => { require('fs').writeFileSync(process.env.HECATE_SHOT, (await w.webContents.capturePage()).toPNG()); app.quit(); }, 7000));
}
app.whenReady().then(() => { session.defaultSession.setPermissionRequestHandler((_, perm, cb) => cb(perm === 'media')); win(); });
app.on('window-all-closed', () => app.quit());
