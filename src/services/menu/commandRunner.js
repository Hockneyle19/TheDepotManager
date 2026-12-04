import { MessageFlags } from 'discord.js';
import { isBotOwner, isCommandCategoryEnabled, isMaintenanceMode, getBotMessage } from '../../config/bot.js';
import { getGuildConfig } from '../config/guildConfig.js';
import { isCommandEnabled } from '../commandAccessService.js';
import { enforceAbuseProtection, formatCooldownDuration } from '../../utils/abuseProtection.js';
import { enforceDefaultCommandPermissions, getCommandDefaultPermissions, memberMeetsCommandPermissions } from '../../utils/permissionGuard.js';
import { handleInteractionError } from '../../utils/errorHandler.js';
import { logCommandExecution } from '../depot/commandLogService.js';
import { logger } from '../../utils/logger.js';

/**
 * Runs an existing slash command from a button, select menu or modal.
 *
 * The menu never re-implements a command. It builds a stand-in for the slash command
 * interaction (same `options`, same reply methods) and calls the command's own
 * `execute`, after repeating the checks the slash command pipeline does.
 */

const accessKey = (name, group, sub) => [name, group, sub].filter(Boolean).join(' ');

/** Fake `interaction.options` for a command invoked without a slash command payload. */
export function buildOptions({ group = null, sub = null, values = {} } = {}) {
    const read = (name) => (values[name] === undefined ? null : values[name]);
    const entries = Object.entries(values)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([name, value]) => ({ name, value: value?.id ?? value }));
    return {
        data: entries,
        getSubcommandGroup: (required = true) => {
            if (!group && required) throw new TypeError('No subcommand group selected');
            return group;
        },
        getSubcommand: (required = true) => {
            if (!sub && required) throw new TypeError('No subcommand selected');
            return sub;
        },
        getString: read, getInteger: read, getNumber: read, getBoolean: read,
        getChannel: read, getRole: read, getAttachment: read, getMentionable: read,
        getUser: (name) => { const v = read(name); return v?.user ?? v; },
        getMember: (name) => { const v = read(name); return v?.user ? v : null; },
        get: (name) => { const v = read(name); return v == null ? null : { name, value: v?.id ?? v }; },
    };
}

/** Wraps `base` so a command sees a slash command interaction. Replies are ephemeral unless `isPublic`. */
export function createCommandInteraction(base, command, spec, isPublic = false) {
    const options = buildOptions(spec);
    const withFlags = (payload) => {
        if (isPublic || typeof payload === 'string') return typeof payload === 'string' ? { content: payload, flags: isPublic ? undefined : MessageFlags.Ephemeral } : payload;
        return { ...payload, flags: (payload?.flags ?? 0) | MessageFlags.Ephemeral };
    };
    const overrides = {
        options,
        commandName: command.data.name,
        isChatInputCommand: () => true,
        isButton: () => false,
        isModalSubmit: () => false,
        isStringSelectMenu: () => false,
        reply: (p) => base.reply(withFlags(p)),
        deferReply: (p = {}) => base.deferReply(isPublic ? p : { ...p, flags: (p?.flags ?? 0) | MessageFlags.Ephemeral }),
        followUp: (p) => base.followUp(withFlags(p)),
    };
    return new Proxy(base, {
        get(target, prop) {
            if (prop in overrides) return overrides[prop];
            const value = Reflect.get(target, prop, target);
            return typeof value === 'function' ? value.bind(target) : value;
        },
    });
}

/** Whether `member` may use the command (its default permissions, or the moderator role for moderation commands). */
export function memberCanUseCommand(client, member, commandName, guildConfig = null) {
    const command = client.commands.get(commandName);
    if (!command) return false;
    if (isBotOwner(member?.id ?? member?.user?.id)) return true;
    return memberMeetsCommandPermissions(member, getCommandDefaultPermissions(command.data), {
        guildConfig,
        commandCategory: command.category,
    });
}

async function deny(base, message) {
    const payload = { content: message, flags: MessageFlags.Ephemeral };
    if (base.deferred || base.replied) await base.followUp(payload).catch(() => {});
    else await base.reply(payload).catch(() => {});
    return false;
}

/**
 * @param {object} base   the button / modal / component interaction that triggered it
 * @param {object} spec   { command, group?, sub?, values?, public? }
 * @returns {Promise<boolean>} whether the command was started
 */
export async function runMenuCommand(base, client, spec) {
    const command = client.commands.get(spec.command);
    if (!command) return deny(base, 'That feature is not available right now.');

    const shim = createCommandInteraction(base, command, spec, spec.public === true);
    const key = accessKey(spec.command, spec.group, spec.sub);

    if (isMaintenanceMode() && !isBotOwner(base.user.id)) return deny(base, getBotMessage('maintenanceMode'));
    if (!isCommandCategoryEnabled(command.category)) return deny(base, getBotMessage('commandDisabled'));

    let guildConfig = null;
    if (base.guild) {
        guildConfig = await getGuildConfig(client, base.guild.id);
        if (!(await isCommandEnabled(client, base.guild.id, key, command.category))) {
            return deny(base, 'This command has been disabled for this server.');
        }
    }

    // Same permission rule as the slash command (it replies with its own error when denied).
    if (!(await enforceDefaultCommandPermissions(shim, command, { source: 'menu', guildConfig }))) {
        logCommandExecution(shim, 'blocked');
        return false;
    }

    const abuse = await enforceAbuseProtection(shim, command, spec.command);
    if (!abuse.allowed) {
        return deny(base, `This command is on cooldown. Please wait ${formatCooldownDuration(abuse.remainingMs)} before trying again.`);
    }

    const startedAt = Date.now();
    try {
        await command.execute(shim, guildConfig, client);
        logCommandExecution(shim, 'success', { startedAt });
    } catch (error) {
        logCommandExecution(shim, 'failed', { error, startedAt });
        logger.warn(`Menu command /${key} failed`, { error: error?.message });
        await handleInteractionError(shim, error, { type: 'command', commandName: spec.command, source: 'menu' });
    }
    return true;
}

