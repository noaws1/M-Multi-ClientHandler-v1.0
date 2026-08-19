const https = require('https');
const { execSync } = require('child_process');
const { findRobloxStudio } = require('./robloxLocator'); 

async function fetchCsrfToken(cookie) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'auth.roblox.com',
            port: 443,
            path: '/v2/logout',
            method: 'POST',
            headers: {
                'Cookie': `.ROBLOSECURITY=${cookie}`,
                'Content-Length': '0'
            }
        };

        const req = https.request(options, (res) => {
            const csrf = res.headers['x-csrf-token'];
            if (csrf) {
                resolve(csrf);
            } else {
                reject(new Error(`Failed to fetch CSRF Token. Status Code: ${res.statusCode}`));
            }
        });

        req.on('error', (e) => reject(e));
        req.end();
    });
}

async function getAuthTicket(cookie, csrfToken) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'auth.roblox.com',
            port: 443,
            path: '/v1/authentication-ticket',
            method: 'POST',
            headers: {
                'Cookie': `.ROBLOSECURITY=${cookie}`,
                'X-CSRF-TOKEN': csrfToken,
                'Referer': 'https://www.roblox.com/',
                'Content-Type': 'application/json',
                'Content-Length': '0'
            }
        };

        const req = https.request(options, (res) => {
            const ticket = res.headers['rbx-authentication-ticket'];
            if (ticket) {
                resolve(ticket);
            } else {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    reject(new Error(`Failed to get Auth Ticket. Status Code: ${res.statusCode}, Body: ${data}`));
                });
            }
        });

        req.on('error', (e) => reject(e));
        req.end();
    });
}

function getRobloxProcessCount() {
    try {
        const out = execSync('tasklist /FI "IMAGENAME eq RobloxPlayerBeta.exe" /NH', { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
        const lines = out.split('\n').filter(l => l.includes('RobloxPlayerBeta.exe'));
        return lines.length;
    } catch (e) {
        return 0;
    }
}

function forceUnlockMutex() {
    try {
        const { unlockRobloxClients } = require('../unlocker');
        unlockRobloxClients();
        console.log("Mutex unlocked before launch.");
    } catch (e) {
        console.error("Could not run unlocker:", e.message);
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function launchAccount(cookie, placeId, maxRetries = 2) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            
            forceUnlockMutex();
            await sleep(500);

            console.log(`[Attempt ${attempt}/${maxRetries}] Fetching CSRF Token...`);
            const csrf = await fetchCsrfToken(cookie);
            
            console.log("Fetching Auth Ticket...");
            const ticket = await getAuthTicket(cookie, csrf);
            
            const processesBefore = getRobloxProcessCount();
            console.log(`Roblox processes before launch: ${processesBefore}`);

            const launchTime = Date.now();
            const browserTrackerId = Math.floor(Math.random() * 100000000000);
            
            const uri = `roblox-player:1+launchmode:play+gameinfo:${ticket}+launchtime:${launchTime}+placelauncherurl:https%3A%2F%2Fassetgame.roblox.com%2Fgame%2FPlaceLauncher.ashx%3Frequest%3DRequestGame%26browserTrackerId%3D${browserTrackerId}%26placeId%3D${placeId}%26isPlayTogetherGame%3Dfalse+browsertrackerid:${browserTrackerId}+robloxLocale:en_us+gameLocale:en_us`;

            console.log("Launching Roblox...");
            execSync(`powershell -Command "Start-Process '${uri}'"`, { timeout: 15000 });

            let verified = false;
            for (let check = 0; check < 10; check++) {
                await sleep(2000);
                const processesAfter = getRobloxProcessCount();
                console.log(`Verification check ${check + 1}/10: ${processesAfter} processes (was ${processesBefore})`);
                if (processesAfter > processesBefore) {
                    verified = true;
                    break;
                }
            }

            if (verified) {
                console.log("✅ Launch verified! New Roblox process detected.");
                return { success: true, message: "Launched and verified successfully!" };
            } else {
                console.log(`❌ No new process detected on attempt ${attempt}.`);
                if (attempt < maxRetries) {
                    console.log("Retrying...");
                    await sleep(2000);
                }
            }
        } catch (e) {
            console.error(`Launch Error (attempt ${attempt}):`, e.message);
            if (attempt >= maxRetries) {
                return { success: false, error: e.message };
            }
            await sleep(2000);
        }
    }

    return { success: false, error: "Failed to launch after all retries - no new Roblox process detected." };
}

module.exports = { launchAccount };
