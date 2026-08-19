const fs = require('fs').promises;
const path = require('path');
const os = require('os');

/**
 * يبحث عن مسار RobloxPlayerBeta.exe في جهاز المستخدم.
 * @returns {string|null} مسار ملف التشغيل أو null إذا لم يجده
 */
async function findRobloxStudio() {
    console.log('Locating RobloxPlayerBeta...');
    const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    
    if (!localAppData) {
        throw new Error('LOCALAPPDATA environment variable not found');
    }

    const robloxPath = path.join(localAppData, 'Roblox', 'Versions');
    
    try {
        const versions = await fs.readdir(robloxPath);
        
        // Find the latest version folder that contains RobloxPlayerBeta.exe
        for (const version of versions.reverse()) { // Check newest first
            const studioPath = path.join(robloxPath, version, 'RobloxPlayerBeta.exe');
            try {
                await fs.access(studioPath);
                console.log(`Found RobloxPlayerBeta at: ${studioPath}`);
                return studioPath;
            } catch {
                // Not in this folder, continue searching
            }
        }
    } catch (err) {
        console.error('Error searching for Roblox:', err);
    }

    return null;
}

module.exports = { findRobloxStudio };
