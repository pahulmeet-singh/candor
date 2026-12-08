// Preset avatars offered on the Profile page. The pictures themselves are drawn by the client
// (client/src/components/profile/presetAvatars.js); the server only needs the ids to validate a choice.
// Keep the two lists in sync.
export const PRESET_AVATAR_IDS = [
  'sunny', 'mint', 'sky', 'berry', 'coral', 'forest',
  'night', 'peach', 'ocean', 'lilac', 'amber', 'slate',
];

export const AVATAR_BUCKET = 'avatars';
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
