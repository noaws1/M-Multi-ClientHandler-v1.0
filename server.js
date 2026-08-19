const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { launchAccount } = require('./src/robloxLauncher');
const { startUnlocker } = require('./unlocker.js');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

const ACCOUNTS_FILE = (process.versions && process.versions.electron) 
    ? path.join(path.dirname(process.execPath), 'accounts.json') 
    : path.join(__dirname, 'accounts.json');

if (!fs.existsSync(ACCOUNTS_FILE)) {
    fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify([]));
}

let unlockerInterval;

app.get('/api/accounts', (req, res) => {
    try {
        const data = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
        res.json(JSON.parse(data));
    } catch (e) {
        res.status(500).json({ error: "Failed to read accounts" });
    }
});

app.post('/api/accounts', (req, res) => {
    try {
        fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(req.body, null, 2));
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: "Failed to save accounts" });
    }
});

app.post('/api/settings/always-on-top', (req, res) => {
    const { alwaysOnTop } = req.body;
    try {
        if (process.versions && process.versions.electron) {
            const { BrowserWindow } = require('electron');
            const win = BrowserWindow.getAllWindows()[0];
            if (win) {
                win.setAlwaysOnTop(alwaysOnTop);
            }
        }
        res.json({ success: true });
    } catch (e) {
        res.json({ success: false, error: e.message });
    }
});

app.post('/api/launch', async (req, res) => {
    const { cookie, placeId } = req.body;
    
    if (!cookie || !placeId) {
        return res.status(400).json({ error: "Missing cookie or placeId" });
    }

    io.emit('serverLog', { message: `Initializing launch for Place ID ${placeId}...`, type: 'info' });
    
    const result = await launchAccount(cookie, placeId);
    
    if (result.success) {
        io.emit('serverLog', { message: `Client launched successfully!`, type: 'success' });
        res.json(result);
    } else {
        io.emit('serverLog', { message: `Launch failed: ${result.error}`, type: 'error' });
        res.status(500).json(result);
    }
});

io.on('connection', (socket) => {
    console.log('UI Connected');
    socket.emit('serverLog', { message: 'Connected to Multi-Account Launcher backend.', type: 'info' });
});

process.on('SIGINT', () => {
    console.log("Shutting down...");
    if (unlockerInterval) clearInterval(unlockerInterval);
    process.exit(0);
});

function startServer(port = 3000) {
    return new Promise((resolve) => {
        server.listen(port, () => {
            console.log(`\n======================================`);
            console.log(`Roblox Multi-Account Launcher Backend`);
            console.log(`Running on http://localhost:${port}`);
            console.log(`======================================\n`);
            
            console.log("Starting Mutex Unlocker in background...");
            unlockerInterval = startUnlocker();
            resolve();
        });
    });
}

if (require.main === module) {
    startServer(3000);
}

module.exports = { startServer };
