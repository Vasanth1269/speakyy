import { createClient } from "@supabase/supabase-js";

function requireEnvironmentVariable(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

const supabaseUrl = requireEnvironmentVariable("SUPABASE_URL");
const serviceRoleKey = requireEnvironmentVariable("SUPABASE_SERVICE_ROLE_KEY");

const commonClientOptions = {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
};

export const supabaseAuth = createClient(
  supabaseUrl,
  serviceRoleKey,
  commonClientOptions,
);

export const supabaseAdmin = createClient(
  supabaseUrl,
  serviceRoleKey,
  commonClientOptions,
);

export async function verifySupabaseConnection(): Promise<void> {
  const { error } = await supabaseAdmin.auth.admin.listUsers({
    page: 1,
    perPage: 1,
  });

  if (error) {
    throw new Error("Supabase connection verification failed");
  }
}