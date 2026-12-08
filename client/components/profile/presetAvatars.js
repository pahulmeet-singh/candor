// The avatars the website offers on the Profile page. Each one is a small recipe (colours + hair style +
// accessory) that <PresetAvatar> draws as SVG, so there are no image files to host or load.
// The ids must match PRESET_AVATAR_IDS in server/src/config/avatars.js.
export const PRESET_AVATARS = [
  { id: 'sunny', label: 'Sunny', bg: '#F9C13E', skin: '#F2C7A5', hair: '#3B2A20', shirt: '#2E3A59', style: 'short' },
  { id: 'mint', label: 'Mint', bg: '#7ED6B2', skin: '#C68B5E', hair: '#1E1A17', shirt: '#F4F1EA', style: 'curly' },
  { id: 'sky', label: 'Sky', bg: '#8EC5FF', skin: '#F5D3B8', hair: '#C2763A', shirt: '#3A3F8F', style: 'long', glasses: true },
  { id: 'berry', label: 'Berry', bg: '#E58BB3', skin: '#8D5A3B', hair: '#151212', shirt: '#FFE08A', style: 'bun' },
  { id: 'coral', label: 'Coral', bg: '#FF9C7A', skin: '#E8B48F', hair: '#5A3A22', shirt: '#24425E', style: 'buzz', glasses: true },
  { id: 'forest', label: 'Forest', bg: '#6FB07F', skin: '#F0C9A8', hair: '#8A5A2B', shirt: '#F7E7C4', style: 'long' },
  { id: 'night', label: 'Night', bg: '#5B5FC7', skin: '#B47A52', hair: '#0F0D0C', shirt: '#F9C13E', style: 'short', glasses: true },
  { id: 'peach', label: 'Peach', bg: '#FFC9A8', skin: '#6E4630', hair: '#1A1411', shirt: '#2F6F62', style: 'curly' },
  { id: 'ocean', label: 'Ocean', bg: '#4FB3C8', skin: '#F7DCC6', hair: '#E3B65C', shirt: '#1F2B3D', style: 'bun' },
  { id: 'lilac', label: 'Lilac', bg: '#B9A3F0', skin: '#D9A07A', hair: '#2B1F1A', shirt: '#FFFFFF', style: 'long', glasses: true },
  { id: 'amber', label: 'Amber', bg: '#F2A541', skin: '#A86B47', hair: '#2A1C14', shirt: '#334155', style: 'buzz' },
  { id: 'slate', label: 'Slate', bg: '#94A3B8', skin: '#EBC3A0', hair: '#9AA0A6', shirt: '#7C2D3B', style: 'short' },
];

export const getPresetAvatar = (id) => PRESET_AVATARS.find((a) => a.id === id);
