import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useForm } from "react-hook-form";
import { X } from "lucide-react";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import type { LockerSettings } from "./SkellyAvatar";
import { SkellyAvatar } from "./SkellyAvatar";
import "./locker.css";

export type { LockerSettings } from "./SkellyAvatar";

type SkellyLockerProps = {
  open: boolean;
  initialValues: LockerSettings;
  onClose: () => void;
  onSave: (values: LockerSettings) => Promise<boolean>;
};

const poses: LockerSettings["avatarPose"][] = ["welcome", "thinking", "correct", "wrong", "loading", "results"];
const colors: { name: LockerSettings["glowColor"]; hex: string }[] = [
  { name: "magenta", hex: "#FF2E88" },
  { name: "cyan", hex: "#2EE6D6" },
  { name: "gold", hex: "#F5C542" },
  { name: "purple", hex: "#9B5CFF" },
  { name: "green", hex: "#3DDC84" },
];
const badges: LockerSettings["badgeShape"][] = ["circle", "hexagon", "pixel"];
const titles: LockerSettings["title"][] = [
  "Loot Hunter", "Vault Keeper", "Anime Sage", "Pixel Knight",
  "Combo Master", "Side Quester", "Night Raider", "Treasure Goblin",
];
const defaultSettings: LockerSettings = {
  displayName: "",
  avatarPose: "welcome",
  glowColor: "magenta",
  badgeShape: "circle",
  title: "Loot Hunter",
};

export function SkellyLocker({ open, initialValues, onClose, onSave }: SkellyLockerProps) {
  const form = useForm<{ displayName: string }>({
    defaultValues: { displayName: initialValues.displayName ?? "" },
    mode: "onChange",
  });
  const resetForm = form.reset;
  const [settings, setSettings] = useState<LockerSettings>({ ...defaultSettings, ...initialValues });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const next = { ...defaultSettings, ...initialValues };
    setSettings(next);
    resetForm({ displayName: next.displayName });
    setError("");
  }, [open, initialValues, resetForm]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, saving]);

  if (!open) return null;

  const updateSetting = <K extends keyof LockerSettings>(key: K, value: LockerSettings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }));
    setError("");
  };

  const submit = form.handleSubmit(async ({ displayName }) => {
    if (saving) return;
    setSaving(true);
    setError("");
    const values = { ...settings, displayName: displayName.trim() };
    setSettings(values);
    try {
      const saved = await onSave(values);
      if (saved) onClose();
      else setError("We couldn’t save your locker just yet. Your choices are still here—please try again.");
    } catch {
      setError("We couldn’t save your locker just yet. Your choices are still here—please try again.");
    } finally {
      setSaving(false);
    }
  });

  const previewSettings = { ...settings, displayName: form.watch("displayName") ?? "" };
  const fallbackInitial = (previewSettings.displayName.trim().slice(0, 1) || "L").toUpperCase();

  return (
    <div
      className="locker-overlay"
      role="presentation"
      data-testid="overlay-skelly-locker"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className="locker-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="locker-title"
        data-testid="dialog-skelly-locker"
      >
        <button className="locker-close" type="button" aria-label="Close Skelly Locker" data-testid="button-close-skelly-locker" onClick={onClose} disabled={saving}>
          <X size={18} />
        </button>

        <aside className="locker-preview-panel" aria-label="Live profile preview">
          <div className="locker-preview-topline"><span className="locker-live-dot" /> LIVE PLAYER CARD</div>
          <div className="locker-preview-stage" data-testid="preview-skelly-stage" style={{ "--avatar-glow": colors.find((color) => color.name === settings.glowColor)?.hex ?? "#FF2E88" } as CSSProperties}>
            <span className="locker-orbit locker-orbit-one" />
            <span className="locker-orbit locker-orbit-two" />
            <SkellyAvatar
              settings={previewSettings}
              customized
              fallbackInitial={fallbackInitial}
              size={220}
              testId="img-locker-preview"
            />
          </div>
          <div className="locker-preview-identity">
            <SkellyAvatar
              settings={previewSettings}
              customized
              fallbackInitial={fallbackInitial}
              size={72}
              testId="img-locker-player-card"
            />
            <div className="locker-preview-copy">
              <strong data-testid="text-locker-preview-name">{previewSettings.displayName.trim() || "Your player name"}</strong>
              <span data-testid="text-locker-preview-title">{settings.title}</span>
            </div>
          </div>
          <span className="locker-preview-coordinate">LL / PROFILE CUSTOMIZER</span>
        </aside>

        <div className="locker-workspace">
          <header className="locker-heading">
            <span className="locker-kicker">PLAYER ID / 01</span>
            <h2 id="locker-title">Skelly <em>Locker</em></h2>
            <p>Make your corner of the loot lab yours.</p>
          </header>

          <Form {...form}>
            <form className="locker-form" onSubmit={submit} noValidate>
              <div className="locker-controls-scroll">
                <FormField
                  control={form.control}
                  name="displayName"
                  rules={{
                    maxLength: { value: 20, message: "Keep your player name to 20 characters." },
                  }}
                  render={({ field, fieldState }) => (
                    <FormItem className="locker-name-field">
                      <div className="locker-label-row">
                        <FormLabel htmlFor="locker-display-name">DISPLAY NAME</FormLabel>
                        <span className="locker-counter" data-testid="text-name-character-count">{field.value.length}/20</span>
                      </div>
                      <FormControl>
                        <input
                          {...field}
                          id="locker-display-name"
                          className="locker-name-input"
                          maxLength={20}
                          autoComplete="nickname"
                          placeholder="Choose your player name"
                          data-testid="input-locker-display-name"
                          aria-invalid={fieldState.invalid}
                          aria-describedby={fieldState.error ? "locker-name-error" : undefined}
                          onChange={(event) => {
                            field.onChange(event);
                            setError("");
                          }}
                        />
                      </FormControl>
                      {fieldState.error && <span id="locker-name-error" className="locker-field-error" role="alert">{fieldState.error.message}</span>}
                    </FormItem>
                  )}
                />

                <fieldset className="locker-section">
                  <legend><span>01</span> CHOOSE YOUR POSE</legend>
                  <div className="locker-pose-grid" role="group" aria-label="Skelly pose">
                    {poses.map((pose) => (
                      <button
                        key={pose}
                        className={`locker-pose-option${settings.avatarPose === pose ? " is-selected" : ""}`}
                        type="button"
                        aria-label={`Choose ${pose} pose`}
                        aria-pressed={settings.avatarPose === pose}
                        data-testid={`button-pose-${pose}`}
                        onClick={() => updateSetting("avatarPose", pose)}
                      >
                        <span className="locker-pose-thumb"><img src={`/images/mascot/skelly-${pose}.png`} alt="" /></span>
                        <span>{pose}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="locker-section locker-title-section">
                  <legend><span>02</span> PICK YOUR TITLE</legend>
                  <div className="locker-title-options" role="group" aria-label="Player title">
                    {titles.map((title) => (
                      <button
                        key={title}
                        className={`locker-title-option${settings.title === title ? " is-selected" : ""}`}
                        type="button"
                        aria-pressed={settings.title === title}
                        data-testid={`button-title-${title.toLowerCase().replaceAll(" ", "-")}`}
                        onClick={() => updateSetting("title", title)}
                      >
                        {title}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="locker-section locker-inline-section">
                  <legend><span>03</span> GLOW COLOR</legend>
                  <div className="locker-glow-options" role="group" aria-label="Avatar glow color">
                    {colors.map((color) => (
                      <button
                        key={color.name}
                        className={`locker-glow-option${settings.glowColor === color.name ? " is-selected" : ""}`}
                        type="button"
                        aria-label={`Choose ${color.name} glow`}
                        aria-pressed={settings.glowColor === color.name}
                        data-testid={`button-glow-${color.name}`}
                        onClick={() => updateSetting("glowColor", color.name)}
                        style={{ "--swatch-color": color.hex } as CSSProperties}
                      >
                        <span />
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="locker-section locker-inline-section locker-badge-section">
                  <legend><span>04</span> BADGE SHAPE</legend>
                  <div className="locker-badge-options" role="group" aria-label="Avatar badge shape">
                    {badges.map((badge) => (
                      <button
                        key={badge}
                        className={`locker-badge-option${settings.badgeShape === badge ? " is-selected" : ""}`}
                        type="button"
                        aria-pressed={settings.badgeShape === badge}
                        data-testid={`button-badge-${badge}`}
                        onClick={() => updateSetting("badgeShape", badge)}
                      >
                        <span className="locker-badge-face" aria-hidden="true">
                          <SkellyAvatar
                            settings={{ ...previewSettings, badgeShape: badge }}
                            customized
                            fallbackInitial={fallbackInitial}
                            size={40}
                            testId={`img-locker-badge-${badge}`}
                          />
                        </span>
                        <span>{badge}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>

              <footer className="locker-footer">
                <div className="locker-footer-message" aria-live="polite">
                  {error ? <span className="locker-save-error" role="alert" data-testid="status-locker-save-error">{error}</span> : <span>Changes save to your player profile.</span>}
                </div>
                <button className="locker-save-button" type="submit" disabled={saving} data-testid="button-save-skelly-locker">
                  {saving ? <><span className="locker-save-dot" /> SAVING...</> : "Save"}
                </button>
              </footer>
            </form>
          </Form>
        </div>
      </section>
    </div>
  );
}
