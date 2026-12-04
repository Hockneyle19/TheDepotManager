import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { listGuildTickets } from '../../utils/database/tickets.js';

/**
 * Small read-only actions the bot has no slash command for. Each handler returns
 * a reply payload (the engine sends it ephemerally unless the item is public).
 */

const COLOR = '#F5A623';
const box = (title, description, fields = []) => ({
    embeds: [new EmbedBuilder().setColor(COLOR).setTitle(title).setDescription(description).addFields(fields).setTimestamp()],
});
const ts = (date, style = 'F') => `<t:${Math.floor(date.getTime() / 1000)}:${style}>`;

const JOKES = [
    ['Why did the bus driver get promoted?', 'He always knew the route to success.'],
    ['What do you call a train carrying bubblegum?', 'A chew-chew train.'],
    ['Why was the depot manager so calm?', 'Everything was running on schedule. Mostly.'],
    ['Why don\'t buses ever win at hide and seek?', 'They\'re always seen on route.'],
    ['What is a bus driver\'s favourite kind of music?', 'Anything with a good transfer.'],
    ['Why did the tram refuse to gossip?', 'It kept to its own tracks.'],
    ['What did the late train say to the passenger?', '"Sorry, I\'m a bit delayed at the moment."'],
    ['How do you know a bus is nervous?', 'It starts shaking at every stop.'],
];

const EIGHT_BALL = [
    'It is certain.', 'Without a doubt.', 'Yes, definitely.', 'Most likely.', 'Signs point to yes.',
    'Reply hazy, ask again after the next bus.', 'Better not tell you now.', 'Cannot predict right now.',
    'Don\'t count on it.', 'My sources say no.', 'Very doubtful.', 'Outlook not so good.',
];

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const actions = {
    joke: async () => {
        const [setup, punch] = pick(JOKES);
        return box('Random Joke', `${setup}\n\n||${punch}||`);
    },

    eightball: async ({ values }) => box('8 Ball', `**${values.question}**\n\n${pick(EIGHT_BALL)}`),

    serverOverview: async ({ guild }) => {
        const owner = await guild.fetchOwner().catch(() => null);
        return box(guild.name, guild.description || 'Server overview', [
            { name: 'Owner', value: owner ? `${owner}` : 'Unknown', inline: true },
            { name: 'Members', value: String(guild.memberCount), inline: true },
            { name: 'Channels', value: String(guild.channels.cache.size), inline: true },
            { name: 'Roles', value: String(guild.roles.cache.size - 1), inline: true },
            { name: 'Boost level', value: `Level ${guild.premiumTier}`, inline: true },
            { name: 'Created', value: ts(guild.createdAt, 'D'), inline: true },
        ]);
    },

    memberCount: async ({ guild }) => {
        const full = await guild.fetch({ withCounts: true }).catch(() => guild);
        const bots = guild.members.cache.filter((m) => m.user.bot).size;
        return box('Member Count', `**${full.memberCount}** members in ${guild.name}.`,
            bots ? [{ name: 'Bots (cached)', value: String(bots), inline: true }] : []);
    },

    onlineMembers: async ({ guild }) => {
        const full = await guild.fetch({ withCounts: true }).catch(() => null);
        const online = full?.approximatePresenceCount;
        return box('Online Members', online == null
            ? 'Discord did not report an online count for this server.'
            : `**${online}** of **${full.approximateMemberCount ?? guild.memberCount}** members are online.`);
    },

    boosts: async ({ guild }) => box('Server Boosts', `**${guild.premiumSubscriptionCount ?? 0}** boosts.`, [
        { name: 'Level', value: `Level ${guild.premiumTier}`, inline: true },
    ]),

    roles: async ({ guild }) => {
        const roles = [...guild.roles.cache.values()].filter((r) => r.id !== guild.id).sort((a, b) => b.position - a.position);
        let text = '';
        let shown = 0;
        for (const role of roles) {
            const line = `${role} (${role.members.size})\n`;
            if (text.length + line.length > 3800) break;
            text += line;
            shown += 1;
        }
        if (shown < roles.length) text += `...and ${roles.length - shown} more.`;
        return box(`Server Roles (${roles.length})`, text || 'No roles.');
    },

    channels: async ({ guild }) => {
        const groups = new Map();
        for (const channel of [...guild.channels.cache.values()].sort((a, b) => a.rawPosition - b.rawPosition)) {
            if (channel.isThread?.()) continue;
            const key = channel.parent?.name ?? 'No category';
            if (channel.type === 4) { if (!groups.has(channel.name)) groups.set(channel.name, []); continue; }
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(`${channel}`);
        }
        let text = '';
        for (const [name, list] of groups) {
            const block = `**${name}**\n${list.join(' ') || '-'}\n\n`;
            if (text.length + block.length > 3800) { text += '...and more.'; break; }
            text += block;
        }
        return box('Channel List', text || 'No channels.');
    },

    createdAt: async ({ guild }) => box('Server Creation Date', `${guild.name} was created on ${ts(guild.createdAt, 'F')} (${ts(guild.createdAt, 'R')}).`),

    /** Staff see every open ticket; everyone else sees only their own. */
    openTickets: async ({ guild, member }) => {
        const staff = member.permissions.has(PermissionFlagsBits.ManageChannels) || guild.ownerId === member.id;
        const tickets = (await listGuildTickets(guild.id)).filter((t) => t.status === 'open' && (staff || t.userId === member.id));
        const lines = tickets.slice(0, 25).map((t) => {
            const parts = [`<#${t.id}>`, staff ? `<@${t.userId}>` : null, t.priority && t.priority !== 'none' ? `priority ${t.priority}` : null,
                t.claimedBy ? `claimed by <@${t.claimedBy}>` : 'unclaimed'].filter(Boolean);
            return parts.join(' - ');
        });
        const more = tickets.length > 25 ? `\n...and ${tickets.length - 25} more.` : '';
        return box(staff ? 'Open Tickets' : 'Your Open Tickets', lines.length ? lines.join('\n') + more : 'No open tickets.');
    },
};
