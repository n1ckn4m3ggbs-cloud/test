import { getLevelingConfig } from './leveling.js';
import { addXp } from './xpSystem.js';
import { logger } from '../../utils/logger.js';

const VOICE_XP_INTERVAL_MS = 5 * 60 * 1000;
const VOICE_XP_PER_INTERVAL = 10;
const activeVoiceSessions = new Map();

function sessionKey(guildId, userId) {
  return `${guildId}:${userId}`;
}

export function trackVoiceXp(oldState, newState) {
  const member = newState.member || oldState.member;
  if (!member || member.user.bot) return;

  const key = sessionKey(newState.guild.id, member.id);
  if (!newState.channelId) {
    activeVoiceSessions.delete(key);
  } else if (!oldState.channelId) {
    activeVoiceSessions.set(key, Date.now());
  }
}

export function initializeVoiceXp(client) {
  const now = Date.now();
  for (const guild of client.guilds.cache.values()) {
    for (const state of guild.voiceStates.cache.values()) {
      if (state.channelId && state.member && !state.member.user.bot) {
        activeVoiceSessions.set(sessionKey(guild.id, state.member.id), now);
      }
    }
  }
}

export async function awardVoiceXp(client) {
  const now = Date.now();
  for (const [key, startedAt] of activeVoiceSessions) {
    const [guildId, userId] = key.split(':');
    const guild = client.guilds.cache.get(guildId);
    const state = guild?.voiceStates.cache.get(userId);
    const member = state?.member;
    if (!state?.channelId || !member || member.user.bot) {
      activeVoiceSessions.delete(key);
      continue;
    }

    if (state.channelId === guild.afkChannelId) {
      activeVoiceSessions.set(key, now);
      continue;
    }

    const config = await getLevelingConfig(client, guildId);
    if (!config?.enabled || config.ignoredChannels?.includes(state.channelId)) {
      activeVoiceSessions.set(key, now);
      continue;
    }
    if (config.blacklistedUsers?.includes(userId)
      || member.roles.cache.some((role) => config.ignoredRoles?.includes(role.id))) {
      activeVoiceSessions.set(key, now);
      continue;
    }

    const intervals = Math.floor((now - startedAt) / VOICE_XP_INTERVAL_MS);
    if (intervals < 1) continue;

    try {
      await addXp(client, guild, member, intervals * VOICE_XP_PER_INTERVAL);
      activeVoiceSessions.set(key, startedAt + intervals * VOICE_XP_INTERVAL_MS);
    } catch (error) {
      logger.error(`Failed to award voice XP to ${userId} in guild ${guildId}:`, error);
    }
  }
}
