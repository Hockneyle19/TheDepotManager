import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { botConfig } from '../../config/bot.js';
import { setBotStatus, resetBotStatus } from '../../services/botStatusService.js';
import { logger } from '../../utils/logger.js';

export default {
    guildScoped: true,
    data: new SlashCommandBuilder()
        .setName('status')
        .setDescription("Change the bot's status text, e.g. \"Have you seen xyz\" (server owner only)")
        .setDMPermission(false)
        .addStringOption(o => o.setName('text').setDescription('The status to show under the bot name').setMaxLength(128))
        .addStringOption(o => o.setName('type').setDescription('How the status is shown (keeps the current one if left out)')
            .addChoices(
                { name: 'Custom text', value: 'custom' }, { name: 'Playing', value: 'playing' },
                { name: 'Watching', value: 'watching' }, { name: 'Listening to', value: 'listening' },
                { name: 'Competing in', value: 'competing' }))
        .addStringOption(o => o.setName('state').setDescription('Online dot colour (keeps the current one if left out)')
            .addChoices({ name: 'Online', value: 'online' }, { name: 'Idle', value: 'idle' }, { name: 'Do not disturb', value: 'dnd' }))
        .addBooleanOption(o => o.setName('reset').setDescription('Restore the default status')),

    async execute(interaction, config, client) {
        const { user, guild } = interaction;
        const owners = [process.env.DEPOT_OWNER_ID?.trim(), guild?.ownerId, ...(botConfig.owners || [])].filter(Boolean);
        if (!owners.includes(user.id)) {
            return interaction.reply({ content: 'Only the server owner can change my status.', flags: MessageFlags.Ephemeral });
        }
        const text = interaction.options.getString('text')?.trim();
        const reset = interaction.options.getBoolean('reset');
        const type = interaction.options.getString('type');
        const state = interaction.options.getString('state');
        if (!reset && !text && !state) {
            return interaction.reply({ content: 'Give me some `text`, a `state`, or set `reset` to restore the default.', flags: MessageFlags.Ephemeral });
        }
        try {
            if (reset) {
                await resetBotStatus(client);
                await interaction.reply({ content: 'Status restored to the default.', flags: MessageFlags.Ephemeral });
            } else {
                await setBotStatus(client, { text, type, state });
                const parts = [text && `text **${text}**`, state && `dot **${state}**`].filter(Boolean);
                await interaction.reply({ content: `Status changed: ${parts.join(', ')}.`, flags: MessageFlags.Ephemeral });
            }
            logger.info('Bot status changed', { userId: user.id, reset: !!reset });
        } catch (error) {
            logger.error('Bot status change failed', { error: error.message });
            await interaction.reply({ content: 'I could not change my status. Please try again.', flags: MessageFlags.Ephemeral }).catch(() => {});
        }
    },
};
