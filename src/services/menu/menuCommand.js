import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { getGuildConfig } from '../config/guildConfig.js';
import { canUseItem, renderMenu } from './menuEngine.js';
import { MAIN, getCategory } from './menuRegistry.js';

/**
 * Builds a slash command that opens one menu. Registered per server (guildScoped)
 * because the global command limit is already used up.
 */
export function createMenuCommand({ name, description, menu = MAIN }) {
    return {
        guildScoped: true,
        category: 'Core',
        data: new SlashCommandBuilder().setName(name).setDescription(description).setDMPermission(false),

        async execute(interaction, _config, client) {
            const category = getCategory(menu);
            const guildConfig = await getGuildConfig(client, interaction.guild.id).catch(() => null);
            const allowed = category.items.some((item) => canUseItem(client, interaction.member, guildConfig, item));
            if (!allowed) {
                return interaction.reply({
                    content: `🔒 Sorry, the ${category.title.toLowerCase()} desk is staff only. Try \`/menu\` for what you can use.`,
                    flags: MessageFlags.Ephemeral,
                });
            }
            await interaction.reply({ ...(await renderMenu(client, interaction, menu)), flags: MessageFlags.Ephemeral });
        },
    };
}
