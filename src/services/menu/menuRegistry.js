import { PermissionFlagsBits as P } from 'discord.js';
import { actions } from './menuActions.js';

/**
 * Menu definitions. To add a menu or an option, add data here; the engine does the rest.
 *
 * Category: { id, title, emoji, description, parent, layout: 'buttons' | 'select', items: [] }
 *
 * Item types:
 *   menu      open another category                       { target }
 *   run       run an existing slash command right away    { command, group?, sub?, values?, public? }
 *   form      ask for input in a form, then run a command { command, sub?, fields, build?, confirm?, public? }
 *   inline    small action with no slash command          { handler, fields?, public? }
 *   delegate  hand the click to an existing handler       { buttonId }
 *
 * Permissions: run/form items use the command's own required permissions automatically.
 * Add `perm` (bitfield) or `ownerOnly: true` to restrict an item further.
 *
 * Form fields: { id, label, kind: 'user'|'string'|'integer'|'channel'|'role', required?, long?,
 *   placeholder?, choices?, min?, max?, value? }  - `id` is the command option name.
 * `confirm(values)` returns the warning shown with Confirm / Cancel buttons before a risky action.
 */

export const MAIN = 'main';

const tag = (v) => v?.user?.tag ?? v?.tag ?? v?.name ?? v;
const reasonField = { id: 'reason', label: 'Reason', kind: 'string', required: false, placeholder: 'Optional', max: 300 };
const userField = (label = 'Member (ID or @mention)') => ({ id: 'target', label, kind: 'user', placeholder: 'e.g. 123456789012345678' });

export const categories = {
    [MAIN]: {
        id: MAIN, title: 'Main Menu', emoji: '🚌', parent: null,
        description: 'Welcome to the depot. Tell me which department you need and I will point you the right way.',
        items: [
            { id: 'admin', label: 'Administration', emoji: '⚙️', desc: 'Server settings, roles, channels, welcome messages and logs.', type: 'menu', target: 'admin' },
            { id: 'mod', label: 'Moderation', emoji: '🛡️', desc: 'Timeouts, kicks, bans, warnings and clean-ups.', type: 'menu', target: 'mod' },
            { id: 'music', label: 'Music', emoji: '🎵', desc: 'Play tracks and control the queue.', type: 'menu', target: 'music' },
            { id: 'info', label: 'Server Information', emoji: '📋', desc: 'Members, roles, channels and boosts.', type: 'menu', target: 'info' },
            { id: 'fun', label: 'Fun', emoji: '🎲', desc: 'Jokes, games, polls and dice.', type: 'menu', target: 'fun' },
            { id: 'tickets', label: 'Tickets', emoji: '🎫', desc: 'Open a ticket or manage existing ones.', type: 'menu', target: 'tickets' },
            { id: 'utilities', label: 'Utilities', emoji: '🔧', desc: 'Handy tools, profiles and bot stats.', type: 'menu', target: 'utilities' },
            { id: 'settings', label: 'Bot Settings', emoji: '🤖', desc: 'Configure how the bot behaves.', type: 'menu', target: 'settings' },
        ],
    },

    // ---------------------------------------------------------------- Administration
    admin: {
        id: 'admin', title: 'Administration', emoji: '⚙️', parent: MAIN,
        description: 'Welcome to the administration control panel. What would you like to manage?',
        items: [
            { id: 'settings', label: 'Server Settings', emoji: '🛠️', desc: 'Run the setup wizard for prefix, moderator role and logs.', type: 'run', command: 'configwizard' },
            { id: 'roles', label: 'Role Management', emoji: '🎭', desc: 'Auto roles, reaction roles and verification.', type: 'menu', target: 'admin_roles', perm: P.ManageRoles },
            { id: 'channels', label: 'Channel Management', emoji: '📺', desc: 'Lock, unlock and clean up channels.', type: 'menu', target: 'admin_channels', perm: P.ManageChannels },
            { id: 'permissions', label: 'Permissions', emoji: '🔐', desc: 'Turn commands and categories on or off.', type: 'run', command: 'commands', sub: 'dashboard' },
            { id: 'welcome', label: 'Welcome Messages', emoji: '👋', desc: 'Welcome and goodbye messages.', type: 'menu', target: 'admin_welcome', perm: P.ManageGuild },
            { id: 'logs', label: 'Logs', emoji: '📜', desc: 'Choose what gets logged and where.', type: 'run', command: 'logging', sub: 'dashboard' },
        ],
    },
    admin_roles: {
        id: 'admin_roles', title: 'Role Management', emoji: '🎭', parent: 'admin',
        description: 'Roles handed out automatically or by members themselves.',
        items: [
            { id: 'autolist', label: 'View Auto Roles', emoji: '📃', desc: 'Roles given to new members.', type: 'run', command: 'autorole', sub: 'list' },
            { id: 'autoadd', label: 'Add Auto Role', emoji: '➕', desc: 'Give a role to every new member.', type: 'form', command: 'autorole', sub: 'add',
                fields: [{ id: 'role', label: 'Role (ID, @mention or name)', kind: 'role' }] },
            { id: 'autoremove', label: 'Remove Auto Role', emoji: '➖', desc: 'Stop giving a role to new members.', type: 'form', command: 'autorole', sub: 'remove',
                fields: [{ id: 'role', label: 'Role (ID, @mention or name)', kind: 'role' }] },
            { id: 'reactroles', label: 'Reaction Roles', emoji: '😀', desc: 'Open the reaction role dashboard.', type: 'run', command: 'reactroles', sub: 'dashboard' },
            { id: 'verification', label: 'Verification', emoji: '✅', desc: 'Open the verification dashboard.', type: 'run', command: 'verification', sub: 'dashboard' },
        ],
    },
    admin_channels: {
        id: 'admin_channels', title: 'Channel Management', emoji: '📺', parent: 'admin',
        description: 'Run these in the channel you opened this menu from.',
        items: [
            { id: 'lock', label: 'Lock Channel', emoji: '🔒', desc: 'Stop members posting in this channel.', type: 'run', command: 'lock', public: true },
            { id: 'unlock', label: 'Unlock Channel', emoji: '🔓', desc: 'Let members post in this channel again.', type: 'run', command: 'unlock', public: true },
            { id: 'purge', label: 'Clear Messages', emoji: '🧹', desc: 'Bulk delete recent messages here.', type: 'form', command: 'purge',
                fields: [{ id: 'amount', label: 'How many messages (1-100)', kind: 'integer', min: 1, max: 100 }],
                confirm: (v) => `Delete the last **${v.amount}** messages in this channel? This cannot be undone.` },
            { id: 'jtc', label: 'Join To Create', emoji: '🔊', desc: 'Voice channels created on demand.', type: 'run', command: 'jointocreate', sub: 'dashboard' },
            { id: 'serverstats', label: 'Stat Channels', emoji: '📊', desc: 'Channels that show live server numbers.', type: 'run', command: 'serverstats', sub: 'list' },
        ],
    },
    admin_welcome: {
        id: 'admin_welcome', title: 'Welcome Messages', emoji: '👋', parent: 'admin',
        description: 'Greet people when they arrive and see them off when they leave.',
        items: [
            { id: 'greet', label: 'Welcome Dashboard', emoji: '🎛️', desc: 'Open the welcome message dashboard.', type: 'run', command: 'greet', sub: 'dashboard' },
            { id: 'welcome', label: 'Set Welcome Message', emoji: '📥', desc: 'Pick the channel and message for new members.', type: 'form', command: 'welcome', sub: 'setup',
                fields: [{ id: 'channel', label: 'Channel (ID or #mention)', kind: 'channel' },
                    { id: 'message', label: 'Message ({user} {server})', kind: 'string', long: true, max: 1000 }] },
            { id: 'goodbye', label: 'Set Goodbye Message', emoji: '📤', desc: 'Pick the channel and message for leavers.', type: 'form', command: 'goodbye', sub: 'setup',
                fields: [{ id: 'channel', label: 'Channel (ID or #mention)', kind: 'channel' },
                    { id: 'message', label: 'Message ({user} {server})', kind: 'string', long: true, max: 1000 }] },
        ],
    },

    // ---------------------------------------------------------------- Moderation
    mod: {
        id: 'mod', title: 'Moderation', emoji: '🛡️', parent: MAIN,
        description: 'Welcome to the moderation desk. Every action is checked against your permissions and logged. Risky ones ask you to confirm.',
        items: [
            { id: 'timeout', label: 'Timeout Member', emoji: '⏳', desc: 'Mute a member for a set time.', type: 'form', command: 'timeout',
                fields: [userField(), { id: 'duration', label: 'Minutes (5, 10, 30, 60, 360, 1440, 10080)', kind: 'integer', choices: [5, 10, 30, 60, 360, 1440, 10080] }, reasonField],
                confirm: (v) => `Time out **${tag(v.target)}** for **${v.duration}** minutes?` },
            { id: 'untimeout', label: 'Remove Timeout', emoji: '🔈', desc: 'End a timeout early.', type: 'form', command: 'untimeout', fields: [userField()] },
            { id: 'kick', label: 'Kick Member', emoji: '👢', desc: 'Remove a member. They can rejoin.', type: 'form', command: 'kick',
                fields: [userField(), reasonField], confirm: (v) => `Kick **${tag(v.target)}** from the server?` },
            { id: 'ban', label: 'Ban Member', emoji: '🔨', desc: 'Ban a member from the server.', type: 'form', command: 'ban', style: 'Danger',
                fields: [userField(), reasonField], confirm: (v) => `Ban **${tag(v.target)}** from the server?` },
            { id: 'unban', label: 'Unban Member', emoji: '🕊️', desc: 'Lift a ban using the user ID.', type: 'form', command: 'unban',
                fields: [{ id: 'target', label: 'User ID', kind: 'string', placeholder: '123456789012345678' }, reasonField] },
            { id: 'purge', label: 'Clear Messages', emoji: '🧹', desc: 'Bulk delete recent messages here.', type: 'form', command: 'purge',
                fields: [{ id: 'amount', label: 'How many messages (1-100)', kind: 'integer', min: 1, max: 100 }],
                confirm: (v) => `Delete the last **${v.amount}** messages in this channel? This cannot be undone.` },
            { id: 'history', label: 'Moderation History', emoji: '📚', desc: 'Browse moderation cases, optionally for one member.', type: 'form', command: 'cases',
                fields: [{ id: 'user', label: 'Member (optional, ID or @mention)', kind: 'user', required: false }] },
            { id: 'warnings', label: 'Manage Warnings', emoji: '⚠️', desc: 'Warn members and review their warnings.', type: 'menu', target: 'mod_warnings' },
            { id: 'lock', label: 'Lock Channel', emoji: '🔒', desc: 'Stop members posting in this channel.', type: 'run', command: 'lock', public: true },
            { id: 'unlock', label: 'Unlock Channel', emoji: '🔓', desc: 'Let members post here again.', type: 'run', command: 'unlock', public: true },
        ],
    },
    mod_warnings: {
        id: 'mod_warnings', title: 'Manage Warnings', emoji: '⚠️', parent: 'mod',
        description: 'Issue warnings and look up a member\'s record. Results are only shown to you.',
        items: [
            { id: 'warn', label: 'Warn Member', emoji: '⚠️', desc: 'Add a warning to a member.', type: 'form', command: 'warn',
                fields: [userField(), { ...reasonField, required: true }] },
            { id: 'viewwarn', label: 'View Warnings', emoji: '🔎', desc: 'See the warnings a member has.', type: 'form', command: 'warnings', fields: [userField()] },
            { id: 'notes', label: 'View User Notes', emoji: '🗒️', desc: 'Read staff notes on a member.', type: 'form', command: 'usernotes', sub: 'view', fields: [userField()] },
        ],
    },

    // ---------------------------------------------------------------- Music
    music: {
        id: 'music', title: 'Music', emoji: '🎵', parent: MAIN,
        description: 'Welcome to the jukebox. Join a voice channel first, then pick what to play.',
        items: [
            { id: 'play', label: 'Play Music', emoji: '▶️', desc: 'Search or paste a link to queue a track.', type: 'form', command: 'play', public: true, style: 'Success',
                fields: [{ id: 'query', label: 'Song name or link', kind: 'string', max: 300 }] },
            { id: 'pause', label: 'Pause', emoji: '⏸️', desc: 'Pause playback.', type: 'run', command: 'music', sub: 'pause', public: true },
            { id: 'resume', label: 'Resume', emoji: '⏯️', desc: 'Carry on playing.', type: 'run', command: 'music', sub: 'resume', public: true },
            { id: 'skip', label: 'Skip', emoji: '⏭️', desc: 'Skip the current track.', type: 'run', command: 'music', sub: 'skip', public: true },
            { id: 'stop', label: 'Stop', emoji: '⏹️', desc: 'Stop and clear the queue.', type: 'run', command: 'music', sub: 'stop', public: true },
            { id: 'queue', label: 'Queue', emoji: '📜', desc: 'See what is coming up.', type: 'run', command: 'queue' },
            { id: 'nowplaying', label: 'Now Playing', emoji: '🎧', desc: 'See the current track.', type: 'run', command: 'nowplaying' },
            { id: 'volume', label: 'Volume', emoji: '🔊', desc: 'Set the volume from 0 to 100.', type: 'form', command: 'music', sub: 'volume', public: true,
                fields: [{ id: 'level', label: 'Volume (0-100)', kind: 'integer', min: 0, max: 100 }] },
            { id: 'shuffle', label: 'Shuffle', emoji: '🔀', desc: 'Shuffle the queue.', type: 'run', command: 'music', sub: 'shuffle', public: true },
            { id: 'leave', label: 'Disconnect', emoji: '👋', desc: 'Make the bot leave voice.', type: 'run', command: 'music', sub: 'leave', public: true },
        ],
    },

    // ---------------------------------------------------------------- Server information
    info: {
        id: 'info', title: 'Server Information', emoji: '📋', parent: MAIN,
        description: 'Everything about the depot, at a glance. Only you see the answers.',
        items: [
            { id: 'overview', label: 'Server Overview', emoji: '🏢', desc: 'The full server report.', type: 'run', command: 'serverinfo' },
            { id: 'members', label: 'Member Count', emoji: '👥', desc: 'How many people are here.', type: 'inline', handler: actions.memberCount },
            { id: 'online', label: 'Online Members', emoji: '🟢', desc: 'Who is around right now.', type: 'inline', handler: actions.onlineMembers },
            { id: 'boosts', label: 'Server Boosts', emoji: '🚀', desc: 'Boost level and count.', type: 'inline', handler: actions.boosts },
            { id: 'roles', label: 'Server Roles', emoji: '🎭', desc: 'Every role and its member count.', type: 'inline', handler: actions.roles },
            { id: 'channels', label: 'Channel List', emoji: '📺', desc: 'All channels by category.', type: 'inline', handler: actions.channels },
            { id: 'created', label: 'Creation Date', emoji: '📅', desc: 'When the server was created.', type: 'inline', handler: actions.createdAt },
            { id: 'userinfo', label: 'User Info', emoji: '🪪', desc: 'Look up a member.', type: 'form', command: 'userinfo',
                fields: [{ id: 'target', label: 'Member (optional, blank for you)', kind: 'user', required: false }] },
        ],
    },

    // ---------------------------------------------------------------- Fun
    fun: {
        id: 'fun', title: 'Fun', emoji: '🎲', parent: MAIN,
        description: 'Welcome to the staff room. Pick something to pass the time.',
        items: [
            { id: 'joke', label: 'Random Joke', emoji: '😂', desc: 'A questionable depot joke.', type: 'inline', handler: actions.joke, public: true },
            { id: '8ball', label: '8 Ball', emoji: '🎱', desc: 'Ask the 8 ball a question.', type: 'inline', handler: actions.eightball, public: true,
                fields: [{ id: 'question', label: 'Your question', kind: 'string', max: 200 }] },
            { id: 'flip', label: 'Coin Flip', emoji: '🪙', desc: 'Heads or tails.', type: 'run', command: 'flip', public: true },
            { id: 'roll', label: 'Random Number', emoji: '🎯', desc: 'Roll dice, for example 1d100 or 2d6.', type: 'form', command: 'roll', public: true,
                fields: [{ id: 'notation', label: 'Dice (e.g. 1d100, 2d6)', kind: 'string', value: '1d100', max: 20 }] },
            { id: 'poll', label: 'Polls', emoji: '📊', desc: 'Start a poll with up to 10 options.', type: 'form', command: 'poll', public: true,
                fields: [{ id: 'question', label: 'Question', kind: 'string', max: 200 },
                    { id: 'options', label: 'Options, one per line (2 to 10)', kind: 'string', long: true, max: 1000 }],
                build: (v) => {
                    const list = String(v.options).split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 10);
                    if (list.length < 2) throw new Error('A poll needs at least two options, one per line.');
                    const out = { question: v.question };
                    list.forEach((o, i) => { out[`option${i + 1}`] = o.slice(0, 100); });
                    return out;
                } },
            { id: 'games', label: 'Games', emoji: '🎮', desc: 'Fights and the counting game.', type: 'menu', target: 'fun_games' },
        ],
    },
    fun_games: {
        id: 'fun_games', title: 'Games', emoji: '🎮', parent: 'fun',
        description: 'Challenge someone, or check on the counting game.',
        items: [
            { id: 'fight', label: 'Fight Someone', emoji: '🥊', desc: 'Challenge another member.', type: 'form', command: 'fight', public: true,
                fields: [{ id: 'opponent', label: 'Opponent (ID or @mention)', kind: 'user' }] },
            { id: 'counting', label: 'Counting Game', emoji: '🔢', desc: 'Check the counting game status.', type: 'run', command: 'count', sub: 'status' },
            { id: 'leaderboard', label: 'Counting Leaderboard', emoji: '🏆', desc: 'Top counters.', type: 'run', command: 'count', sub: 'leaderboard' },
        ],
    },

    // ---------------------------------------------------------------- Tickets
    tickets: {
        id: 'tickets', title: 'Tickets', emoji: '🎫', parent: MAIN,
        description: 'Need a hand? Open a ticket and the team will pick it up. You only ever see your own tickets.',
        items: [
            { id: 'create', label: 'Create Ticket', emoji: '➕', desc: 'Open a new private ticket.', type: 'delegate', buttonId: 'create_ticket', style: 'Success' },
            { id: 'open', label: 'View Open Tickets', emoji: '📂', desc: 'Your open tickets (staff see all).', type: 'inline', handler: actions.openTickets },
            { id: 'manage', label: 'Manage Tickets', emoji: '🧰', desc: 'Staff tools for tickets.', type: 'menu', target: 'tickets_manage', perm: P.ManageChannels },
            { id: 'close', label: 'Close Ticket', emoji: '🔒', desc: 'Close the ticket in this channel.', type: 'form', command: 'close', public: true,
                fields: [{ id: 'reason', label: 'Reason', kind: 'string', required: false, max: 300 }],
                confirm: () => 'Close the ticket in this channel?' },
        ],
    },
    tickets_manage: {
        id: 'tickets_manage', title: 'Manage Tickets', emoji: '🧰', parent: 'tickets',
        description: 'Staff tools. Use Claim and Priority inside the ticket channel.',
        items: [
            { id: 'claim', label: 'Claim Ticket', emoji: '🙋', desc: 'Take this ticket.', type: 'run', command: 'claim', public: true },
            { id: 'priority', label: 'Set Priority', emoji: '🚦', desc: 'urgent, high, medium, low or none.', type: 'form', command: 'priority', public: true,
                fields: [{ id: 'level', label: 'Priority', kind: 'string', choices: ['urgent', 'high', 'medium', 'low', 'none'], placeholder: 'urgent / high / medium / low / none' }] },
            { id: 'dashboard', label: 'Ticket Dashboard', emoji: '🎛️', desc: 'Ticket settings.', type: 'run', command: 'ticket', sub: 'dashboard' },
        ],
    },

    // ---------------------------------------------------------------- Utilities
    utilities: {
        id: 'utilities', title: 'Utilities', emoji: '🔧', parent: MAIN, layout: 'select',
        description: 'Pick a tool from the list.',
        items: [
            { id: 'ping', label: 'Ping', emoji: '🏓', desc: 'Check the bot is awake.', type: 'run', command: 'ping' },
            { id: 'stats', label: 'Bot Stats', emoji: '📈', desc: 'How the bot is doing.', type: 'run', command: 'stats' },
            { id: 'uptime', label: 'Uptime', emoji: '⏱️', desc: 'How long the bot has been up.', type: 'run', command: 'uptime' },
            { id: 'avatar', label: 'Avatar', emoji: '🖼️', desc: 'Show a member\'s avatar.', type: 'form', command: 'avatar',
                fields: [{ id: 'target', label: 'Member (optional, blank for you)', kind: 'user', required: false }] },
            { id: 'rank', label: 'My Level', emoji: '⭐', desc: 'Your level and XP.', type: 'form', command: 'rank',
                fields: [{ id: 'user', label: 'Member (optional, blank for you)', kind: 'user', required: false }] },
            { id: 'weather', label: 'Weather', emoji: '🌦️', desc: 'Weather for a city.', type: 'form', command: 'weather',
                fields: [{ id: 'city', label: 'City', kind: 'string', max: 100 }] },
            { id: 'todo', label: 'My To-Do List', emoji: '📝', desc: 'Your personal tasks.', type: 'run', command: 'todo', sub: 'list' },
            { id: 'support', label: 'Support', emoji: '💬', desc: 'Get help with the bot.', type: 'run', command: 'support' },
        ],
    },

    // ---------------------------------------------------------------- Bot settings
    settings: {
        id: 'settings', title: 'Bot Settings', emoji: '🤖', parent: MAIN,
        description: 'How the bot behaves in this server. Some options are for the server owner only.',
        items: [
            { id: 'wizard', label: 'Setup Wizard', emoji: '🪄', desc: 'Prefix, moderator role and logs.', type: 'run', command: 'configwizard' },
            { id: 'commands', label: 'Command Dashboard', emoji: '🎛️', desc: 'Turn commands on or off.', type: 'run', command: 'commands', sub: 'dashboard' },
            { id: 'logging', label: 'Logging', emoji: '📜', desc: 'Choose what gets logged.', type: 'run', command: 'logging', sub: 'dashboard' },
            { id: 'status', label: 'Bot Status', emoji: '💬', desc: 'Change the status text (owner only).', type: 'form', command: 'status', ownerOnly: true,
                fields: [{ id: 'text', label: 'Status text', kind: 'string', required: false, max: 128 },
                    { id: 'state', label: 'Dot: online, idle or dnd (optional)', kind: 'string', required: false, choices: ['online', 'idle', 'dnd'] }] },
            { id: 'restart', label: 'Restart Bot', emoji: '🔄', desc: 'Restart the bot (owner only).', type: 'run', command: 'restart', ownerOnly: true, style: 'Danger',
                confirm: () => 'Restart the bot now? It goes offline for a few seconds.' },
        ],
    },
};

export const getCategory = (id) => categories[id] ?? null;
export const getItem = (categoryId, itemId) => categories[categoryId]?.items.find((i) => i.id === itemId) ?? null;
