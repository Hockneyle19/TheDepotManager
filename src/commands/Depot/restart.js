import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { botConfig } from '../../config/bot.js';
import { restartBot, isRestarting } from '../../services/restartService.js';
import { logger } from '../../utils/logger.js';

export default {
    guildScoped: true,
    data: new SlashCommandBuilder()
        .setName('restart')
        .setDescription('Restart the bot: it goes offline briefly, clears its cache and comes back (server owner only)')
        .setDMPermission(false),

    async execute(interaction, config, client) {
        const { user, guild } = interaction;
        const owners = [process.env.DEPOT_OWNER_ID?.trim(), guild?.ownerId, ...(botConfig.owners || [])].filter(Boolean);
        if (!owners.includes(user.id)) {
            return interaction.reply({ content: 'Only the server owner can restart me.', flags: MessageFlags.Ephemeral });
        }
        if (isRestarting()) {
            return interaction.reply({ content: 'A restart is already in progress.', flags: MessageFlags.Ephemeral });
        }
        await interaction.reply({ content: '🔄 Restart pending. I will be offline for a few seconds.', flags: MessageFlags.Ephemeral });
        logger.info('Bot restart requested', { userId: user.id, guildId: guild?.id });
        await restartBot(client, {
            onBack: () => interaction.editReply({ content: '✅ I am back.' }),
        });
    },
};
