import { SlashCommandBuilder, PermissionFlagsBits, ChannelType, MessageFlags } from 'discord.js';
import { embedTemplates } from '../../services/depot/embedTemplates.js';
import { logger } from '../../utils/logger.js';

export default {
    guildScoped: true,
    category: 'Depot',
    data: new SlashCommandBuilder()
        .setName('postembed')
        .setDescription('Post a ready-made embed, such as the server rules, to a channel')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .setDMPermission(false)
        .addStringOption(o => o.setName('template').setDescription('Which embed to post').setRequired(true)
            .addChoices(...Object.entries(embedTemplates).map(([value, t]) => ({ name: t.label, value }))))
        .addChannelOption(o => o.setName('channel').setDescription('Where to post it (this channel if left out)')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)),

    async execute(interaction) {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
            return interaction.reply({ content: 'You need the Manage Server permission to post embeds.', flags: MessageFlags.Ephemeral });
        }
        const template = embedTemplates[interaction.options.getString('template', true)];
        if (!template) return interaction.reply({ content: 'I do not have that embed.', flags: MessageFlags.Ephemeral });

        const channel = interaction.options.getChannel('channel') ?? interaction.channel;
        const me = interaction.guild.members.me;
        const needed = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
        if (!channel.permissionsFor(me)?.has(needed)) {
            return interaction.reply({ content: `I can not post embeds in ${channel}. I need View Channel, Send Messages and Embed Links there.`, flags: MessageFlags.Ephemeral });
        }
        try {
            const message = await channel.send({ embeds: template.embeds });
            await interaction.reply({ content: `Posted **${template.label}** in ${channel}: ${message.url}`, flags: MessageFlags.Ephemeral });
        } catch (error) {
            logger.warn('postembed failed', { error: error.message });
            await interaction.reply({ content: 'I could not post that embed. Check my permissions in the channel and try again.', flags: MessageFlags.Ephemeral });
        }
    },
};
