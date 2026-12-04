import { ChannelType, PermissionFlagsBits as P, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle,
    StringSelectMenuBuilder } from 'discord.js';
import { logger } from '../../utils/logger.js';
import {
    ROLE_DEFINITIONS, BY_KEY, INTEREST_KEYS, SPECIAL_KEYS, SUBSCRIBER_KEYS, REVIEWER_KEYS, SELF_ASSIGNABLE_KEYS,
} from './roleDefinitions.js';
import { CHANNEL_LAYOUT } from './channelLayout.js';

const cfgKey = (guildId) => `depot:${guildId}:config`;
const REASON = 'The Depot Manager /introducteachchannel';
const MANAGEMENT_ASSIGN_KEYS = ['owner', 'deputy', 'supervisor', 'assistant', 'operations', 'community'];
const STAFF_KEYS = ['owner', 'deputy', 'supervisor', 'assistant', 'operations', 'community',
    'senior_conductor', 'conductor', 'trainee', 'head_broadcasting'];
const CONTENT_KEYS = ROLE_DEFINITIONS.filter(d => d.category === 'content').map(d => d.key);
const SPECIAL = ROLE_DEFINITIONS.filter(d => d.category === 'special').map(d => d.key);
const VERIFIED_KEYS = [...STAFF_KEYS, ...CONTENT_KEYS, ...SPECIAL, ...SUBSCRIBER_KEYS,
    'frequent', 'regular', 'passenger', 'bot'];
const SUBSCRIBER_ACCESS_KEYS = [...STAFF_KEYS, 'channel_sub', 'loyal_sub', 'bot'];
const POSTER_KEYS = ['owner', 'deputy', 'supervisor', 'assistant', 'operations', 'community',
    'head_broadcasting', 'content_manager', 'social_media', 'announcer', 'bot'];
const STAFF_CHANNEL_KEYS = [...STAFF_KEYS, 'bot'];
const SEND_PERMS = [P.SendMessages, P.SendMessagesInThreads, P.CreatePublicThreads, P.CreatePrivateThreads, P.AddReactions];

export async function getDepotConfig(client, guildId) {
    return (await client.db.get(cfgKey(guildId))) || { roles: {}, channels: {}, categories: {}, panels: {} };
}
const saveConfig = (client, guildId, cfg) => client.db.set(cfgKey(guildId), cfg);

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function roleFor(guild, cfg, key) {
    const id = cfg.roles?.[key]?.id;
    return id ? guild.roles.cache.get(id) || null : null;
}

// ---------------------------------------------------------------- setup

export async function runSetup(guild, client, { ownerUserId, progress = async () => {} }) {
    const stats = { rolesCreated: 0, rolesExisting: 0, categoriesCreated: 0, categoriesExisting: 0,
        channelsCreated: 0, channelsExisting: 0, assigned: [], warnings: [], panels: 0 };
    const me = guild.members.me || await guild.members.fetchMe();
    for (const perm of [P.ManageRoles, P.ManageChannels]) {
        if (!me.permissions.has(perm)) {
            throw new Error('I need the **Manage Roles** and **Manage Channels** permissions. Re-invite or edit my role, then run `/introducteachchannel` again.');
        }
    }
    const cfg = await getDepotConfig(client, guild.id);
    cfg.roles ||= {}; cfg.channels ||= {}; cfg.categories ||= {}; cfg.panels ||= {};
    await guild.roles.fetch();
    await guild.channels.fetch();

    // 1. roles
    await progress('Creating roles (1/5)...');
    for (const def of ROLE_DEFINITIONS) {
        try {
            const tracked = cfg.roles[def.key]?.id && guild.roles.cache.get(cfg.roles[def.key].id);
            if (tracked) { stats.rolesExisting++; continue; }
            const existing = guild.roles.cache.find(r => r.name.toLowerCase() === def.name.toLowerCase() && !r.managed);
            if (existing) {
                cfg.roles[def.key] = { id: existing.id, created: false };
                stats.rolesExisting++;
                continue;
            }
            const role = await guild.roles.create({
                name: def.name, color: def.color, hoist: def.hoist, mentionable: false,
                permissions: def.perms, reason: REASON,
            });
            cfg.roles[def.key] = { id: role.id, created: true, positioned: false };
            stats.rolesCreated++;
        } catch (err) {
            logger.error(`Depot setup: role ${def.name} failed`, { error: err.message });
            stats.warnings.push(`Could not create **${def.name}**: ${err.message}`);
        }
    }
    await saveConfig(client, guild.id, cfg);

    // 2. hierarchy
    await progress('Ordering the role hierarchy (2/5)...');
    try {
        const botTop = me.roles.highest.position;
        let pos = botTop - 1;
        const entries = [];
        let skipped = 0;
        for (const def of ROLE_DEFINITIONS) {
            const entry = cfg.roles[def.key];
            const role = roleFor(guild, cfg, def.key);
            if (role && entry?.created && !entry.positioned) {
                if (pos >= 1 && role.position < botTop) entries.push({ role, position: pos, key: def.key });
                else skipped++;
            }
            pos--;
        }
        if (entries.length) {
            await guild.roles.setPositions(entries.map(({ role, position }) => ({ role, position })));
            for (const e of entries) cfg.roles[e.key].positioned = true;
        }
        if (skipped) stats.warnings.push(`${skipped} role(s) could not be placed because my role is too low. Drag my role to the top of the role list, then run \`/introducteachchannel\` again.`);
    } catch (err) {
        logger.error('Depot setup: positioning failed', { error: err.message });
        stats.warnings.push(`Could not order roles: ${err.message}`);
    }

    // bot role + owner roles
    try {
        const botRole = roleFor(guild, cfg, 'bot');
        if (botRole && !me.roles.cache.has(botRole.id) && botRole.position < me.roles.highest.position) {
            await me.roles.add(botRole, REASON);
        }
    } catch (err) { stats.warnings.push(`Could not give myself the bot role: ${err.message}`); }

    await progress('Assigning management roles (3/5)...');
    if (ownerUserId) {
        try {
            const owner = await guild.members.fetch(ownerUserId);
            for (const key of MANAGEMENT_ASSIGN_KEYS) {
                const role = roleFor(guild, cfg, key);
                if (!role) continue;
                if (owner.roles.cache.has(role.id)) { stats.assigned.push(role.name); continue; }
                if (role.position >= me.roles.highest.position) {
                    stats.warnings.push(`Could not give you **${role.name}**: it is above my role. Move my role higher and run \`/introducteachchannel\` again.`);
                    continue;
                }
                await owner.roles.add(role, REASON);
                stats.assigned.push(role.name);
            }
        } catch (err) { stats.warnings.push(`Could not assign management roles: ${err.message}`); }
    } else {
        stats.warnings.push('`DEPOT_OWNER_ID` is not set, so no management roles were assigned.');
    }

    // 3. categories and channels
    await progress('Building categories and channels (4/5)...');
    const overwritesFor = buildOverwriteFactory(guild, cfg, me);
    for (const group of CHANNEL_LAYOUT) {
        let category;
        try {
            const tracked = cfg.categories[group.category]?.id && guild.channels.cache.get(cfg.categories[group.category].id);
            category = tracked || guild.channels.cache.find(c => c.type === ChannelType.GuildCategory && norm(c.name) === norm(group.category));
            if (category) {
                stats.categoriesExisting++;
                cfg.categories[group.category] ||= { id: category.id, created: false };
            } else {
                category = await guild.channels.create({ name: group.category, type: ChannelType.GuildCategory, reason: REASON });
                cfg.categories[group.category] = { id: category.id, created: true };
                stats.categoriesCreated++;
            }
        } catch (err) {
            stats.warnings.push(`Could not create category **${group.category}**: ${err.message}`);
            continue;
        }
        for (const def of group.channels) {
            try {
                const entry = cfg.channels[def.name];
                let channel = entry?.id && guild.channels.cache.get(entry.id);
                if (!channel) {
                    channel = guild.channels.cache.find(c => c.type === ChannelType.GuildText && c.name === def.name);
                    if (channel) {
                        cfg.channels[def.name] = { id: channel.id, created: false, permsApplied: true };
                        stats.channelsExisting++;
                    } else {
                        channel = await guild.channels.create({
                            name: def.name, type: ChannelType.GuildText, parent: category.id, topic: def.topic,
                            permissionOverwrites: overwritesFor(def), reason: REASON,
                        });
                        cfg.channels[def.name] = { id: channel.id, created: true, permsApplied: true };
                        stats.channelsCreated++;
                    }
                } else {
                    stats.channelsExisting++;
                    if (entry.created && !entry.permsApplied) {
                        await channel.permissionOverwrites.set(overwritesFor(def), REASON);
                        entry.permsApplied = true;
                    }
                }
            } catch (err) {
                logger.error(`Depot setup: channel ${def.name} failed`, { error: err.message });
                stats.warnings.push(`Could not set up **#${def.name}**: ${err.message}`);
            }
        }
    }
    await saveConfig(client, guild.id, cfg);

    // 4. panels
    await progress('Posting the verification and role panels (5/5)...');
    stats.panels = await postPanels(guild, client, cfg, stats);
    await saveConfig(client, guild.id, cfg);
    return stats;
}

function buildOverwriteFactory(guild, cfg, me) {
    const id = (key) => cfg.roles[key]?.id && guild.roles.cache.has(cfg.roles[key].id) ? cfg.roles[key].id : null;
    return (def) => {
        const out = [];
        const add = (target, allow = [], deny = []) => { if (target) out.push({ id: target, allow, deny }); };
        const readonly = def.mode === 'readonly' || def.mode === 'log';
        const view = [P.ViewChannel, P.ReadMessageHistory];

        if (def.access === 'public') add(guild.roles.everyone.id, view, SEND_PERMS);
        else add(guild.roles.everyone.id, [], [P.ViewChannel]);

        let viewers = [];
        if (def.access === 'verified') viewers = VERIFIED_KEYS;
        else if (def.access === 'subscriber') viewers = SUBSCRIBER_ACCESS_KEYS;
        else if (def.access === 'staff') viewers = STAFF_CHANNEL_KEYS;

        const posters = def.mode === 'log' ? ['bot'] : readonly ? POSTER_KEYS : null;
        for (const key of viewers) {
            const rid = id(key);
            if (!rid) continue;
            const canPost = posters ? posters.includes(key) : true;
            add(rid, canPost ? [...view, P.SendMessages, P.SendMessagesInThreads] : view, canPost ? [] : SEND_PERMS);
        }
        if (def.access === 'public') {
            for (const key of POSTER_KEYS) { const rid = id(key); if (rid) add(rid, [...view, P.SendMessages], []); }
        }
        // Restricted Passenger can read info/appeal areas but never send, react or speak.
        add(id('restricted'), [], [...SEND_PERMS, P.Speak]);
        // The bot's own account must always be able to post.
        add(me.id, [P.ViewChannel, P.SendMessages, P.EmbedLinks, P.ReadMessageHistory], []);
        return out;
    };
}

// ---------------------------------------------------------------- panels

const verifyRow = () => new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('depot_verify').setLabel('Verify - Board the Network').setEmoji('🚉').setStyle(ButtonStyle.Success),
);

function infoComponents(guild, cfg) {
    const interests = new StringSelectMenuBuilder().setCustomId('depot_interests')
        .setPlaceholder('Choose your transport interests').setMinValues(0).setMaxValues(INTEREST_KEYS.length)
        .addOptions(INTEREST_KEYS.map(k => ({ label: BY_KEY[k].name.replace(/^The /, ''), value: k,
            description: BY_KEY[k].description, emoji: BY_KEY[k].emoji })));
    const request = new StringSelectMenuBuilder().setCustomId('depot_request')
        .setPlaceholder('Request a subscriber or special role (staff review)')
        .addOptions([
            { label: 'Channel Subscriber', value: 'channel_sub', description: 'I subscribe to the YouTube channel', emoji: '📺' },
            { label: 'Loyal Subscriber', value: 'loyal_sub', description: 'Long-time subscriber', emoji: '💚' },
            ...SPECIAL_KEYS.map(k => ({ label: BY_KEY[k].name.replace(/^The /, ''), value: k, description: 'Special role, staff approval needed', emoji: '⭐' })),
        ]);
    return [
        new ActionRowBuilder().addComponents(interests),
        new ActionRowBuilder().addComponents(request),
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('depot_roles').setLabel('View my roles').setEmoji('🎫').setStyle(ButtonStyle.Secondary)),
    ];
}

async function postPanels(guild, client, cfg, stats) {
    let posted = 0;
    const post = async (panelKey, channelName, payload) => {
        const entry = cfg.channels[channelName];
        const channel = entry && guild.channels.cache.get(entry.id);
        if (!channel) return;
        try {
            if (cfg.panels[panelKey]) {
                const msg = await channel.messages.fetch(cfg.panels[panelKey]).catch(() => null);
                if (msg) return;
            }
            const msg = await channel.send(payload);
            cfg.panels[panelKey] = msg.id;
            posted++;
        } catch (err) {
            stats.warnings.push(`Could not post the ${panelKey} panel in **#${channelName}**: ${err.message}`);
        }
    };
    await post('verify', 'welcome', {
        embeds: [new EmbedBuilder().setColor('#F1C40F').setTitle('🚉 Welcome to the Depot')
            .setDescription('Please read the rules, then press the button below to complete your passenger verification and board the network.')],
        components: [verifyRow()],
    });
    await post('roles', 'server-information', {
        embeds: [new EmbedBuilder().setColor('#2874A6').setTitle('🎫 Choose Your Roles')
            .setDescription([
                '**Interests:** pick the roles that suit you. Your selection replaces your current interest roles.',
                '**YouTube subscribers:** requests are checked by staff. Nobody is marked as a subscriber automatically, and we never ask for passwords.',
                '**Special roles:** request one and staff will review it.',
            ].join('\n\n'))],
        components: infoComponents(guild, cfg),
    });
    return posted;
}

// ---------------------------------------------------------------- member flow

export async function handleJoin(member) {
    const cfg = await getDepotConfig(member.client, member.guild.id);
    if (!cfg.roles?.new_arrival) return;
    const role = roleFor(member.guild, cfg, 'new_arrival');
    if (role) await member.roles.add(role, 'Depot: new arrival').catch(err => logger.warn('Depot: could not add New Arrival', { error: err.message }));
    const entry = cfg.channels?.welcome;
    const channel = entry && member.guild.channels.cache.get(entry.id);
    if (!channel) return;
    const embed = new EmbedBuilder().setColor('#F1C40F').setTitle('🚉 Welcome aboard!')
        .setDescription(`${member}, you've arrived at the depot. The Depot Manager has registered your arrival.\n\nPlease complete your passenger verification before exploring the network.`)
        .setThumbnail(member.user.displayAvatarURL()).setTimestamp();
    await channel.send({ content: `${member}`, embeds: [embed] }).catch(err => logger.warn('Depot: welcome message failed', { error: err.message }));
}

async function selfAdd(member, cfg, key, reason) {
    if (!SELF_ASSIGNABLE_KEYS.includes(key)) throw new Error('Role is not self-assignable');
    const role = roleFor(member.guild, cfg, key);
    if (role) await member.roles.add(role, reason);
}

export async function verifyMember(member) {
    const cfg = await getDepotConfig(member.client, member.guild.id);
    const passenger = roleFor(member.guild, cfg, 'passenger');
    if (!passenger) return { ok: false, message: 'The depot has not been set up yet. Ask staff to run `/introducteachchannel`.' };
    if (member.roles.cache.has(passenger.id)) return { ok: false, message: 'You are already verified.' };
    await selfAdd(member, cfg, 'passenger', 'Depot: verified');
    const hasSub = SUBSCRIBER_KEYS.some(k => { const r = roleFor(member.guild, cfg, k); return r && member.roles.cache.has(r.id); });
    if (!hasSub) await selfAdd(member, cfg, 'non_sub', 'Depot: default subscriber status');
    const arrival = roleFor(member.guild, cfg, 'new_arrival');
    if (arrival && member.roles.cache.has(arrival.id)) await member.roles.remove(arrival, 'Depot: verified');
    return { ok: true, message: '✅ Verified. You are now **The Passenger**. Pick your interests in #server-information.' };
}

export async function setInterests(member, selected) {
    const cfg = await getDepotConfig(member.client, member.guild.id);
    const wanted = new Set(selected.filter(k => INTEREST_KEYS.includes(k)));
    const passenger = roleFor(member.guild, cfg, 'passenger');
    for (const key of INTEREST_KEYS) {
        const role = roleFor(member.guild, cfg, key);
        if (!role) continue;
        const has = member.roles.cache.has(role.id);
        if (wanted.has(key) && !has) await selfAdd(member, cfg, key, 'Depot: interest selected');
        else if (!wanted.has(key) && has) await member.roles.remove(role, 'Depot: interest removed');
    }
    return { verified: passenger ? member.roles.cache.has(passenger.id) : true, count: wanted.size };
}

export async function requestRole(member, key) {
    if (!['channel_sub', 'loyal_sub', ...SPECIAL_KEYS].includes(key)) return { ok: false, message: 'That role cannot be requested.' };
    const cfg = await getDepotConfig(member.client, member.guild.id);
    const role = roleFor(member.guild, cfg, key);
    if (!role) return { ok: false, message: 'The depot has not been set up yet.' };
    if (member.roles.cache.has(role.id)) return { ok: false, message: 'You already have that role.' };
    const pendingKey = `depot:${member.guild.id}:pending:${member.id}:${key}`;
    const prev = await member.client.db.get(pendingKey);
    if (prev && Date.now() - prev < 24 * 3600 * 1000) return { ok: false, message: 'You already have a pending request for that role.' };
    const entry = cfg.channels?.['staff-chat'];
    const channel = entry && member.guild.channels.cache.get(entry.id);
    if (!channel) return { ok: false, message: 'Staff review channel is missing. Ask staff to run `/introducteachchannel`.' };
    const isSub = key.endsWith('_sub');
    const embed = new EmbedBuilder().setColor('#E67E22').setTitle(isSub ? '📺 Subscriber verification request' : '⭐ Special role request')
        .setDescription(`${member} requested **${BY_KEY[key].name}**.`)
        .addFields({ name: 'Staff check', value: isSub
            ? 'Confirm the subscription yourself before approving (for example, ask for a screenshot of the Subscribed button on the channel). Never ask for passwords.'
            : 'Approve only if the member has earned this role.' })
        .setTimestamp();
    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`depot_review:approve:${member.id}:${key}`).setLabel('Approve').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`depot_review:deny:${member.id}:${key}`).setLabel('Deny').setStyle(ButtonStyle.Danger),
    );
    await channel.send({ embeds: [embed], components: [row] });
    await member.client.db.set(pendingKey, Date.now());
    return { ok: true, message: 'Request sent to staff. You will get the role once it is approved.' };
}

export async function reviewRequest(interaction, action, userId, key) {
    const { guild, member: reviewer, client } = interaction;
    const cfg = await getDepotConfig(client, guild.id);
    const isOwner = guild.ownerId === reviewer.id;
    const isReviewer = isOwner || REVIEWER_KEYS.some(k => { const r = roleFor(guild, cfg, k); return r && reviewer.roles.cache.has(r.id); });
    if (!isReviewer) return { ok: false, message: 'Only senior staff can review requests.' };
    const role = roleFor(guild, cfg, key);
    if (!role || !['channel_sub', 'loyal_sub', ...SPECIAL_KEYS].includes(key)) return { ok: false, message: 'That role is not available.' };
    if (!isOwner && role.position >= reviewer.roles.highest.position) return { ok: false, message: 'You cannot grant a role at or above your own.' };
    await client.db.delete(`depot:${guild.id}:pending:${userId}:${key}`);
    if (action === 'deny') return { ok: true, message: `Denied ${BY_KEY[key].name}.`, denied: true };
    const target = await guild.members.fetch(userId).catch(() => null);
    if (!target) return { ok: false, message: 'That member has left the server.' };
    if (key.endsWith('_sub')) {
        for (const k of SUBSCRIBER_KEYS) {
            const r = roleFor(guild, cfg, k);
            if (r && k !== key && target.roles.cache.has(r.id)) await target.roles.remove(r, `Depot: subscriber level set by ${reviewer.user.tag}`);
        }
    }
    await target.roles.add(role, `Depot: approved by ${reviewer.user.tag}`);
    return { ok: true, message: `Approved ${BY_KEY[key].name} for <@${userId}>.` };
}

export async function describeRoles(member) {
    const roles = member.roles.cache.filter(r => r.id !== member.guild.id).sort((a, b) => b.position - a.position);
    return roles.size ? roles.map(r => `<@&${r.id}>`).join(' ') : 'You have no roles yet.';
}
