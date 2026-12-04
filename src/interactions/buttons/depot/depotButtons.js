import { MessageFlags } from 'discord.js';
import { verifyMember, describeRoles, reviewRequest } from '../../../services/depot/depotService.js';
import { logger } from '../../../utils/logger.js';

const eph = (content) => ({ content, flags: MessageFlags.Ephemeral });
const safe = (fn) => async (interaction, client, args) => {
    try { await fn(interaction, client, args); }
    catch (err) {
        logger.error('Depot button error', { customId: interaction.customId, error: err.message });
        const payload = eph('Something went wrong. Please check that my role is above the roles I manage, or tell staff.');
        if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
        else await interaction.reply(payload).catch(() => {});
    }
};

export default [
    { name: 'depot_verify', execute: safe(async (interaction) => {
        const result = await verifyMember(interaction.member);
        await interaction.reply(eph(result.message));
    }) },
    { name: 'depot_roles', execute: safe(async (interaction) => {
        await interaction.reply(eph(`🎫 Your roles: ${await describeRoles(interaction.member)}`));
    }) },
    { name: 'depot_review', execute: safe(async (interaction, client, args) => {
        const [action, userId, key] = args;
        const result = await reviewRequest(interaction, action, userId, key);
        if (!result.ok) return interaction.reply(eph(result.message));
        const embed = interaction.message.embeds[0];
        await interaction.update({
            content: `${action === 'approve' ? '✅' : '❌'} ${result.message} Reviewed by ${interaction.user}.`,
            embeds: embed ? [embed] : [], components: [],
        });
    }) },
];
