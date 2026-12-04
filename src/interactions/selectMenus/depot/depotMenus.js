import { MessageFlags } from 'discord.js';
import { setInterests, requestRole } from '../../../services/depot/depotService.js';
import { logger } from '../../../utils/logger.js';

const eph = (content) => ({ content, flags: MessageFlags.Ephemeral });
const safe = (fn) => async (interaction, client) => {
    try { await fn(interaction, client); }
    catch (err) {
        logger.error('Depot select error', { customId: interaction.customId, error: err.message });
        const payload = eph('Something went wrong. Please tell staff.');
        if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
        else await interaction.reply(payload).catch(() => {});
    }
};

export default [
    { name: 'depot_interests', execute: safe(async (interaction) => {
        const r = await setInterests(interaction.member, interaction.values);
        await interaction.reply(eph(r.verified
            ? `Updated your interests (${r.count} selected).`
            : `Updated your interests (${r.count} selected). Verify in #welcome to unlock the rest of the network.`));
    }) },
    { name: 'depot_request', execute: safe(async (interaction) => {
        const r = await requestRole(interaction.member, interaction.values[0]);
        await interaction.reply(eph(r.message));
    }) },
];
