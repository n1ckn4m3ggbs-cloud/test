const YOUTUBE_CHANNEL_ID_PATTERN = /^UC[\w-]{22}$/;

function decodeXml(value) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'");
}

function readTag(xml, tagName) {
  const escapedTag = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = xml.match(new RegExp(`<${escapedTag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escapedTag}>`, 'i'));
  return match ? decodeXml(match[1].trim()) : null;
}

export function parseYoutubeFeed(xml) {
  return [...xml.matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi)]
    .map(([, entry]) => {
      const videoId = readTag(entry, 'yt:videoId');
      const title = readTag(entry, 'title');
      if (!videoId || !title) return null;
      return {
        videoId,
        title,
        author: readTag(entry, 'name') || 'YouTube',
        thumbnail: `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`,
        url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
      };
    })
    .filter(Boolean);
}

export function isYoutubeChannelId(channelId) {
  return YOUTUBE_CHANNEL_ID_PATTERN.test(channelId);
}

export async function fetchYoutubeFeed(channelId) {
  if (!isYoutubeChannelId(channelId)) {
    throw new Error('YouTube channel IDs must start with UC and contain 24 characters.');
  }

  const response = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
    signal: AbortSignal.timeout(10_000),
    headers: { 'user-agent': 'TitanBot/2.1 YouTube upload notifications' },
  });
  if (!response.ok) {
    throw new Error(`YouTube feed request failed with HTTP ${response.status}.`);
  }

  const videos = parseYoutubeFeed(await response.text());
  if (videos.length === 0) {
    throw new Error('No videos were found in this channel feed.');
  }
  return videos;
}
