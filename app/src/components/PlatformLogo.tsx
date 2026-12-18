import type { PlatformId } from "../../../src/platforms.js";

const logoData: Record<PlatformId, { slug: string; color: string; fallback: string }> = {
  youtube: { slug: "youtube", color: "FF0033", fallback: "YT" },
  youtube_shorts: { slug: "youtubeshorts", color: "FF0033", fallback: "YS" },
  instagram_feed: { slug: "instagram", color: "E4405F", fallback: "IG" },
  instagram_stories: { slug: "instagram", color: "E4405F", fallback: "IG" },
  tiktok: { slug: "tiktok", color: "FFFFFF", fallback: "TT" },
  spotify: { slug: "spotify", color: "1ED760", fallback: "SP" },
  soundcloud: { slug: "soundcloud", color: "FF5500", fallback: "SC" }
};

export function PlatformLogo({ platform }: { platform: PlatformId }) {
  const logo = logoData[platform];
  return <span className={`platform-logo platform-logo-${platform}`} data-failed="false">
    <img src={`https://cdn.simpleicons.org/${logo.slug}/${logo.color}`} alt="" loading="lazy" onError={(event) => { event.currentTarget.parentElement?.setAttribute("data-failed", "true"); }} />
    <span className="platform-logo-fallback">{logo.fallback}</span>
  </span>;
}
