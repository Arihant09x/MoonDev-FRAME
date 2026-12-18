export const platformPresets = {
  youtube: { id: "youtube", displayName: "YouTube", aspectRatio: "16:9", width: 3840, height: 2160, mimeType: "image/png", safeMargin: 0.08, copyFields: ["titles", "description", "tags", "hashtags", "pinnedComment"] },
  youtube_shorts: { id: "youtube_shorts", displayName: "YouTube Shorts", aspectRatio: "9:16", width: 2160, height: 3840, mimeType: "image/png", safeMargin: 0.1, copyFields: ["title", "description", "hook", "hashtags"] },
  instagram_feed: { id: "instagram_feed", displayName: "Instagram Feed", aspectRatio: "4:5", width: 1080, height: 1350, mimeType: "image/png", safeMargin: 0.08, copyFields: ["caption", "hashtags", "callToAction"] },
  instagram_stories: { id: "instagram_stories", displayName: "Instagram Stories", aspectRatio: "9:16", width: 1080, height: 1920, mimeType: "image/png", safeMargin: 0.12, copyFields: ["caption", "hashtags", "callToAction"] },
  tiktok: { id: "tiktok", displayName: "TikTok", aspectRatio: "9:16", width: 1080, height: 1920, mimeType: "image/png", safeMargin: 0.12, copyFields: ["hooks", "caption", "hashtags"] },
  spotify: { id: "spotify", displayName: "Spotify", aspectRatio: "1:1", width: 3000, height: 3000, mimeType: "image/png", safeMargin: 0.05, copyFields: ["releaseDescription", "trackPromotionalCopy", "artistPromotionalBio"] },
  soundcloud: { id: "soundcloud", displayName: "SoundCloud", aspectRatio: "1:1", width: 3000, height: 3000, mimeType: "image/png", safeMargin: 0.05, copyFields: ["trackDescription", "tags", "releaseAnnouncement"] }
} as const;
export type PlatformId = keyof typeof platformPresets;
export const platformIds = Object.keys(platformPresets) as [PlatformId, ...PlatformId[]];
export const platformInstructions: Record<PlatformId, string> = {
  youtube: "Create five distinct video titles across curiosity, emotional appeal, search intent, storytelling, and concise styles; plus description, tags, hashtags, pinned comment.",
  youtube_shorts: "Write a concise title, short description, immediate spoken/on-screen hook, and hashtags.",
  instagram_feed: "Write a natural feed caption, relevant hashtags, and clear call to action.",
  instagram_stories: "Write brief story-friendly copy, hashtags, and a direct call to action.",
  tiktok: "Write three distinct opening hooks, concise caption, and relevant hashtags.",
  spotify: "Write release description, track promotional copy, and a short artist promotional bio.",
  soundcloud: "Write track description, relevant tags, and release announcement."
};
