const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const handleExePath = path.join(__dirname, 'handle64.exe');

function unlockRobloxClients() {
    if (!fs.existsSync(handleExePath)) {
        console.error("handle64.exe not found! Please download it from https://live.sysinternals.com/handle64.exe and place it in the same directory.");
        return;
    }

    try {
        const out = execSync(`"${handleExePath}" -accepteula -a -p RobloxPlayerBeta.exe`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
        const lines = out.split('\n');
        
        let currentPid = null;
        let closedCount = 0;

        for (const line of lines) {
            const pidMatch = line.match(/RobloxPlayerBeta\.exe pid: (\d+)/);
            if (pidMatch) {
                currentPid = pidMatch[1];
            }

            if ((line.includes('ROBLOX_singletonEvent') || line.includes('ROBLOX_singletonMutex') || line.includes('ROBLOX_singleton')) || 
                (line.includes('Mutant') && line.includes('RobloxPlayerBeta.exe.mtx'))) {
                const handleMatch = line.match(/^\s*([0-9A-Fa-f]+):/);
                if (handleMatch && currentPid) {
                    const handleId = handleMatch[1];
                    try {
                        execSync(`"${handleExePath}" -c ${handleId} -p ${currentPid} -y`, { stdio: 'ignore' });
                        console.log(`Unlocked Mutex: Handle ${handleId} on PID ${currentPid}`);
                        closedCount++;
                    } catch (e) {
                        
                    }
                }
            }
        }
        
        if (closedCount > 0) {
            console.log(`Successfully bypassed ${closedCount} Roblox checks! You can now open another Roblox client.`);
        }
    } catch (e) {
        
        if (e.status === 1 && (!e.stdout || !e.stdout.toString().includes('No matching handles'))) {
             
        }
    }
}

function isAdmin() {
    try {
        execSync('net session', { stdio: 'ignore' });
        return true;
    } catch (e) {
        return false;
    }
}

if (require.main === module) {
    if (!isAdmin()) {
        console.log("Not running as Administrator. Elevating privileges...");
        try {
            
            execSync(`powershell Start-Process node -ArgumentList '"${__filename}"' -Verb RunAs`);
            process.exit(0);
        } catch (e) {
            console.error("Failed to elevate to Administrator. Please run the terminal as Administrator.");
            process.exit(1);
        }
    }

    console.log("Roblox Multi-Client Unlocker Started.");
    console.log("Checking every 3 seconds for new Roblox instances...");
    setInterval(unlockRobloxClients, 3000);
}

function startUnlocker() {
    console.log("Roblox Multi-Client Unlocker Started in Background.");
    console.log("Checking every 3 seconds for new Roblox instances...");
    return setInterval(unlockRobloxClients, 3000);
}

module.exports = { unlockRobloxClients, startUnlocker, isAdmin };
