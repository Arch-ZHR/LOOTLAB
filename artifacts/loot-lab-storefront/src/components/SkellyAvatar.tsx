import type { CSSProperties } from "react";
import "./locker.css";

export type LockerSettings = {
  displayName: string;
  avatarPose: "welcome" | "thinking" | "correct" | "wrong" | "loading" | "results";
  glowColor: "magenta" | "cyan" | "gold" | "purple" | "green";
  badgeShape: "circle" | "hexagon" | "pixel";
  title: string;
};

type AvatarCrop = {
  x: number;
  y: number;
  scale: number;
};

// Each pose needs its own crop because Skelly's face moves between the source images.
export const AVATAR_CROPS: Record<LockerSettings["avatarPose"], AvatarCrop> = {
  welcome: { x: 45, y: 29, scale: 3.15 },
  thinking: { x: 49, y: 30, scale: 3.1 },
  correct: { x: 50, y: 28, scale: 3.1 },
  wrong: { x: 45, y: 32, scale: 2.9 },
  loading: { x: 48, y: 52, scale: 3.05 },
  results: { x: 50, y: 29, scale: 3.1 },
};

export function getAvatarCropStyle(pose: LockerSettings["avatarPose"]): CSSProperties {
  const crop = AVATAR_CROPS[pose];
  const size = crop.scale * 100;
  // The PNGs and badges are both square, so size and offsets center the face precisely.
  return {
    width: `${size}%`,
    height: `${size}%`,
    left: `${50 - crop.x * crop.scale}%`,
    top: `${50 - crop.y * crop.scale}%`,
    objectPosition: `${crop.x}% ${crop.y}%`,
  } as CSSProperties;
}

type SkellyAvatarProps = {
  settings: LockerSettings;
  customized: boolean;
  fallbackInitial: string;
  showTitle?: boolean;
  size?: number;
};

const glowMap: Record<LockerSettings["glowColor"], string> = {
  magenta: "#FF2E88",
  cyan: "#2EE6D6",
  gold: "#F5C542",
  purple: "#9B5CFF",
  green: "#3DDC84",
};

export function SkellyAvatar({ settings, customized, fallbackInitial, showTitle = false, size = 36 }: SkellyAvatarProps) {
  const glow = glowMap[settings.glowColor];
  return (
    <span className={`skelly-avatar-wrap${showTitle ? " has-title" : ""}`} data-testid="skelly-avatar">
      <span
        className={`skelly-avatar-badge skelly-avatar-${settings.badgeShape}${customized ? " is-customized" : " is-fallback"}`}
        style={{ "--avatar-glow": glow, "--avatar-size": `${size}px` } as CSSProperties}
        data-testid="img-profile-avatar"
        aria-label={customized ? `${settings.displayName || "Player"} avatar, ${settings.title}` : `${fallbackInitial} profile avatar`}
        role="img"
      >
        {customized ? (
          <img
            className="skelly-avatar-crop"
            src={`/images/mascot/skelly-${settings.avatarPose}.png`}
            style={getAvatarCropStyle(settings.avatarPose)}
            alt=""
            aria-hidden="true"
          />
        ) : (
          <span className="skelly-avatar-initial" aria-hidden="true">{fallbackInitial.slice(0, 1).toUpperCase()}</span>
        )}
      </span>
      {showTitle && customized && <span className="skelly-avatar-title" data-testid="text-avatar-title">{settings.title}</span>}
    </span>
  );
}
