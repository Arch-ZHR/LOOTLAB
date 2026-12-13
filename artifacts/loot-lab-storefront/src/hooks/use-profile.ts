import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

export type AvatarPose = "welcome" | "thinking" | "correct" | "wrong" | "loading" | "results";
export type GlowColor = "magenta" | "cyan" | "gold" | "purple" | "green";
export type BadgeShape = "circle" | "hexagon" | "pixel";

export type ProfileSettings = {
  displayName: string;
  avatarPose: AvatarPose;
  glowColor: GlowColor;
  badgeShape: BadgeShape;
  title: string;
};

export type ProfileRecord = ProfileSettings & {
  id: string;
  checkoutName: string | null;
  checkoutPhone: string | null;
  checkoutArea: string | null;
  checkoutDelivery: string | null;
};

export const DEFAULT_PROFILE_SETTINGS: ProfileSettings = {
  displayName: "",
  avatarPose: "welcome",
  glowColor: "magenta",
  badgeShape: "circle",
  title: "Loot Hunter",
};

function toProfileRecord(row: Record<string, unknown>, id: string, fallbackName: string): ProfileRecord {
  return {
    id,
    displayName: typeof row.display_name === "string" ? row.display_name : fallbackName,
    avatarPose: (row.avatar_pose as AvatarPose) || DEFAULT_PROFILE_SETTINGS.avatarPose,
    glowColor: (row.glow_color as GlowColor) || DEFAULT_PROFILE_SETTINGS.glowColor,
    badgeShape: (row.badge_shape as BadgeShape) || DEFAULT_PROFILE_SETTINGS.badgeShape,
    title: typeof row.title === "string" && row.title ? row.title : DEFAULT_PROFILE_SETTINGS.title,
    checkoutName: typeof row.checkout_name === "string" ? row.checkout_name : null,
    checkoutPhone: typeof row.checkout_phone === "string" ? row.checkout_phone : null,
    checkoutArea: typeof row.checkout_area === "string" ? row.checkout_area : null,
    checkoutDelivery: typeof row.checkout_delivery === "string" ? row.checkout_delivery : null,
  };
}

export function useProfile(user: User | null, isAuthReady: boolean) {
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  const fallbackName =
    String(user?.user_metadata?.display_name ?? "").trim() || user?.email || "";

  useEffect(() => {
    let cancelled = false;

    if (!isAuthReady) return;
    if (!user || !supabase) {
      setProfile(null);
      setIsProfileLoading(false);
      return;
    }

    setProfile(null);
    setIsProfileLoading(true);

    async function loadProfile() {
      // Read only this signed-in user's profile; the database's RLS policy rejects other IDs.
      const { data, error } = await supabase!
        .from("profiles")
        .select("id, display_name, avatar_pose, glow_color, badge_shape, title, checkout_name, checkout_phone, checkout_area, checkout_delivery")
        .eq("id", user!.id)
        .maybeSingle();

      if (cancelled) return;
      if (error) {
        console.error("[Supabase profile read error]", error);
      }
      if (data) {
        setProfile(toProfileRecord(data as Record<string, unknown>, user!.id, fallbackName));
      } else {
        setProfile({
          id: user!.id,
          ...DEFAULT_PROFILE_SETTINGS,
          displayName: fallbackName,
          checkoutName: null,
          checkoutPhone: null,
          checkoutArea: null,
          checkoutDelivery: null,
        });
        if (!error) {
          console.error("[Supabase profile read error] No profile row exists for the signed-in user.");
        }
      }
      setIsProfileLoading(false);
    }

    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, [fallbackName, isAuthReady, user?.id]);

  return { profile, setProfile, isProfileLoading };
}
