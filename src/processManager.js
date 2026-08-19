const { spawn, execSync } = require('child_process');
const path = require('path');

class ProcessManager {
    constructor(io, studioExePath) {
        this.io = io;
        this.studioExePath = studioExePath;
        this.serverProcess = null;
        this.clientProcesses = new Map();
        this.port = 53640;
    }

    killProcessTree(pid) {
        try {
            if (process.platform === 'win32') {
                execSync(`taskkill /pid ${pid} /T /F`, { stdio: 'ignore' });
            } else {
                process.kill(pid);
            }
        } catch (e) {
            
        }
    }

    startServer(placeFilePath) {
        if (this.serverProcess) {
            this.io.emit('serverLog', { message: 'Server is already running.\n', type: 'error' });
            return;
        }

        if (!placeFilePath) {

            this.io.emit('serverLog', { message: 'Warning: No place file selected, loading empty baseplate.\n', type: 'warning' });
        }

        const args = [
            '-task', 'StartServer',
            '-port', this.port.toString()
        ];
        if (placeFilePath) {
            args.push('-localPlaceFile', placeFilePath);
        }

        this.io.emit('serverStatus', 'Starting');
        this.io.emit('serverLog', { message: `Spawning server: ${this.studioExePath} ${args.join(' ')}\n`, type: 'info' });

        this.serverProcess = spawn(this.studioExePath, args, { detached: false });

        this.serverProcess.stdout.on('data', (data) => {
            const str = data.toString();
            this.io.emit('serverLog', { message: str, type: 'info' });
            if (str.includes('Server started') || str.includes('DataModel:')) {
                this.io.emit('serverStatus', 'Connected');
            }
        });

        this.serverProcess.stderr.on('data', (data) => {
            this.io.emit('serverLog', { message: data.toString(), type: 'error' });
        });

        this.serverProcess.on('close', (code) => {
            this.io.emit('serverLog', { message: `Server exited with code ${code}\n`, type: 'info' });
            this.io.emit('serverStatus', 'Disconnected');
            this.serverProcess = null;
        });

        setTimeout(() => {
            if (this.serverProcess) this.io.emit('serverStatus', 'Connected');
        }, 5000);
    }

    startClient(clientId) {
        if (this.clientProcesses.has(clientId)) return;

        const args = [
            '-task', 'StartClient',
            '-port', this.port.toString(),
            '-server', '127.0.0.1'
        ];

        this.io.emit('clientStatus', { id: clientId, status: 'Starting' });
        this.io.emit('clientLog', { id: clientId, message: `Spawning client ${clientId}\n`, type: 'info' });

        const clientProcess = spawn(this.studioExePath, args, { detached: false });
        this.clientProcesses.set(clientId, clientProcess);

        clientProcess.stdout.on('data', (data) => {
            this.io.emit('clientLog', { id: clientId, message: data.toString(), type: 'info' });
        });

        clientProcess.stderr.on('data', (data) => {
            this.io.emit('clientLog', { id: clientId, message: data.toString(), type: 'error' });
        });

        clientProcess.on('close', (code) => {
            this.io.emit('clientLog', { id: clientId, message: `Client exited with code ${code}\n`, type: 'info' });
            this.io.emit('clientStatus', { id: clientId, status: 'Disconnected' });
            this.clientProcesses.delete(clientId);
        });

        setTimeout(() => {
            if (this.clientProcesses.has(clientId)) {
                this.io.emit('clientStatus', { id: clientId, status: 'Connected' });
            }
        }, 5000);
    }

    stopAll() {
        if (this.serverProcess) {
            this.killProcessTree(this.serverProcess.pid);
            this.serverProcess = null;
            this.io.emit('serverStatus', 'Disconnected');
        }

        for (const [id, proc] of this.clientProcesses.entries()) {
            this.killProcessTree(proc.pid);
            this.io.emit('clientStatus', { id: id, status: 'Disconnected' });
        }
        this.clientProcesses.clear();
    }
}

module.exports = ProcessManager;
