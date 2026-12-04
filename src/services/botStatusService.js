import { ActivityType } from 'discord.js';
import config from '../config/application.js';

const KEY = 'bot:presence';
export const STATUS_TYPES = {
    custom: ActivityType.Custom,
    playing: ActivityType.Playing,
    watching: ActivityType.Watching,
    listening: ActivityType.Listening,
    competing: ActivityType.Competing,
};

function toPresence({ text, type = 'custom', state = 'online' }) {
    const activityType = STATUS_TYPES[type] ?? ActivityType.Custom;
    const activity = activityType === ActivityType.Custom
        ? { name: 'Custom Status', state: text, type: ActivityType.Custom }
        : { name: text, type: activityType };
    return { status: state, activities: [activity] };
}

export async function setBotStatus(client, settings) {
    client.user.setPresence(toPresence(settings));
    // Remembered so it survives restarts when the database is available.
    await client.db.set(KEY, settings).catch(() => {});
}

export async function resetBotStatus(client) {
    client.user.setPresence(config.bot.presence);
    await client.db.delete(KEY).catch(() => {});
}

export async function applySavedPresence(client) {
    const saved = await client.db.get(KEY);
    if (saved?.text) client.user.setPresence(toPresence(saved));
}
