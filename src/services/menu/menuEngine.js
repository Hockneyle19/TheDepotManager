import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags, ModalBuilder,
    StringSelectMenuBuilder, TextInputBuilder, TextInputStyle,
} from 'discord.js';
import { botConfig, isBotOwner } from '../../config/bot.js';
import { getGuildConfig } from '../config/guildConfig.js';
import { logger } from '../../utils/logger.js';
import { MAIN, getCategory, getItem } from './menuRegistry.js';
import { memberCanUseCommand, runMenuCommand } from './commandRunner.js';

const COLOR = '#F5A623';
const EPHEMERAL = MessageFlags.Ephemeral;
const GONE = new Set([10062, 10008, 40060, 50027]); // unknown / expired / already acknowledged interaction
const FORM_TIMEOUT_MS = 120_000;
const CONFIRM_TIMEOUT_MS = 60_000;
const STYLES = { Primary: ButtonStyle.Primary, Secondary: ButtonStyle.Secondary, Success: ButtonStyle.Success, Danger: ButtonStyle.Danger };

/** Error whose message is safe to show the user as-is. */
class UserError extends Error {}

// --------------------------------------------------------------------------- permissions

function isOwnerLike(member) {
    const owners = [process.env.DEPOT_OWNER_ID?.trim(), member.guild?.ownerId, ...(botConfig.owners || [])].filter(Boolean);
    return owners.includes(member.id) || isBotOwner(member.id);
}

/** Whether `member` may use an item. Checked again on every click. */
export function canUseItem(client, member, guildConfig, item, seen = new Set()) {
    if (item.ownerOnly && !isOwnerLike(member)) return false;
    if (item.perm && !isOwnerLike(member) && !member.permissions.has(item.perm)) return false;
    if (item.type === 'run' || item.type === 'form') return memberCanUseCommand(client, member, item.command, guildConfig);
    if (item.type === 'menu') {
        if (seen.has(item.target)) return false;
        seen.add(item.target);
        const target = getCategory(item.target);
        return !!target && target.items.some((child) => canUseItem(client, member, guildConfig, child, seen));
    }
    return true;
}

// --------------------------------------------------------------------------- rendering

const id = (...parts) => ['menu', ...parts].join(':');

export async function renderMenu(client, interaction, categoryId, ownerId = interaction.user.id) {
    const category = getCategory(categoryId) ?? getCategory(MAIN);
    const member = interaction.member;
    const guildConfig = interaction.guild ? await getGuildConfig(client, interaction.guild.id).catch(() => null) : null;
    const usable = (item) => canUseItem(client, member, guildConfig, item);

    const lines = category.items.map((item) => `${usable(item) ? item.emoji : '🔒'} **${item.label}**\n-# ${item.desc}`);
    const embed = new EmbedBuilder()
        .setColor(COLOR)
        .setTitle(`DepotManager | ${category.title}`)
        .setDescription(`${category.description}\n\n${lines.join('\n')}`.slice(0, 4000))
        .setFooter({ text: 'Only you can use this menu. 🔒 means you need more permissions.' });
    if (client.user) embed.setThumbnail(client.user.displayAvatarURL());

    const rows = [];
    if (category.layout === 'select') {
        const options = category.items.filter(usable).slice(0, 25).map((item) => ({
            label: item.label.slice(0, 100), description: item.desc.slice(0, 100), value: item.id, emoji: item.emoji,
        }));
        if (options.length) {
            rows.push(new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder().setCustomId(id('pick', category.id, ownerId)).setPlaceholder('Choose an option').addOptions(options),
            ));
        }
    } else {
        const buttons = category.items.slice(0, 20).map((item) => new ButtonBuilder()
            .setCustomId(id('do', `${category.id}.${item.id}`, ownerId))
            .setLabel(item.label.slice(0, 80))
            .setEmoji(item.emoji)
            .setStyle(STYLES[item.style] ?? (item.type === 'menu' ? ButtonStyle.Primary : ButtonStyle.Secondary))
            .setDisabled(!usable(item)));
        for (let i = 0; i < buttons.length; i += 5) rows.push(new ActionRowBuilder().addComponents(buttons.slice(i, i + 5)));
    }

    if (category.id !== MAIN) {
        const nav = [new ButtonBuilder().setCustomId(id('nav', category.parent ?? MAIN, ownerId)).setLabel('Back').setEmoji('⬅️').setStyle(ButtonStyle.Secondary)];
        if (category.parent && category.parent !== MAIN) {
            nav.push(new ButtonBuilder().setCustomId(id('nav', MAIN, ownerId)).setLabel('Back to Main Menu').setEmoji('🏠').setStyle(ButtonStyle.Secondary));
        }
        rows.push(new ActionRowBuilder().addComponents(nav));
    }
    return { embeds: [embed], components: rows };
}

// --------------------------------------------------------------------------- replies

async function say(interaction, payload) {
    const body = typeof payload === 'string' ? { content: payload } : payload;
    const withFlags = { ...body, flags: (body.flags ?? 0) | EPHEMERAL };
    try {
        if (interaction.deferred || interaction.replied) return await interaction.followUp(withFlags);
        return await interaction.reply(withFlags);
    } catch (error) {
        if (!GONE.has(error?.code)) throw error;
        return null;
    }
}

// --------------------------------------------------------------------------- form input

const mentionId = (text) => text.match(/\d{17,20}/)?.[0] ?? null;

async function parseField(client, guild, field, raw) {
    const text = (raw ?? '').trim();
    if (!text) {
        if (field.required === false) return undefined;
        throw new UserError(`${field.label} is required.`);
    }
    switch (field.kind) {
        case 'integer': {
            const n = Number(text);
            if (!Number.isInteger(n)) throw new UserError(`${field.label} must be a whole number.`);
            if (field.choices && !field.choices.includes(n)) throw new UserError(`${field.label} must be one of: ${field.choices.join(', ')}.`);
            if (field.min != null && n < field.min) throw new UserError(`${field.label} must be at least ${field.min}.`);
            if (field.max != null && n > field.max) throw new UserError(`${field.label} must be at most ${field.max}.`);
            return n;
        }
        case 'user': {
            const userId = mentionId(text);
            const user = userId ? await client.users.fetch(userId).catch(() => null) : null;
            if (!user) throw new UserError('I could not find that user. Paste their ID or @mention.');
            return (await guild.members.fetch(user.id).catch(() => null)) ?? user;
        }
        case 'channel': {
            const channelId = mentionId(text);
            const channel = channelId ? guild.channels.cache.get(channelId)
                : guild.channels.cache.find((c) => c.name === text.replace(/^#/, '').toLowerCase());
            if (!channel) throw new UserError('I could not find that channel. Paste its ID or #mention.');
            return channel;
        }
        case 'role': {
            const roleId = mentionId(text);
            const role = roleId ? guild.roles.cache.get(roleId)
                : guild.roles.cache.find((r) => r.name.toLowerCase() === text.replace(/^@/, '').toLowerCase());
            if (!role) throw new UserError('I could not find that role. Paste its ID, @mention or exact name.');
            return role;
        }
        default: {
            if (field.max && text.length > field.max) throw new UserError(`${field.label} is too long (max ${field.max}).`);
            if (field.choices) {
                const match = field.choices.find((c) => String(c).toLowerCase() === text.toLowerCase());
                if (!match) throw new UserError(`${field.label} must be one of: ${field.choices.join(', ')}.`);
                return match;
            }
            return text;
        }
    }
}

/** Opens the item's form and resolves with { submit, values }, or null when it times out or fails. */
async function collectForm(interaction, client, item) {
    const modalId = `menuform-${interaction.id}`;
    const modal = new ModalBuilder().setCustomId(modalId).setTitle(item.label.slice(0, 45));
    item.fields.forEach((field) => {
        const input = new TextInputBuilder()
            .setCustomId(field.id)
            .setLabel(field.label.slice(0, 45))
            .setStyle(field.long ? TextInputStyle.Paragraph : TextInputStyle.Short)
            .setRequired(field.required !== false);
        if (field.placeholder) input.setPlaceholder(field.placeholder.slice(0, 100));
        if (field.value) input.setValue(String(field.value));
        if (field.max) input.setMaxLength(field.max);
        modal.addComponents(new ActionRowBuilder().addComponents(input));
    });
    await interaction.showModal(modal);

    const submit = await interaction.awaitModalSubmit({
        time: FORM_TIMEOUT_MS,
        filter: (i) => i.customId === modalId && i.user.id === interaction.user.id,
    }).catch(() => null);
    if (!submit) return null; // closed or timed out: nothing to clean up

    try {
        const values = {};
        for (const field of item.fields) {
            const parsed = await parseField(client, interaction.guild, field, submit.fields.getTextInputValue(field.id));
            if (parsed !== undefined) values[field.id] = parsed;
        }
        return { submit, values: item.build ? item.build(values) : values };
    } catch (error) {
        if (!(error instanceof UserError) && !error?.message) throw error;
        await say(submit, `❌ ${error.message}`);
        return null;
    }
}

// --------------------------------------------------------------------------- confirmation

/** Asks for confirmation. Resolves with the Confirm click (use it as the interaction to run with), or null. */
async function confirmAction(base, text) {
    const key = `menuconfirm-${base.id}`;
    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`${key}-yes`).setLabel('Confirm').setEmoji('✅').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId(`${key}-no`).setLabel('Cancel').setStyle(ButtonStyle.Secondary),
    );
    const embed = new EmbedBuilder().setColor('#E74C3C').setTitle('Are you sure?').setDescription(text);
    const sent = await say(base, { embeds: [embed], components: [row] });
    const message = sent ?? await base.fetchReply().catch(() => null);
    if (!message) return null;

    const click = await message.awaitMessageComponent({
        time: CONFIRM_TIMEOUT_MS,
        filter: (i) => i.customId.startsWith(key) && i.user.id === base.user.id,
    }).catch(() => null);

    if (!click) {
        await base.editReply({ content: 'That took too long, so I cancelled it. Nothing was done.', embeds: [], components: [] }).catch(() => {});
        return null;
    }
    if (click.customId.endsWith('-no')) {
        await click.update({ content: 'Cancelled. Nothing was done.', embeds: [], components: [] }).catch(() => {});
        return null;
    }
    await click.update({ content: 'On it...', embeds: [], components: [] }).catch(() => {});
    return click;
}

// --------------------------------------------------------------------------- dispatch

async function runItem(interaction, client, item) {
    let base = interaction;
    let values = {};

    if (item.type === 'form' || item.fields?.length) {
        const form = await collectForm(interaction, client, item);
        if (!form) return;
        base = form.submit;
        values = form.values;
    }

    if (item.confirm) {
        base = await confirmAction(base, item.confirm(values));
        if (!base) return;
        // Permissions may have changed while the confirmation was open.
        const guildConfig = await getGuildConfig(client, interaction.guild.id).catch(() => null);
        const member = (await interaction.guild.members.fetch(interaction.user.id).catch(() => null)) ?? interaction.member;
        if (!canUseItem(client, member, guildConfig, item)) return void await say(base, '❌ You no longer have permission to do that.');
    }

    if (item.type === 'inline') {
        const payload = await item.handler({ interaction: base, client, guild: interaction.guild, member: interaction.member, values });
        const body = { ...payload, flags: item.public ? undefined : EPHEMERAL };
        if (base.deferred || base.replied) await base.followUp(body);
        else await base.reply(body);
        return;
    }

    await runMenuCommand(base, client, {
        command: item.command, group: item.group, sub: item.sub, values: { ...item.values, ...values }, public: item.public,
    });
}

/** Handles a click on a menu button or a pick from a menu select. */
export async function handleMenuInteraction(interaction, client, args) {
    const [action, ref, ownerId] = args;
    try {
        if (!interaction.guild || !interaction.member) {
            return void await say(interaction, 'The menu only works inside a server.');
        }
        if (ownerId && ownerId !== 'any' && ownerId !== interaction.user.id) {
            return void await say(interaction, 'That menu belongs to someone else. Type `/menu` to open your own.');
        }
        const owner = interaction.user.id;

        if (action === 'open') return void await interaction.reply({ ...(await renderMenu(client, interaction, ref, owner)), flags: EPHEMERAL });
        if (action === 'nav') return void await interaction.update(await renderMenu(client, interaction, ref, owner));

        let categoryId = ref;
        let itemId = interaction.isStringSelectMenu?.() ? interaction.values?.[0] : null;
        if (action === 'do') [categoryId, itemId] = ref.split('.');
        const item = getItem(categoryId, itemId);
        if (!item) {
            return void await say(interaction, 'That option is out of date. Type `/menu` to open a fresh menu.');
        }

        // Authorisation is re-checked here, not trusted from when the menu was drawn.
        const guildConfig = await getGuildConfig(client, interaction.guild.id).catch(() => null);
        if (!canUseItem(client, interaction.member, guildConfig, item)) {
            return void await say(interaction, '🔒 You do not have permission to use that.');
        }

        if (item.type === 'menu') return void await interaction.update(await renderMenu(client, interaction, item.target, owner));
        if (item.type === 'delegate') {
            const handler = client.buttons.get(item.buttonId);
            if (!handler) return void await say(interaction, 'That feature is not available right now.');
            return void await handler.execute(interaction, client, []);
        }
        await runItem(interaction, client, item);
    } catch (error) {
        if (GONE.has(error?.code)) return;
        logger.error('Menu interaction failed', { customId: interaction.customId, error: error?.message });
        await say(interaction, 'Something went wrong with that option. Please try again, or use the slash command.').catch(() => {});
    }
}
