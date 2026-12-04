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

// Change the text, the online dot, or both. Anything not given keeps its current value.
export async function setBotStatus(client, { text, type, state } = {}) {
    const current = client.user.presence;
    const saved = (await client.db.get(KEY).catch(() => null)) || {};
    const settings = {
        text: text ?? saved.text,
        type: type ?? saved.type ?? 'custom',
        state: state ?? current?.status ?? 'online',
    };
    const presence = settings.text
        ? toPresence(settings)
        : { status: settings.state, activities: current?.activities?.map(a => ({ name: a.name, state: a.state ?? undefined, type: a.type })) ?? config.bot.presence.activities };
    client.user.setPresence(presence);
    // Remembered so it survives restarts when the database is available.
    await client.db.set(KEY, settings).catch(() => {});
    return settings;
}

export async function resetBotStatus(client) {
    client.user.setPresence(config.bot.presence);
    await client.db.delete(KEY).catch(() => {});
}

export async function applySavedPresence(client) {
    const saved = await client.db.get(KEY);
    if (saved?.text) client.user.setPresence(toPresence(saved));
    else if (saved?.state) client.user.setPresence({ ...config.bot.presence, status: saved.state });
}
