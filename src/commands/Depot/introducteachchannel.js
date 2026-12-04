import { SlashCommandBuilder, MessageFlags, EmbedBuilder } from 'discord.js';
import { introduceEachChannel } from '../../services/depot/introService.js';
import { logger } from '../../utils/logger.js';

export default {
    guildScoped: true,
    data: new SlashCommandBuilder()
        .setName('introducteachchannel')
        .setDescription('Post and pin a short guide message in each depot channel (server owner only)')
        .setDMPermission(false),

    async execute(interaction) {
        const { guild, user } = interaction;
        const configuredOwner = process.env.DEPOT_OWNER_ID?.trim();
        const allowed = guild && user.id === guild.ownerId && (!configuredOwner || configuredOwner === user.id);
        if (!allowed) {
            const payload = { content: 'Only the server owner can use `/introducteachchannel`.', flags: MessageFlags.Ephemeral };
            return interaction.deferred || interaction.replied ? interaction.editReply(payload) : interaction.reply(payload);
        }
        if (!interaction.deferred && !interaction.replied) await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const progress = (text) => interaction.editReply({ content: `⏳ ${text}` }).catch(() => {});
        try {
            await progress('Starting...');
            const s = await introduceEachChannel(guild, { progress });
            const embed = new EmbedBuilder().setColor('#2ECC71').setTitle('📌 Channel guides ready')
                .addFields(
                    { name: 'Posted', value: String(s.posted), inline: true },
                    { name: 'Updated', value: String(s.updated), inline: true },
                    { name: 'Newly pinned', value: String(s.pinned), inline: true },
                );
            if (s.missing.length) embed.addFields({ name: 'Channels not found', value: s.missing.map(n => `#${n}`).join(', ').slice(0, 1000) });
            if (s.warnings.length) embed.addFields({ name: 'Needs attention', value: s.warnings.join('\n').slice(0, 1000) });
            await interaction.editReply({ content: null, embeds: [embed] });
            logger.info('Depot /introducteachchannel completed', { guildId: guild.id, posted: s.posted, updated: s.updated });
        } catch (error) {
            logger.error('Depot /introducteachchannel failed', { guildId: guild.id, error: error.message });
            await interaction.editReply({ content: `❌ Stopped: ${error.message}` }).catch(() => {});
        }
    },
};
