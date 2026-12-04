// Category / channel layout for the Depot server.
// access: public | verified | subscriber | staff
// mode:   chat (default) | readonly (announcements, only posters can send) | log (staff read-only, bot writes)
export const CHANNEL_LAYOUT = [
    { category: '🚉 DEPOT INFORMATION', channels: [
        { name: 'welcome', access: 'public', mode: 'readonly', topic: 'Welcome aboard! Verify here to board the network.' },
        { name: 'server-rules', access: 'public', mode: 'readonly', topic: 'The rules of the depot. Please read before verifying.' },
        { name: 'announcements', access: 'verified', mode: 'readonly', topic: 'Official depot announcements.' },
        { name: 'introductions', access: 'verified', topic: 'Introduce yourself to the network.' },
        { name: 'server-information', access: 'verified', mode: 'readonly', topic: 'Pick your interests and request roles.' },
    ] },
    { category: '🚂 THE DEPOT', channels: [
        { name: 'general-chat', access: 'verified', topic: 'General chat for all passengers.' },
        { name: 'railway-discussion', access: 'verified', topic: 'UK railways: trains, routes and traction.' },
        { name: 'bus-discussion', access: 'verified', topic: 'UK buses and coaches.' },
        { name: 'transport-photography', access: 'verified', topic: 'Share your transport photography.' },
        { name: 'transport-news', access: 'verified', topic: 'Transport news from around the UK.' },
        { name: 'off-topic', access: 'verified', topic: 'Anything else.' },
    ] },
    { category: '🎥 YOUTUBE CHANNEL', channels: [
        { name: 'youtube-announcements', access: 'verified', mode: 'readonly', topic: 'Channel news and updates.' },
        { name: 'new-videos', access: 'verified', mode: 'readonly', topic: 'New uploads.' },
        { name: 'video-suggestions', access: 'verified', topic: 'Suggest ideas for future videos.' },
        { name: 'video-discussion', access: 'verified', topic: 'Talk about the latest videos.' },
        { name: 'subscriber-chat', access: 'subscriber', topic: 'Chat for verified channel subscribers.' },
    ] },
    { category: '🚆 SIMULATION NETWORK', channels: [
        { name: 'train-sim-world', access: 'verified', topic: 'Train Sim World.' },
        { name: 'other-train-simulators', access: 'verified', topic: 'Other train simulators.' },
        { name: 'bus-simulator', access: 'verified', topic: 'Bus simulators.' },
        { name: 'gaming-chat', access: 'verified', topic: 'Other games.' },
    ] },
    { category: '👥 COMMUNITY', channels: [
        { name: 'community-chat', access: 'verified', topic: 'Community chat.' },
        { name: 'photos-and-videos', access: 'verified', topic: 'Share your photos and videos.' },
        { name: 'memes', access: 'verified', topic: 'Transport memes.' },
        { name: 'polls-and-suggestions', access: 'verified', topic: 'Polls and server suggestions.' },
    ] },
    { category: '🎫 STAFF ROOM', channels: [
        { name: 'staff-chat', access: 'staff', topic: 'Staff only. Role requests are posted here.' },
        { name: 'staff-announcements', access: 'staff', mode: 'readonly', topic: 'Staff announcements.' },
        { name: 'moderation-logs', access: 'staff', mode: 'log', topic: 'Moderation logs.' },
        { name: 'staff-discussion', access: 'staff', topic: 'Staff discussion.' },
    ] },
    { category: '🛠 DEPOT OPERATIONS', channels: [
        { name: 'bot-commands', access: 'verified', topic: 'Use bot commands here.' },
        { name: 'bot-logs', access: 'staff', mode: 'log', topic: 'Bot logs.' },
        { name: 'depot-manager-logs', access: 'staff', mode: 'log', topic: 'The Depot Manager activity log.' },
    ] },
];
