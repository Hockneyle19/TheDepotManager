import { Events, ActivityType } from 'discord.js';
import config from '../config/application.js';
import { resetBotStatus } from './botStatusService.js';
import { logger } from '../utils/logger.js';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let restarting = false;
export const isRestarting = () => restarting;

const custom = (text, status = 'online') => ({
    status, activities: [{ name: 'Custom Status', state: text, type: ActivityType.Custom }],
});

// Drops Discord.js caches (users, members, messages). The bot's own data store is not touched.
function clearTemporaryCache(client) {
    for (const guild of client.guilds.cache.values()) {
        guild.members.cache.sweep(m => m.id !== client.user.id);
        guild.presences?.cache?.clear();
        for (const channel of guild.channels.cache.values()) channel.messages?.cache?.clear();
    }
    client.users.cache.sweep(u => u.id !== client.user.id);
}

/**
 * Soft restart inside the running process: 3 "Restart pending" status updates, go offline,
 * clear caches, log back in, say "I am back", then return to the default status.
 * If the bot cannot log back in, the process exits so Railway restarts it.
 */
export async function restartBot(client, { onBack = async () => {} } = {}) {
    if (restarting) return false;
    restarting = true;
    try {
        for (let i = 3; i >= 1; i--) {
            client.user.setPresence(custom(`Restart pending (${i})`, 'idle'));
            await sleep(3000);
        }
        clearTemporaryCache(client);
        await client.destroy(); // goes offline
        await sleep(5000);

        const ready = new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('Timed out waiting for Discord')), 60000);
            client.once(Events.ClientReady, () => { clearTimeout(timer); resolve(); });
        });
        await client.login(config.bot.token);
        await ready;

        client.user.setPresence(custom('I am back'));
        await onBack().catch(() => {});
        await sleep(10000);
        await resetBotStatus(client); // default: "Managing the depot"
        logger.info('Bot restart complete');
        return true;
    } catch (error) {
        logger.error('Bot restart failed, exiting so Railway restarts the service', { error: error.message });
        process.exit(1);
    } finally {
        restarting = false;
    }
}
