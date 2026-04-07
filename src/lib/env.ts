const siteUrlFallback = "http://localhost:3000";

export const env = {
  appName: "Fairway Friends",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? siteUrlFallback,
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  resendFromEmail:
    process.env.RESEND_FROM_EMAIL ?? "Fairway Friends <onboarding@resend.dev>",
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID ?? "",
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN ?? "",
  twilioPhoneNumber: process.env.TWILIO_PHONE_NUMBER ?? "",
};

export const isSupabaseConfigured = Boolean(
  env.supabaseUrl && env.supabaseAnonKey,
);

export const isSupabaseAdminConfigured = Boolean(
  isSupabaseConfigured && env.supabaseServiceRoleKey,
);

export const isEmailConfigured = Boolean(
  env.resendApiKey && env.resendFromEmail,
);

export const isSmsConfigured = Boolean(
  env.twilioAccountSid && env.twilioAuthToken && env.twilioPhoneNumber,
);

export const isDemoMode = !isSupabaseConfigured;

