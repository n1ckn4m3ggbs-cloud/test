import assert from 'node:assert/strict';
import test from 'node:test';
import { getTicketCategory, TICKET_CATEGORIES } from '../src/services/ticketCategories.js';
import { isYoutubeChannelId, parseYoutubeFeed } from '../src/utils/youtubeFeed.js';

test('ticket categories include all requested support types', () => {
  assert.deepEqual(TICKET_CATEGORIES.map(({ label }) => label), [
    'Builder',
    'Moderator',
    'Script Submission',
    'General Support',
    'Music Creator',
    'Creator',
  ]);
  assert.equal(getTicketCategory('script-submission').label, 'Script Submission');
  assert.equal(getTicketCategory('unknown'), null);
});

test('YouTube feed parsing extracts upload details and decodes XML', () => {
  const feed = `<feed><entry>
    <yt:videoId>abc123</yt:videoId>
    <title><![CDATA[New & exciting video]]></title>
    <author><name>Video Creator</name></author>
  </entry></feed>`;

  assert.deepEqual(parseYoutubeFeed(feed), [{
    videoId: 'abc123',
    title: 'New & exciting video',
    author: 'Video Creator',
    thumbnail: 'https://i.ytimg.com/vi/abc123/hqdefault.jpg',
    url: 'https://www.youtube.com/watch?v=abc123',
  }]);
  assert.equal(isYoutubeChannelId('UC' + 'a'.repeat(22)), true);
  assert.equal(isYoutubeChannelId('not-a-channel'), false);
});
