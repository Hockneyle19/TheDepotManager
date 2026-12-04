import { EmbedBuilder } from 'discord.js';
import { logger } from '../../utils/logger.js';

// Deployment logs go to this channel. Override with DEPLOY_LOG_CHANNEL_ID if it ever changes.
const DEFAULT_DEPLOY_LOG_CHANNEL_ID = '1578537499507298345';
const channelId = () => process.env.DEPLOY_LOG_CHANNEL_ID?.trim() || DEFAULT_DEPLOY_LOG_CHANNEL_ID;

const KINDS = {
    online: { title: '🟢 Deployed and online', color: '#2ECC71' },
    shutdown: { title: '🔴 Shutting down', color: '#E74C3C' },
};

/**
 * Posts a deployment event (online / shutdown) to the deployment log channel.
 * Never throws; gives up after `timeoutMs` so it cannot hold up startup or shutdown.
 */
export async function logDeployment(client, kind, { reason = null, commandCount = null, timeoutMs = 3000 } = {}) {
    const send = async () => {
        const channel = await client.channels.fetch(channelId()).catch(() => null);
        if (!channel?.isTextBased?.()) return;

        const env = process.env;
        const sha = env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7);
        const message = env.RAILWAY_GIT_COMMIT_MESSAGE?.split('\n')[0];
        const embed = new EmbedBuilder().setColor(KINDS[kind].color).setTitle(KINDS[kind].title).setTimestamp();
        if (message) embed.setDescription(message.slice(0, 200));
        const fields = [
            sha && { name: 'Commit', value: `\`${sha}\``, inline: true },
            env.RAILWAY_GIT_BRANCH && { name: 'Branch', value: env.RAILWAY_GIT_BRANCH, inline: true },
            env.RAILWAY_ENVIRONMENT_NAME && { name: 'Environment', value: env.RAILWAY_ENVIRONMENT_NAME, inline: true },
            env.RAILWAY_DEPLOYMENT_ID && { name: 'Deployment', value: `\`${env.RAILWAY_DEPLOYMENT_ID.slice(0, 8)}\``, inline: true },
            commandCount != null && { name: 'Commands loaded', value: String(commandCount), inline: true },
            reason && { name: 'Reason', value: String(reason).slice(0, 100), inline: true },
        ].filter(Boolean);
        if (fields.length) embed.addFields(fields);
        await channel.send({ embeds: [embed] });
    };
    try {
        await Promise.race([send(), new Promise(resolve => setTimeout(resolve, timeoutMs))]);
    } catch (err) {
        logger.debug('Deployment log failed', { error: err.message });
    }
}
