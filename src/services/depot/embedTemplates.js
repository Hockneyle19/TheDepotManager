/**
 * Ready-made embeds for /postembed. To add one, add an entry here: `label` is what the
 * command shows, `embeds` is the same shape Discord uses (title, description, color, fields, footer).
 */
export const embedTemplates = {
    rules: {
        label: 'Server Rules & Guidelines',
        embeds: [
            {
                title: '🛡️ Server Rules & Guidelines',
                description: 'Welcome aboard! Before getting involved, please take a moment to read through our rules. We want this to be a friendly, welcoming and enjoyable community for everyone.',
                color: 5793266,
                fields: [
                    { name: '01 — Respect Everyone', value: 'Treat all members with respect. Harassment, bullying, discrimination, hate speech or personal attacks will not be tolerated.' },
                    { name: '02 — Keep It Appropriate', value: 'No NSFW, explicit, graphic or otherwise inappropriate content.' },
                    { name: '03 — No Spam or Flooding', value: 'Avoid message flooding, excessive mentions, repeated messages or disruptive behaviour.' },
                    { name: '04 — Use Channels Correctly', value: 'Keep conversations in their relevant channels and follow channel descriptions.' },
                    { name: '05 — No Unauthorised Advertising', value: 'Do not advertise other servers, services, social media accounts or products without staff permission.' },
                    { name: '06 — Protect Your Privacy', value: 'Never share personal information belonging to yourself or others without permission. Doxxing is strictly prohibited.' },
                    { name: '07 — Listen to Staff', value: 'Follow reasonable instructions from moderators and administrators. Use the appropriate support channel for moderation appeals.' },
                    { name: '08 — No Malicious Activity', value: 'No scams, phishing, malicious links, suspicious downloads or attempts to compromise other members.' },
                    { name: '09 — Keep Things Enjoyable', value: "Don't deliberately cause arguments or provoke other members. Banter is welcome, but know when to stop." },
                    { name: '10 — Use Common Sense', value: 'Not every situation can be covered by written rules. Staff reserve the right to act against behaviour that negatively affects the community.' },
                    { name: '⚖️ Moderation & Enforcement', value: 'Breaking the rules may result in a verbal warning, formal warning, timeout, kick or permanent ban depending on the severity of the incident.' },
                ],
                footer: { text: 'Server Administration • Please respect the rules and enjoy your stay!' },
            },
        ],
    },
};
