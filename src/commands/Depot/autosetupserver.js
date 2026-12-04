import { SlashCommandBuilder, MessageFlags, EmbedBuilder } from 'discord.js';
import { runSetup } from '../../services/depot/depotService.js';
import { logger } from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('autosetupserver')
        .setDescription('Build the whole Depot server: roles, channels, permissions and panels (server owner only)')
        .setDMPermission(false),

    async execute(interaction, config, client) {
        const { guild, user } = interaction;
        const configuredOwner = process.env.DEPOT_OWNER_ID?.trim();
        const allowed = guild && user.id === guild.ownerId && (!configuredOwner || configuredOwner === user.id);
        if (!allowed) {
            const payload = { content: 'Only the server owner can use `/autosetupserver`.', flags: MessageFlags.Ephemeral };
            return interaction.deferred || interaction.replied ? interaction.editReply(payload) : interaction.reply(payload);
        }
        if (!interaction.deferred && !interaction.replied) await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const progress = (text) => interaction.editReply({ content: `⏳ ${text}` }).catch(() => {});
        try {
            await progress('Starting setup...');
            const s = await runSetup(guild, client, { ownerUserId: configuredOwner || null, progress });
            const embed = new EmbedBuilder().setColor('#2ECC71').setTitle('🚉 The depot is ready')
                .addFields(
                    { name: 'Roles', value: `${s.rolesCreated} created, ${s.rolesExisting} already existed`, inline: true },
                    { name: 'Categories', value: `${s.categoriesCreated} created, ${s.categoriesExisting} already existed`, inline: true },
                    { name: 'Channels', value: `${s.channelsCreated} created, ${s.channelsExisting} already existed`, inline: true },
                    { name: 'Management roles on you', value: s.assigned.length ? s.assigned.join(', ') : 'None', inline: false },
                    { name: 'Panels posted', value: String(s.panels), inline: true },
                );
            if (s.warnings.length) embed.addFields({ name: 'Needs attention', value: s.warnings.join('\n').slice(0, 1000) });
            embed.addFields({ name: 'Next step', value: 'Server Settings > Roles: keep my role above the member, interest, subscriber and special roles, and below the staff roles. Existing roles and channels were never edited or deleted.' });
            await interaction.editReply({ content: null, embeds: [embed] });
            logger.info('Depot /autosetupserver completed', { guildId: guild.id, userId: user.id, rolesCreated: s.rolesCreated, channelsCreated: s.channelsCreated });
        } catch (error) {
            logger.error('Depot /autosetupserver failed', { guildId: guild.id, error: error.message });
            await interaction.editReply({ content: `❌ Setup stopped: ${error.message}` }).catch(() => {});
        }
    },
};
