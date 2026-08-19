const socket = io();

const placeIdInput = document.getElementById('placeId');
const addAccountBtn = document.getElementById('addAccountBtn');
const runAllBtn = document.getElementById('runAllBtn');
const addAccountForm = document.getElementById('addAccountForm');
const accountNameInput = document.getElementById('accountName');
const cookieInput = document.getElementById('cookie');
const saveAccountBtn = document.getElementById('saveAccountBtn');
const cancelAddBtn = document.getElementById('cancelAddBtn');
const accountsList = document.getElementById('accountsList');
const logConsole = document.getElementById('logConsole');

const navDashboard = document.getElementById('navDashboard');
const navSettings = document.getElementById('navSettings');
const dashboardView = document.getElementById('dashboardView');
const settingsView = document.getElementById('settingsView');
const alwaysOnTopToggle = document.getElementById('alwaysOnTopToggle');

navDashboard.onclick = (e) => {
    e.preventDefault();
    navDashboard.classList.add('active');
    navSettings.classList.remove('active');
    dashboardView.classList.remove('hidden');
    settingsView.classList.add('hidden');
};

navSettings.onclick = (e) => {
    e.preventDefault();
    navSettings.classList.add('active');
    navDashboard.classList.remove('active');
    settingsView.classList.remove('hidden');
    dashboardView.classList.add('hidden');
};

alwaysOnTopToggle.onchange = async (e) => {
    const isTop = e.target.checked;
    try {
        await fetch('/api/settings/always-on-top', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ alwaysOnTop: isTop })
        });
        log(`Always on Top: ${isTop ? 'Enabled' : 'Disabled'}`, 'info');
    } catch (err) {
        log('Failed to update setting', 'error');
    }
};

let accounts = [];

socket.on('serverLog', (data) => {
    log(data.message, data.type);
});

function log(message, type = 'info') {
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    const time = new Date().toLocaleTimeString();
    entry.textContent = `[${time}] ${message}`;
    logConsole.appendChild(entry);
    logConsole.scrollTop = logConsole.scrollHeight;
}

async function loadAccounts() {
    try {
        const res = await fetch('/api/accounts');
        accounts = await res.json();
        renderAccounts();
    } catch (e) {
        log('Failed to load accounts from server', 'error');
    }
}

async function saveAccounts() {
    try {
        await fetch('/api/accounts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(accounts)
        });
    } catch (e) {
        log('Failed to save accounts to server', 'error');
    }
}

function renderAccounts() {
    accountsList.innerHTML = '';
    
    if (accounts.length === 0) {
        accountsList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">◇</div>
                <p>No accounts added yet</p>
            </div>
        `;
        return;
    }

    accounts.forEach((acc, index) => {
        const item = document.createElement('div');
        item.className = 'account-item';
        
        const initial = (acc.name && acc.name.length > 0) ? acc.name[0].toUpperCase() : (index + 1);
        
        item.innerHTML = `
            <div class="account-meta">
                <div class="account-avatar">${initial}</div>
                <div class="account-details">
                    <div class="account-name">${acc.name || 'Account ' + (index + 1)}</div>
                    <div class="account-cookie-preview">${acc.cookie.substring(0, 40)}…</div>
                </div>
            </div>
            <div class="account-actions">
                <button class="btn btn-accent btn-sm launch-btn" data-index="${index}">▶ Play</button>
                <button class="btn btn-danger btn-sm delete-btn" data-index="${index}">✕</button>
            </div>
        `;
        
        accountsList.appendChild(item);
    });

    document.querySelectorAll('.launch-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.index);
            launchAccount(accounts[idx].cookie);
        });
    });

    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.index);
            const name = accounts[idx].name || `Account ${idx + 1}`;
            accounts.splice(idx, 1);
            saveAccounts();
            renderAccounts();
            log(`Removed: ${name}`);
        });
    });
}

addAccountBtn.onclick = () => {
    addAccountForm.classList.remove('hidden');
    addAccountBtn.classList.add('hidden');
};

cancelAddBtn.onclick = () => {
    addAccountForm.classList.add('hidden');
    addAccountBtn.classList.remove('hidden');
    accountNameInput.value = '';
    cookieInput.value = '';
};

// Run All
runAllBtn.onclick = async () => {
    if (accounts.length === 0) {
        alert("No accounts to run.");
        return;
    }
    const placeId = placeIdInput.value.trim();
    if (!placeId) {
        alert("Please enter a Place ID first.");
        return;
    }
    
    log(`Launching all ${accounts.length} accounts…`, 'info');
    runAllBtn.disabled = true;
    const originalText = runAllBtn.textContent;
    runAllBtn.textContent = '⏳ Running…';
    
    for (let i = 0; i < accounts.length; i++) {
        log(`[${i + 1}/${accounts.length}] Launching ${accounts[i].name || 'Account ' + (i + 1)}…`, 'info');
        await launchAccount(accounts[i].cookie);
        if (i < accounts.length - 1) {
            await new Promise(r => setTimeout(r, 3000));
        }
    }
    
    log(`All accounts launched.`, 'success');
    runAllBtn.disabled = false;
    runAllBtn.textContent = originalText;
};

saveAccountBtn.onclick = async () => {
    const cookie = cookieInput.value.trim();
    const name = accountNameInput.value.trim();
    
    if (!cookie) {
        alert("Please enter a valid .ROBLOSECURITY cookie.");
        return;
    }
    
    accounts.push({ name, cookie });
    await saveAccounts();
    renderAccounts();
    
    log(`Added: ${name || 'Unnamed'}`, 'success');
    cancelAddBtn.click();
};

async function launchAccount(cookie) {
    const placeId = placeIdInput.value.trim();
    if (!placeId) {
        alert("Please enter a Place ID first.");
        return;
    }
    
    log(`Requesting launch for Place ${placeId}…`, 'info');
    
    try {
        const res = await fetch('/api/launch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cookie, placeId })
        });
        
        const data = await res.json();
        if (!data.success) {
            log(`Launch Error: ${data.error}`, 'error');
        }
    } catch (e) {
        log(`Launch Request Failed`, 'error');
    }
}

loadAccounts();
