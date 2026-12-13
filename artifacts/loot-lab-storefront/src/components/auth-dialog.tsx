import { useEffect, useState, type MouseEvent } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { X } from "lucide-react";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { supabase } from "../lib/supabase";
import "./auth.css";

export type AuthMode = "login" | "signup";

export type AuthSuccess = {
  mode: AuthMode;
  displayName: string;
  userId: string;
  needsEmailConfirmation: boolean;
};

type AuthDialogProps = {
  open: boolean;
  mode: AuthMode;
  initialDisplayName: string;
  onClose: () => void;
  onModeChange: (mode: AuthMode) => void;
  onSuccess: (result: AuthSuccess) => void;
};

const authFormSchema = z.object({
  displayName: z.string(),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

type AuthFormValues = z.infer<typeof authFormSchema>;

function friendlyAuthError(error: unknown) {
  const authError = error as { code?: string; message?: string; name?: string };
  const message = authError?.message?.toLowerCase() ?? "";

  if (
    authError?.code === "invalid_credentials" ||
    message.includes("invalid login credentials") ||
    message.includes("invalid email or password")
  ) {
    return "Wrong email or password.";
  }
  if (
    authError?.code === "user_already_exists" ||
    message.includes("already registered") ||
    message.includes("already exists")
  ) {
    return "This email is already registered. Try logging in instead.";
  }
  if (
    authError?.code === "weak_password" ||
    message.includes("password should be at least") ||
    message.includes("password is too short")
  ) {
    return "Password must be at least 6 characters.";
  }
  if (
    authError?.name === "AuthRetryableFetchError" ||
    message.includes("network") ||
    message.includes("fetch") ||
    message.includes("connection") ||
    message.includes("timeout")
  ) {
    return "Connection problem. Check your internet and try again.";
  }
  return "We couldn't complete that request. Please try again.";
}

export function AuthDialog({
  open,
  mode,
  initialDisplayName,
  onClose,
  onModeChange,
  onSuccess,
}: AuthDialogProps) {
  const [authError, setAuthError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const form = useForm<AuthFormValues>({
    resolver: zodResolver(authFormSchema),
    defaultValues: { displayName: initialDisplayName, email: "", password: "" },
  });
  const { reset } = form;

  useEffect(() => {
    if (!open) return;
    reset({ displayName: initialDisplayName, email: "", password: "" });
    setAuthError("");
    setIsSubmitting(false);
  }, [initialDisplayName, mode, open, reset]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, open]);

  async function submit(values: AuthFormValues) {
    setAuthError("");
    if (mode === "signup" && !values.displayName.trim()) {
      form.setError("displayName", { message: "Enter your display name." });
      return;
    }
    if (mode === "signup" && values.password.length < 6) {
      form.setError("password", { message: "Password must be at least 6 characters." });
      return;
    }
    if (!supabase) {
      setAuthError("Connection problem. Check your Supabase settings and try again.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: values.email.trim(),
          password: values.password,
          options: {
            data: { display_name: values.displayName.trim() },
          },
        });
        if (error) throw error;
        if (!data.user) throw new Error("Signup did not return a user.");

        onSuccess({
          mode,
          displayName: values.displayName.trim(),
          userId: data.user.id,
          needsEmailConfirmation: !data.session,
        });
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: values.email.trim(),
        password: values.password,
      });
      if (error) throw error;
      onSuccess({
        mode,
        displayName:
          String(data.user.user_metadata?.display_name ?? "").trim() ||
          data.user.email ||
          values.email.trim(),
        userId: data.user.id,
        needsEmailConfirmation: false,
      });
    } catch (error) {
      setAuthError(friendlyAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  function switchMode(nextMode: AuthMode) {
    setAuthError("");
    onModeChange(nextMode);
  }

  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  if (!open) return null;

  return (
    <div className="overlay auth-overlay" role="presentation" onMouseDown={handleBackdropClick}>
      <section
        className="auth-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        data-testid="dialog-auth"
      >
        <button
          className="close-btn auth-close"
          type="button"
          aria-label="Close account window"
          data-testid="button-close-auth"
          onClick={onClose}
        >
          <X size={19} />
        </button>

        <div className="auth-mascot">
          <img src="/images/mascot/skelly-welcome.png" alt="Skelly welcomes you to LOOT LAB" />
          <span>YOUR NEXT QUEST STARTS HERE</span>
        </div>

        <div className="auth-content">
          <div className="auth-tabs" role="tablist" aria-label="Account access">
            <button
              className={mode === "login" ? "active" : ""}
              id="auth-tab-login"
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              data-testid="tab-auth-login"
              onClick={() => switchMode("login")}
            >
              Log in
            </button>
            <button
              className={mode === "signup" ? "active" : ""}
              id="auth-tab-signup"
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              data-testid="tab-auth-signup"
              onClick={() => switchMode("signup")}
            >
              Sign up
            </button>
          </div>

          <span className="kicker">LOOT LAB / ACCOUNT ACCESS</span>
          <h2 id="auth-title">{mode === "login" ? "Enter the vault" : "Join the guild"}</h2>
          <p className="auth-intro">
            {mode === "login"
              ? "Your saved favorites are waiting."
              : "Create an account for your next visit."}
          </p>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(submit)} noValidate>
              {mode === "signup" && (
                <FormField
                  control={form.control}
                  name="displayName"
                  render={({ field }) => (
                    <FormItem className="auth-field">
                      <FormLabel>Display name</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          autoComplete="name"
                          placeholder="What should we call you?"
                          data-testid="input-auth-display-name"
                        />
                      </FormControl>
                      <FormMessage className="auth-field-message" />
                    </FormItem>
                  )}
                />
              )}

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="auth-field">
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        data-testid="input-auth-email"
                      />
                    </FormControl>
                    <FormMessage className="auth-field-message" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem className="auth-field">
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="password"
                        autoComplete={mode === "login" ? "current-password" : "new-password"}
                        minLength={mode === "signup" ? 6 : undefined}
                        placeholder={mode === "signup" ? "At least 6 characters" : "Your password"}
                        data-testid="input-auth-password"
                      />
                    </FormControl>
                    <FormMessage className="auth-field-message" />
                  </FormItem>
                )}
              />

              {authError && <p className="auth-error" role="alert" data-testid="text-auth-error">{authError}</p>}
              <button
                className="auth-submit"
                type="submit"
                disabled={isSubmitting}
                data-testid="button-auth-submit"
              >
                {isSubmitting
                  ? mode === "login"
                    ? "Opening the vault…"
                    : "Joining the guild…"
                  : mode === "login"
                    ? "Log in"
                    : "Create account"}
              </button>
            </form>
          </Form>

          {mode === "signup" && (
            <p className="auth-footnote">Shopping and checkout never require an account.</p>
          )}
        </div>
      </section>
    </div>
  );
}
