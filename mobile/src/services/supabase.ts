import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

export const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  'https://ipunxeayictmbrikwcuh.supabase.co';

export const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_6susb-kpPBAYpKwSW4IFhw_mGQUE03Q';

const MAX_COMPACT_JWT_LENGTH = 8192;

/**
 * Prevents iOS CFNetwork Code=-1000 ("bad URL") header-size failures when a cached
 * JWT access_token was previously bloated with base64 images in user_metadata.
 * Marking it expired prompts Supabase auth to mint a compact token via refresh_token.
 */
function sanitizeStoredAuthSession(key: string, raw: string | null): string | null {
  if (!raw || !key.endsWith('-auth-token')) return raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.access_token === 'string' && parsed.access_token.length > MAX_COMPACT_JWT_LENGTH) {
      if (parsed.user?.user_metadata) {
        delete parsed.user.user_metadata.orgImage;
        delete parsed.user.user_metadata.profileImage;
        delete parsed.user.user_metadata.avatarUrl;
      }
      // Use 1 (truthy past epoch) so GoTrueClient's `currentSession.expires_at ? ...` check sees it as expired.
      parsed.expires_at = 1;
      parsed.expires_in = 0;
      return JSON.stringify(parsed);
    }
  } catch {
    // Non-JSON value; return as-is
  }
  return raw;
}

// Memory fallback cache in case AsyncStorage native bridge is warming up
const memoryStore: Record<string, string> = {};

const customStorage = {
  getItem: async (key: string): Promise<string | null> => {
    try {
      const val = await AsyncStorage.getItem(key);
      if (val !== null) return sanitizeStoredAuthSession(key, val);
    } catch (e) {
      // Fallback to memoryStore
    }
    return sanitizeStoredAuthSession(key, memoryStore[key] ?? null);
  },
  setItem: async (key: string, value: string): Promise<void> => {
    memoryStore[key] = value;
    try {
      await AsyncStorage.setItem(key, value);
    } catch (e) {
      // Memory store already set
    }
  },
  removeItem: async (key: string): Promise<void> => {
    delete memoryStore[key];
    try {
      await AsyncStorage.removeItem(key);
    } catch (e) {
      // Memory store already cleared
    }
  },
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: customStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export const createEphemeralClient = () => {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
};

export const getSupabaseClient = () => supabase;
