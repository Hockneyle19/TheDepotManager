import { EmbedBuilder, PermissionFlagsBits as P } from 'discord.js';
import { logger } from '../../utils/logger.js';

// All bot logs go to this channel. Override with the BOT_LOG_CHANNEL_ID variable if it ever changes.
const DEFAULT_LOG_CHANNEL_ID = '1578537498093686813';
const logChannelId = () => process.env.BOT_LOG_CHANNEL_ID?.trim() || DEFAULT_LOG_CHANNEL_ID;
const COLORS = { success: '#2ECC71', failed: '#E74C3C', blocked: '#E67E22' };
const LABELS = { success: 'Success', failed: 'Failed', blocked: 'Blocked (no permission)' };

function describeCommand(interaction) {
    const group = interaction.options?.getSubcommandGroup?.(false);
    const sub = interaction.options?.getSubcommand?.(false);
    return ['/' + interaction.commandName, group, sub].filter(Boolean).join(' ');
}

// Only option NAMES are logged, never their values (they can hold private text such as DMs or reasons).
function optionNames(interaction) {
    const walk = (opts = []) => opts.flatMap(o => (o.options ? walk(o.options) : [o.name]));
    return walk(interaction.options?.data);
}

/**
 * Posts an embed to the bot logs channel describing a command that was executed.
 * Never throws and is not awaited by callers, so it cannot slow down or break a command.
 */
export async function logCommandExecution(interaction, outcome, { error = null, startedAt = null } = {}) {
    try {
        const guild = interaction.guild;
        if (!guild) return;
        const channel = guild.channels.cache.get(logChannelId()) || await guild.channels.fetch(logChannelId()).catch(() => null);
        if (!channel?.isTextBased?.()) return;
        const me = guild.members.me;
        if (me && !channel.permissionsFor(me)?.has([P.ViewChannel, P.SendMessages, P.EmbedLinks])) return;

        const names = optionNames(interaction);
        const embed = new EmbedBuilder()
            .setColor(COLORS[outcome] || COLORS.success)
            .setTitle(`${describeCommand(interaction)}`)
            .addFields(
                { name: 'User', value: `${interaction.user} (${interaction.user.tag})`, inline: true },
                { name: 'Channel', value: `${interaction.channel ?? 'Unknown'}`, inline: true },
                { name: 'Result', value: LABELS[outcome] || outcome, inline: true },
            )
            .setFooter({ text: `User ID ${interaction.user.id}` })
            .setTimestamp();
        if (names.length) embed.addFields({ name: 'Options used', value: names.map(n => `\`${n}\``).join(', ').slice(0, 1000) });
        if (startedAt) embed.addFields({ name: 'Time taken', value: `${Date.now() - startedAt} ms`, inline: true });
        if (error) embed.addFields({ name: 'Error', value: String(error.message || error).slice(0, 500) });

        await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    } catch (err) {
        logger.debug('Command log failed', { error: err.message });
    }
}
