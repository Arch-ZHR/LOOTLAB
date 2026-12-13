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
};

const glowMap: Record<LockerSettings["glowColor"], string> = {
  magenta: "#FF2E88",
  cyan: "#2EE6D6",
  gold: "#F5C542",
  purple: "#9B5CFF",
  green: "#3DDC84",
};

export function SkellyAvatar({ settings, customized, fallbackInitial, showTitle = false }: SkellyAvatarProps) {
  const glow = glowMap[settings.glowColor];
  return (
    <span className={`skelly-avatar-wrap${showTitle ? " has-title" : ""}`} data-testid="skelly-avatar">
      <span
        className={`skelly-avatar-badge skelly-avatar-${settings.badgeShape}${customized ? " is-customized" : " is-fallback"}`}
        style={{ "--avatar-glow": glow } as CSSProperties}
        data-testid="img-profile-avatar"
        aria-label={customized ? `${settings.displayName || "Player"} avatar, ${settings.title}` : `${fallbackInitial} profile avatar`}
        role="img"
      >
        {customized ? (
          <img
            className="skelly-avatar-crop"
            src={`/images/mascot/skelly-${settings.avatarPose}.png`}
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
