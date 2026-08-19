import * as Crypto from 'expo-crypto';
import * as Contacts from 'expo-contacts';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import { fetchDirectoryProfiles } from '@/services/directory';
import type { Profile } from '@/types/database';

export type SuggestedPerson = Profile & {
  reason: string;
  score: number;
};

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/** Keep digits only; drop leading country-code ambiguity by also hashing last-10 digits. */
function normalizePhoneVariants(phone: string): string[] {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return [];
  const variants = new Set<string>([digits]);
  if (digits.length > 10) variants.add(digits.slice(-10));
  return [...variants];
}

export async function sha256Hex(value: string) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);
}

export async function hashContactValue(kind: 'email' | 'phone', value: string) {
  if (kind === 'email') return sha256Hex(normalizeEmail(value));
  return sha256Hex(value);
}

/** Sync own email/phone hashes so others can discover you via contacts. */
export async function syncOwnContactHashes(userId: string, email?: string | null, phone?: string | null) {
  const updates: { email_hash?: string | null; phone_hash?: string | null; phone?: string | null } = {};
  if (email) updates.email_hash = await hashContactValue('email', email);
  if (phone !== undefined) {
    const cleaned = phone?.trim() || null;
    updates.phone = cleaned;
    if (cleaned) {
      const variants = normalizePhoneVariants(cleaned);
      updates.phone_hash = variants.length ? await hashContactValue('phone', variants[0]) : null;
    } else {
      updates.phone_hash = null;
    }
  }
  if (!Object.keys(updates).length) return;
  const { error } = await supabase.from('profiles').update(updates).eq('id', userId);
  if (error) throw error;
}

export async function fetchSuggestedPeople(limit = 30): Promise<SuggestedPerson[]> {
  const { data, error } = await supabase.rpc('suggest_people', { p_limit: limit });
  if (error) throw error;
  const rows = (data ?? []) as SuggestedPerson[];
  if (!rows.length) return [];
  const profiles = await fetchDirectoryProfiles(rows.map((r) => r.id));
  const schoolMap = new Map(profiles.map((p) => [p.id, p.schools]));
  return rows.map((r) => ({ ...r, schools: schoolMap.get(r.id) ?? null }));
}

export async function matchContactsFromDevice(): Promise<{
  matches: SuggestedPerson[];
  scanned: number;
  permissionDenied: boolean;
}> {
  if (Platform.OS === 'web') {
    return { matches: [], scanned: 0, permissionDenied: true };
  }
  const { status } = await Contacts.requestPermissionsAsync();
  if (status !== 'granted') {
    return { matches: [], scanned: 0, permissionDenied: true };
  }

  const { data } = await Contacts.getContactsAsync({
    fields: [Contacts.Fields.Emails, Contacts.Fields.PhoneNumbers],
  });

  const hashes = new Set<string>();
  for (const c of data) {
    for (const e of c.emails ?? []) {
      if (e.email) hashes.add(await hashContactValue('email', e.email));
    }
    for (const p of c.phoneNumbers ?? []) {
      if (!p.number) continue;
      for (const variant of normalizePhoneVariants(p.number)) {
        hashes.add(await hashContactValue('phone', variant));
      }
    }
  }

  const list = [...hashes];
  if (!list.length) return { matches: [], scanned: data.length, permissionDenied: false };

  // Chunk RPC calls to avoid oversized payloads
  const matches: SuggestedPerson[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < list.length; i += 200) {
    const chunk = list.slice(i, i + 200);
    const { data: rows, error } = await supabase.rpc('match_contact_hashes', { p_hashes: chunk });
    if (error) throw error;
    for (const row of (rows ?? []) as SuggestedPerson[]) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      matches.push(row);
    }
  }

  return { matches, scanned: data.length, permissionDenied: false };
}
