import type { CSSProperties } from "react";
import "./locker.css";

export type LockerSettings = {
  displayName: string;
  avatarPose: "welcome" | "thinking" | "correct" | "wrong" | "loading" | "results";
  glowColor: "magenta" | "cyan" | "gold" | "purple" | "green";
  badgeShape: "circle" | "hexagon" | "pixel";
  title: string;
};

type SkellyAvatarProps = {
  settings: LockerSettings;
  customized: boolean;
  fallbackInitial: string;
  showTitle?: boolean;
  size?: number;
  testId?: string;
};

const glowMap: Record<LockerSettings["glowColor"], string> = {
  magenta: "#FF2E88",
  cyan: "#2EE6D6",
  gold: "#F5C542",
  purple: "#9B5CFF",
  green: "#3DDC84",
};

export function SkellyAvatar({
  settings,
  customized,
  fallbackInitial,
  showTitle = false,
  size = 48,
  testId = "img-profile-avatar",
}: SkellyAvatarProps) {
  const shape = customized ? settings.badgeShape : "circle";
  const glow = glowMap[settings.glowColor];
  const compact = size <= 56;
  const totalHeight = size * (compact ? 1.45 : 1.25);
  const artHeight = size * (compact ? 1.45 : 1.2);
  const avatarStyle = {
    "--avatar-glow": glow,
    "--avatar-size": `${size}px`,
    "--avatar-half-size": `${size / 2}px`,
    "--avatar-total-height": `${totalHeight}px`,
    "--avatar-art-height": `${artHeight}px`,
  } as CSSProperties;
  const label = customized
    ? `${settings.displayName || "Player"} avatar, ${settings.title}`
    : `${fallbackInitial} profile avatar`;

  return (
    <span className={`skelly-avatar-wrap${showTitle ? " has-title" : ""}`} data-testid="skelly-avatar">
      <span
        className={`skelly-avatar-popout${compact ? " skelly-avatar-compact" : ""}`}
        style={avatarStyle}
        data-testid={testId}
        aria-label={label}
        role="img"
      >
        <span className={`skelly-avatar-badge skelly-avatar-${shape}`} aria-hidden="true" />
        {customized ? (
          <>
            <span className="skelly-avatar-figure skelly-avatar-figure-top" aria-hidden="true">
              <img src={`/images/mascot/skelly-pop-${settings.avatarPose}.png`} alt="" />
            </span>
            <span
              className={`skelly-avatar-figure skelly-avatar-figure-lower skelly-avatar-${shape}`}
              aria-hidden="true"
            >
              <img src={`/images/mascot/skelly-pop-${settings.avatarPose}.png`} alt="" />
            </span>
          </>
        ) : (
          <span className="skelly-avatar-initial" aria-hidden="true">
            {fallbackInitial.slice(0, 1).toUpperCase()}
          </span>
        )}
      </span>
      {showTitle && customized && (
        <span className="skelly-avatar-title" data-testid="text-avatar-title">
          {settings.title}
        </span>
      )}
    </span>
  );
}
