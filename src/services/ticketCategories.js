export const TICKET_CATEGORIES = [
  { label: 'Builder', value: 'builder', description: 'Help with building' },
  { label: 'Moderator', value: 'moderator', description: 'Contact the moderation team' },
  { label: 'Script Submission', value: 'script-submission', description: 'Submit a script for review' },
  { label: 'General Support', value: 'general-support', description: 'Get general help' },
  { label: 'Music Creator', value: 'music-creator', description: 'Support for music creators' },
  { label: 'Creator', value: 'creator', description: 'Support for creators' },
];

export function getTicketCategory(value) {
  return TICKET_CATEGORIES.find((category) => category.value === value) || null;
}
