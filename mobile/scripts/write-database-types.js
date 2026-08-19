const fs = require('node:fs');

const [, , inputPath, outputPath] = process.argv;
if (!inputPath || !outputPath) {
  throw new Error('Usage: node write-database-types.js <response.json> <output.ts>');
}

const response = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
if (typeof response.types !== 'string' || !response.types.includes('export type Database')) {
  throw new Error('Input does not contain generated Supabase TypeScript types');
}

const aliases = `

/** Convenience aliases used by the app while migrations catch up. */
export type Profile = Tables<'profiles'> & {
  schools?: Tables<'schools'> | null
}
export type ProfileUpdate = TablesUpdate<'profiles'>
export type School = Tables<'schools'>
export type Community = Tables<'communities'> & {
  schools?: Tables<'schools'> | null
}
export type CommunityUpdate = TablesUpdate<'communities'>
`;

const header =
  '// Generated from the connected Supabase project on 2026-08-16 after Phase 7.\n' +
  '// Regenerate after every database migration; do not edit the generated body manually.\n\n';

fs.writeFileSync(outputPath, header + response.types.trim() + aliases, 'utf8');
