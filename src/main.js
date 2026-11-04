const {
	app,
	BrowserWindow,
	Tray,
	Menu,
	nativeImage,
	ipcMain,
	globalShortcut,
	screen,
} = require('electron');
const path = require('path');
const fs = require('fs');

// GPU fallback. On some machines (remote desktop, virtualized GPUs, locked-down
// drivers) the GPU process cannot start at all; Electron then logs
// "GPU process isn't usable. Goodbye." and aborts the whole app. Software
// rendering is plenty for a text list, so keep the app running instead.
// Set COPAS_ENABLE_GPU=1 to opt back into hardware acceleration.
if (process.env.COPAS_ENABLE_GPU !== '1') {
	app.disableHardwareAcceleration();
	app.commandLine.appendSwitch('disable-gpu');
	app.commandLine.appendSwitch('disable-gpu-compositing');
	// A separate GPU process is what aborts here; keep it in-process instead.
	// Do NOT add 'disable-software-rasterizer': with the GPU unavailable that
	// leaves nothing able to paint and the window renders as a blank white box.
	app.commandLine.appendSwitch('in-process-gpu');
}

// Global shortcut to summon/hide the window.
const TOGGLE_SHORTCUT = 'Alt+C';

// Default window size. The window is resizable and remembers whatever the
// user picks, so this only matters on first launch.
const BOUNDS_DEFAULT = { width: 1120, height: 700 };

// Resolved lazily: app.getPath('userData') is not reliable at module load time,
// and app.setPath may be called before the window is created.
let boundsFilePath = null;
function getBoundsFilePath() {
	if (!boundsFilePath) {
		boundsFilePath = path.join(app.getPath('userData'), 'window-bounds.json');
	}
	return boundsFilePath;
}

let mainWindow;
let tray;
let isQuitting = false;

function loadBounds() {
	try {
		return JSON.parse(fs.readFileSync(getBoundsFilePath(), 'utf8'));
	} catch {
		return null; // No saved bounds yet, or the file is corrupt
	}
}

// Guard against a saved position that no longer maps to a connected display
// (e.g. the window was last used on a monitor that is now unplugged).
function isBoundsOnScreen(bounds) {
	if (
		typeof bounds?.x !== 'number' ||
		typeof bounds?.y !== 'number' ||
		typeof bounds?.width !== 'number' ||
		typeof bounds?.height !== 'number'
	) {
		return false;
	}
	return screen.getAllDisplays().some(({ workArea }) => {
		// Require a reasonable overlap, not just a 1px touch on the edge.
		const overlapX =
			Math.min(bounds.x + bounds.width, workArea.x + workArea.width) -
			Math.max(bounds.x, workArea.x);
		const overlapY =
			Math.min(bounds.y + bounds.height, workArea.y + workArea.height) -
			Math.max(bounds.y, workArea.y);
		return overlapX > 100 && overlapY > 100;
	});
}

function toggleWindow() {
	if (!mainWindow) return;
	if (mainWindow.isVisible()) {
		mainWindow.hide();
	} else {
		mainWindow.show();
		mainWindow.focus();
	}
}

function createWindow() {
	// Launched from the login item: stay in the tray instead of popping up.
	const startHidden = process.argv.includes('--startup');

	mainWindow = new BrowserWindow({
		width: 1120,
		height: 700,
		minWidth: 600,
		minHeight: 400,
		frame: false,
		resizable: true,
		maximizable: true,
		fullscreenable: false,
		show: !startHidden,
		webPreferences: {
			preload: path.join(__dirname, 'preload.js'),
			contextIsolation: true,
			nodeIntegration: false,
		},
		icon: path.join(__dirname, '../icon-256x256.ico'),
	});

	// Open centred on the work area (excludes the taskbar) instead of letting
	// Electron pick a spot that may hang off the bottom edge.
	const { workArea } = screen.getPrimaryDisplay();
	mainWindow.setBounds({
		x: workArea.x + Math.round((workArea.width - BOUNDS_DEFAULT.width) / 2),
		y: workArea.y + Math.round((workArea.height - BOUNDS_DEFAULT.height) / 2),
		width: BOUNDS_DEFAULT.width,
		height: BOUNDS_DEFAULT.height,
	});

	// Remember size/position across launches.
	const savedBounds = loadBounds();
	if (savedBounds && isBoundsOnScreen(savedBounds)) {
		mainWindow.setBounds(savedBounds);
	}

	const persistBounds = () => {
		if (!mainWindow || mainWindow.isDestroyed()) return;
		try {
			fs.writeFileSync(
				getBoundsFilePath(),
				JSON.stringify(mainWindow.getBounds())
			);
		} catch (error) {
			console.error('Failed to save window bounds:', error);
		}
	};
	mainWindow.on('resize', persistBounds);
	mainWindow.on('move', persistBounds);

	mainWindow.loadFile(path.join(__dirname, 'renderer/index.html'));

	if (process.argv.includes('--dev')) {
		mainWindow.webContents.openDevTools();
	}

	mainWindow.on('closed', function () {
		mainWindow = null;
	});

	// Close to tray: hide window on close instead of blur
	mainWindow.on('close', (e) => {
		if (!isQuitting) {
			e.preventDefault();
			mainWindow.hide();
		}
	});

	// Auto-hide on blur (click outside)
	mainWindow.on('blur', () => {
		if (!mainWindow.webContents.isDevToolsOpened()) {
			mainWindow.hide();
		}
	});

	// Security: prevent external navigation and popups
	mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
	mainWindow.webContents.on('will-navigate', (event, url) => {
		const currentURL = mainWindow.webContents.getURL();
		if (url !== currentURL) event.preventDefault();
	});

	// Initialize auto-start moved to IPC get-auto-start for safer flow
}

function createTray() {
	// Buat tray icon menggunakan icon yang ada atau icon default
	const iconPath = path.join(__dirname, '../icon-32x32.ico');
	let trayIcon;

	try {
		trayIcon = nativeImage.createFromPath(iconPath);
		if (trayIcon.isEmpty()) {
			// Jika icon.png tidak ada, buat icon sederhana dari text
			trayIcon = nativeImage.createFromDataURL(
				'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=='
			);
		}
	} catch (error) {
		// Fallback jika ada error
		trayIcon = nativeImage.createFromDataURL(
			'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=='
		);
	}

	tray = new Tray(trayIcon);

	const contextMenu = Menu.buildFromTemplate([
		{
			label: 'Show / Hide',
			accelerator: TOGGLE_SHORTCUT,
			click: toggleWindow,
		},
		{
			type: 'separator',
		},
		{
			label: 'Quit',
			click: () => {
				isQuitting = true;
				app.quit();
			},
		},
	]);

	tray.setContextMenu(contextMenu);
	tray.setToolTip(`Copas (${TOGGLE_SHORTCUT})`);

	// Klik tray icon untuk toggle show/hide
	tray.on('click', toggleWindow);
}

// Single-instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
	app.quit();
} else {
	app.on('second-instance', () => {
		if (mainWindow) {
			if (!mainWindow.isVisible()) mainWindow.show();
			mainWindow.focus();
		}
	});
}

app.whenReady().then(() => {
	// Ensure Windows notifications and taskbar grouping have a valid App User Model ID
	try {
		app.setAppUserModelId('com.copas.snippet-manager');
	} catch {}
	createWindow();
	createTray();

	// Register the global summon shortcut. Another app may already own it,
	// in which case registration simply fails and we fall back to the tray.
	try {
		const registered = globalShortcut.register(
			TOGGLE_SHORTCUT,
			toggleWindow
		);
		if (registered) {
			console.log(`${TOGGLE_SHORTCUT} registered`);
		} else {
			console.warn(
				`Could not register ${TOGGLE_SHORTCUT} (already taken by another app)`
			);
		}
	} catch (error) {
		console.error('Shortcut registration failed:', error);
	}

	app.on('activate', function () {
		if (BrowserWindow.getAllWindows().length === 0) {
			createWindow();
		}
	});
});

app.on('will-quit', () => {
	globalShortcut.unregisterAll();
});

app.on('window-all-closed', function () {
	if (process.platform !== 'darwin') {
		app.quit();
	}
});

// Login-item arguments. When running from source, process.execPath is
// electron.exe, so the app directory has to be passed explicitly -- without it
// Windows would launch a bare Electron with no app to load. A packaged build
// (app.isPackaged) needs neither the path nor the directory.
const STARTUP_FLAG = '--startup';

function getLoginItemConfig(openAtLogin) {
	if (app.isPackaged) {
		return {
			openAtLogin,
			args: [STARTUP_FLAG],
		};
	}
	return {
		openAtLogin,
		path: process.execPath,
		args: [app.getAppPath(), STARTUP_FLAG],
	};
}

// IPC Handler for auto-start setting
ipcMain.handle('set-auto-start', async (event, enabled) => {
	try {
		app.setLoginItemSettings(getLoginItemConfig(enabled));
		return { success: true };
	} catch (error) {
		console.error('Error setting auto start:', error);
		return { success: false, error: error.message };
	}
});

// IPC: get auto-start setting.
// The args option is required so Windows matches the entry we registered
// rather than the bare path, which would always report false.
ipcMain.handle('get-auto-start', async () => {
	try {
		const { openAtLogin } = app.getLoginItemSettings(
			getLoginItemConfig(true)
		);
		return { success: true, value: openAtLogin };
	} catch (error) {
		console.error('Error getting auto start:', error);
		return { success: false, error: error.message };
	}
});
