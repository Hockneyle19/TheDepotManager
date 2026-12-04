import { ChannelType, EmbedBuilder, PermissionFlagsBits as P } from 'discord.js';
import { logger } from '../../utils/logger.js';
import { CHANNEL_LAYOUT } from './channelLayout.js';
import { CHANNEL_INTROS } from './channelIntros.js';

// Marker used to recognise (and update, not duplicate) the bot's own intro message.
const MARKER = 'Depot channel guide';

function buildEmbed(guild, def, category) {
    return new EmbedBuilder().setColor('#F1C40F')
        .setTitle(`🚉 #${def.name}`)
        .setDescription(CHANNEL_INTROS[def.name] || def.topic || 'A channel in the depot.')
        .setFooter({ text: `${MARKER} · ${category.replace(/^\S+\s/, '')}` });
}

async function findOwnIntro(channel, botId) {
    const pins = await channel.messages.fetchPins().catch(() => ({ items: [] }));
    const pinned = pins.items.map(i => i.message).find(m => m.author?.id === botId && m.embeds[0]?.footer?.text?.startsWith(MARKER));
    if (pinned) return { message: pinned, pinned: true };
    const recent = await channel.messages.fetch({ limit: 50 }).catch(() => null);
    const found = recent?.find(m => m.author?.id === botId && m.embeds[0]?.footer?.text?.startsWith(MARKER));
    return { message: found || null, pinned: false };
}

async function pinWithRetry(message, channel, me) {
    try { await message.pin('Depot channel guide'); return true; }
    catch (err) {
        if (err.code !== 50013) throw err; // missing permissions only
        // Give only the bot's own account pin rights on this channel, then retry once.
        await channel.permissionOverwrites.edit(me.id, { ManageMessages: true, PinMessages: true }, { reason: 'Depot channel guide: allow pinning' });
        await message.pin('Depot channel guide');
        return true;
    }
}

export async function introduceEachChannel(guild, { progress = async () => {} } = {}) {
    const me = guild.members.me || await guild.members.fetchMe();
    await guild.channels.fetch();
    const stats = { posted: 0, updated: 0, pinned: 0, missing: [], warnings: [] };
    let n = 0;
    const total = CHANNEL_LAYOUT.reduce((a, g) => a + g.channels.length, 0);

    for (const group of CHANNEL_LAYOUT) {
        for (const def of group.channels) {
            n++;
            const channel = guild.channels.cache.find(c => c.type === ChannelType.GuildText && c.name === def.name);
            if (!channel) { stats.missing.push(def.name); continue; }
            try {
                if (n % 5 === 0) await progress(`Introducing channels (${n}/${total})...`);
                const perms = channel.permissionsFor(me);
                if (!perms?.has([P.ViewChannel, P.SendMessages])) {
                    stats.warnings.push(`**#${def.name}**: I cannot send messages there.`);
                    continue;
                }
                const embed = buildEmbed(guild, def, group.category);
                const { message: existing, pinned } = await findOwnIntro(channel, me.id);
                let message;
                if (existing) { message = await existing.edit({ embeds: [embed] }); stats.updated++; }
                else { message = await channel.send({ embeds: [embed] }); stats.posted++; }
                if (!pinned) {
                    try { await pinWithRetry(message, channel, me); stats.pinned++; }
                    catch (err) { stats.warnings.push(`**#${def.name}**: posted but could not pin (${err.message}).`); }
                }
            } catch (err) {
                logger.error(`Depot intro: #${def.name} failed`, { error: err.message });
                stats.warnings.push(`**#${def.name}**: ${err.message}`);
            }
        }
    }
    return stats;
}
