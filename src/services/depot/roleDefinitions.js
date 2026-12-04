import { PermissionFlagsBits as P } from 'discord.js';

// Baseline "standard member" permissions given to every non-system role.
const BASE = [
    P.ViewChannel, P.SendMessages, P.SendMessagesInThreads, P.ReadMessageHistory,
    P.AddReactions, P.EmbedLinks, P.AttachFiles, P.UseExternalEmojis,
    P.Connect, P.Speak, P.UseVAD, P.CreatePublicThreads, P.ChangeNickname,
];

export const CATEGORIES = {
    management: 'DEPOT MANAGEMENT',
    content: 'YOUTUBE & CONTENT TEAM',
    special: 'SPECIAL COMMUNITY MEMBERS',
    subscriber: 'YOUTUBE SUBSCRIPTION ROLES',
    general: 'GENERAL MEMBERS',
    interest: 'INTEREST ROLES',
    system: 'BOT & SYSTEM ROLES',
};

const r = (key, name, category, color, perms = [], extra = {}) => ({
    key, name, category, color, perms: [...new Set(perms)], hoist: false, ...extra,
});

// Ordered highest -> lowest. Index = hierarchy rank.
export const ROLE_DEFINITIONS = [
    // Management: gold / dark red, then dark purple, then moderator blues
    r('owner', 'The Depot Owner', 'management', '#F1C40F', [P.Administrator], { hoist: true, staff: true }),
    r('deputy', 'The Deputy Depot Manager', 'management', '#992D22', [...BASE,
        P.ManageChannels, P.ManageMessages, P.ManageNicknames, P.KickMembers, P.BanMembers,
        P.ModerateMembers, P.ManageRoles, P.ViewAuditLog, P.ManageThreads, P.ManageEvents,
        P.MentionEveryone, P.ManageGuildExpressions, P.MuteMembers, P.DeafenMembers, P.MoveMembers,
    ], { hoist: true, staff: true }),
    r('supervisor', 'The Depot Supervisor', 'management', '#71368A', [...BASE,
        P.ManageChannels, P.ManageMessages, P.ManageNicknames, P.KickMembers, P.ModerateMembers,
        P.ViewAuditLog, P.ManageThreads, P.ManageEvents, P.MuteMembers, P.MoveMembers,
    ], { hoist: true, staff: true }),
    r('assistant', 'The Assistant Depot Supervisor', 'management', '#8E44AD', [...BASE,
        P.ManageMessages, P.ManageNicknames, P.ModerateMembers, P.ManageThreads, P.ViewAuditLog, P.MuteMembers,
    ], { hoist: true, staff: true }),
    r('operations', 'The Operations Manager', 'management', '#9B59B6', [...BASE,
        P.ManageEvents, P.ManageMessages, P.ManageThreads, P.MentionEveryone,
    ], { hoist: true, staff: true }),
    r('community', 'The Community Manager', 'management', '#A569BD', [...BASE,
        P.ManageThreads, P.ManageEvents, P.ManageMessages, P.ManageNicknames,
    ], { hoist: true, staff: true }),
    r('senior_conductor', 'The Senior Conductor', 'management', '#1F5FBF', [...BASE,
        P.ModerateMembers, P.ManageMessages, P.ManageThreads, P.ManageNicknames,
    ], { hoist: true, mod: true }),
    r('conductor', 'The Conductor', 'management', '#3498DB', [...BASE,
        P.ModerateMembers, P.ManageMessages,
    ], { hoist: true, mod: true }),
    r('trainee', 'The Trainee Conductor', 'management', '#85C1E9', [...BASE,
        P.ManageMessages,
    ], { hoist: true, mod: true }),

    // Content team (teal)
    r('head_broadcasting', 'The Head of Broadcasting', 'content', '#0E6655', [...BASE, P.ManageThreads, P.ManageEvents], { hoist: true, staff: true }),
    r('content_manager', 'The Content Manager', 'content', '#117A65', [...BASE, P.ManageThreads], { hoist: true }),
    r('video_producer', 'The Video Producer', 'content', '#138D75', BASE, { hoist: true }),
    r('videographer', 'The Videographer', 'content', '#16A085', BASE, { hoist: true }),
    r('video_editor', 'The Video Editor', 'content', '#1ABC9C', BASE, { hoist: true }),
    r('photographer', 'The Photographer', 'content', '#48C9B0', BASE, { hoist: true }),
    r('social_media', 'The Social Media Officer', 'content', '#76D7C4', BASE, { hoist: true }),

    // Special members (gold)
    r('vip', 'The VIP Passenger', 'special', '#FFD700', BASE, { hoist: true, requestable: true }),
    r('founding', 'The Founding Member', 'special', '#F4C430', BASE, { hoist: true, requestable: true }),
    r('legend', 'The Depot Legend', 'special', '#E6B800', BASE, { hoist: true, requestable: true }),
    r('golden_ticket', 'The Golden Ticket Holder', 'special', '#DAA520', BASE, { hoist: true, requestable: true }),
    r('veteran', 'The Railway Veteran', 'special', '#B8860B', BASE, { hoist: true, requestable: true }),

    // YouTube subscription roles (green)
    r('loyal_sub', 'The Loyal Subscriber', 'subscriber', '#1E8449', BASE, { subscriber: 2 }),
    r('channel_sub', 'The Channel Subscriber', 'subscriber', '#2ECC71', BASE, { subscriber: 1 }),
    r('non_sub', 'The Non-Subscriber', 'subscriber', '#82E0AA', BASE, { subscriber: 0 }),

    // General members (grey)
    r('frequent', 'The Frequent Traveller', 'general', '#7F8C8D', BASE),
    r('regular', 'The Regular Passenger', 'general', '#95A5A6', BASE),
    r('passenger', 'The Passenger', 'general', '#AAB7B8', BASE),
    r('new_arrival', 'The New Arrival', 'general', '#BDC3C7', [P.ViewChannel, P.ReadMessageHistory]),

    // Interests (blue/green shades)
    r('train', 'The Train Enthusiast', 'interest', '#2874A6', [], { interest: true, emoji: '🚆', description: 'UK trains and railways' }),
    r('bus', 'The Bus Enthusiast', 'interest', '#3498DB', [], { interest: true, emoji: '🚌', description: 'UK buses and coaches' }),
    r('transport', 'The Transport Enthusiast', 'interest', '#1ABC9C', [], { interest: true, emoji: '🚏', description: 'All things transport' }),
    r('sim', 'The Simulator Driver', 'interest', '#27AE60', [], { interest: true, emoji: '🎮', description: 'Transport simulation games' }),
    r('creator', 'The Content Creator', 'interest', '#52BE80', [], { interest: true, emoji: '🎬', description: 'Making your own content' }),

    // Bot and system (orange)
    r('bot', 'The Depot Manager (Bot)', 'system', '#E67E22', [
        P.ViewChannel, P.SendMessages, P.EmbedLinks, P.ReadMessageHistory, P.ManageRoles, P.ModerateMembers, P.ManageChannels,
    ], { system: true }),
    r('announcer', 'The Automated Announcer', 'system', '#F39C12', [P.ViewChannel, P.SendMessages, P.EmbedLinks], { system: true }),
    r('ticketing', 'The Ticketing System', 'system', '#D35400', [P.ViewChannel, P.SendMessages, P.EmbedLinks, P.ManageChannels, P.ManageThreads], { system: true }),
    r('restricted', 'The Restricted Passenger', 'system', '#E59866', [], { system: true }),
];

export const BY_KEY = Object.fromEntries(ROLE_DEFINITIONS.map(d => [d.key, d]));
export const INTEREST_KEYS = ROLE_DEFINITIONS.filter(d => d.interest).map(d => d.key);
export const SPECIAL_KEYS = ROLE_DEFINITIONS.filter(d => d.requestable).map(d => d.key);
export const SUBSCRIBER_KEYS = ['non_sub', 'channel_sub', 'loyal_sub'];
// Staff roles whose holders may review subscriber / special-role requests.
export const REVIEWER_KEYS = ['owner', 'deputy', 'supervisor', 'assistant', 'operations', 'community', 'head_broadcasting'];
// The ONLY roles the bot will ever grant on behalf of a member's own click.
export const SELF_ASSIGNABLE_KEYS = ['new_arrival', 'passenger', 'non_sub', ...INTEREST_KEYS];
