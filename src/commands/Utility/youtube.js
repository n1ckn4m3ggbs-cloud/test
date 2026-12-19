import {
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import {
  addYoutubeSubscription,
  listYoutubeSubscriptions,
  removeYoutubeSubscription,
} from '../../services/youtubeNotifications.js';
import { InteractionHelper } from '../../utils/interactionHelper.js';
import { logger } from '../../utils/logger.js';

export default {
  data: new SlashCommandBuilder()
    .setName('youtube')
    .setDescription('Manage YouTube upload notifications.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((subcommand) => subcommand
      .setName('add')
      .setDescription('Announce new uploads from a YouTube channel.')
      .addStringOption((option) => option
        .setName('channel_id')
        .setDescription('YouTube channel ID (starts with UC)')
        .setRequired(true))
      .addChannelOption((option) => option
        .setName('announce_in')
        .setDescription('Channel where new videos will be announced')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(true)))
    .addSubcommand((subcommand) => subcommand
      .setName('remove')
      .setDescription('Stop upload announcements for a YouTube channel.')
      .addStringOption((option) => option
        .setName('channel_id')
        .setDescription('YouTube channel ID')
        .setRequired(true)))
    .addSubcommand((subcommand) => subcommand
      .setName('list')
      .setDescription('List this server’s YouTube subscriptions.')),
  category: 'Utility',

  async execute(interaction, config, client) {
    await InteractionHelper.safeDefer(interaction, { flags: MessageFlags.Ephemeral });
    const subcommand = interaction.options.getSubcommand();

    try {
      if (subcommand === 'add') {
        const channelId = interaction.options.getString('channel_id').trim();
        const announceChannel = interaction.options.getChannel('announce_in');
        const latestVideo = await addYoutubeSubscription(client, interaction.guildId, channelId, announceChannel.id);
        await InteractionHelper.safeEditReply(interaction, {
          content: `Subscribed to **${latestVideo.author}**. New uploads will be announced in ${announceChannel}. The current latest video won’t be reposted.`,
        });
        return;
      }

      if (subcommand === 'remove') {
        const channelId = interaction.options.getString('channel_id').trim();
        const removed = await removeYoutubeSubscription(client, interaction.guildId, channelId);
        await InteractionHelper.safeEditReply(interaction, {
          content: removed ? `Removed YouTube channel \`${channelId}\`.` : `No subscription found for \`${channelId}\`.`,
        });
        return;
      }

      const subscriptions = await listYoutubeSubscriptions(client, interaction.guildId);
      const description = subscriptions.length
        ? subscriptions.map(({ channelId, announceChannelId }) => `[\`${channelId}\`](https://www.youtube.com/channel/${channelId}) → <#${announceChannelId}>`).join('\n')
        : 'No YouTube channels are configured.';
      await InteractionHelper.safeEditReply(interaction, {
        embeds: [new EmbedBuilder().setColor(0xff0000).setTitle('YouTube notifications').setDescription(description)],
      });
    } catch (error) {
      logger.error('YouTube notification command failed:', {
        guildId: interaction.guildId,
        userId: interaction.user.id,
        subcommand,
        error: error.message,
      });
      await InteractionHelper.safeEditReply(interaction, {
        content: error.message || 'Could not update YouTube notifications. Please try again.',
      });
    }
  },
};
