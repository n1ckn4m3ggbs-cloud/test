import { EmbedBuilder } from 'discord.js';
import { logger } from '../utils/logger.js';
import { fetchYoutubeFeed, isYoutubeChannelId } from '../utils/youtubeFeed.js';

function getSubscriptionsKey(guildId) {
  return `guild:${guildId}:youtube:subscriptions`;
}

async function getSubscriptions(client, guildId) {
  const stored = await client.db.get(getSubscriptionsKey(guildId), []);
  return Array.isArray(stored) ? stored : [];
}

async function saveSubscriptions(client, guildId, subscriptions) {
  await client.db.set(getSubscriptionsKey(guildId), subscriptions);
}

export async function addYoutubeSubscription(client, guildId, channelId, announceChannelId) {
  if (!isYoutubeChannelId(channelId)) {
    throw new Error('YouTube channel IDs must start with UC and contain 24 characters.');
  }
  const videos = await fetchYoutubeFeed(channelId);
  const subscriptions = await getSubscriptions(client, guildId);
  const existing = subscriptions.find((subscription) => subscription.channelId === channelId);
  const subscription = {
    channelId,
    announceChannelId,
    seenVideoIds: existing?.seenVideoIds?.length ? existing.seenVideoIds : [videos[0].videoId],
  };

  if (existing) {
    Object.assign(existing, subscription);
  } else {
    subscriptions.push(subscription);
  }
  await saveSubscriptions(client, guildId, subscriptions);
  return videos[0];
}

export async function removeYoutubeSubscription(client, guildId, channelId) {
  const subscriptions = await getSubscriptions(client, guildId);
  const remaining = subscriptions.filter((subscription) => subscription.channelId !== channelId);
  if (remaining.length === subscriptions.length) return false;
  await saveSubscriptions(client, guildId, remaining);
  return true;
}

export async function listYoutubeSubscriptions(client, guildId) {
  return getSubscriptions(client, guildId);
}

export async function pollYoutubeUploads(client) {
  for (const guild of client.guilds.cache.values()) {
    const subscriptions = await getSubscriptions(client, guild.id).catch((error) => {
      logger.error(`Failed to load YouTube subscriptions for guild ${guild.id}:`, error);
      return [];
    });

    for (const subscription of subscriptions) {
      try {
        const videos = await fetchYoutubeFeed(subscription.channelId);
        const seen = new Set(subscription.seenVideoIds || []);
        const newVideos = videos.filter((video) => !seen.has(video.videoId)).reverse();
        const channel = await guild.channels.fetch(subscription.announceChannelId).catch(() => null);
        if (!channel?.isTextBased() || !channel.isSendable()) {
          throw new Error(`Announcement channel ${subscription.announceChannelId} is unavailable or not sendable.`);
        }

        for (const video of newVideos) {
          const embed = new EmbedBuilder()
            .setColor(0xff0000)
            .setAuthor({ name: video.author })
            .setTitle(video.title.slice(0, 256))
            .setURL(video.url)
            .setDescription('A new video is up!')
            .setImage(video.thumbnail);
          await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
          seen.add(video.videoId);
          subscription.seenVideoIds = [...seen].slice(-50);
          await saveSubscriptions(client, guild.id, subscriptions);
        }

        if (!subscription.seenVideoIds?.length && videos[0]) {
          subscription.seenVideoIds = [videos[0].videoId];
          await saveSubscriptions(client, guild.id, subscriptions);
        }
      } catch (error) {
        logger.error(`YouTube upload poll failed for ${subscription.channelId} in guild ${guild.id}:`, error);
      }
    }
  }
}
