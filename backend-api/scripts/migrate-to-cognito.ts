/**
 * One-shot migration: create all existing DB users in the Cognito User Pool.
 *
 * Usage:
 *   export COGNITO_USER_POOL_ID=us-east-2_XXXXXXXX
 *   export API_BASE_URL=https://api.curvexperience.com   # or http://localhost:3000
 *   npx ts-node scripts/migrate-to-cognito.ts
 *
 * What it does:
 *  1. Fetches all users from the backend API (paginated)
 *  2. For each user, calls AdminCreateUser with:
 *     - TemporaryPassword = Curve1234#
 *     - MessageAction = SUPPRESS (no welcome email)
 *     - email_verified = true
 *     - custom:role and custom:dniNumber attributes
 *  3. User status in Cognito = FORCE_CHANGE_PASSWORD
 *     → on first login they see the "Crea tu contraseña" screen
 *  4. Skips users already in Cognito (UserNotFoundException check)
 */

import {
  CognitoIdentityProviderClient,
  AdminCreateUserCommand,
  AdminGetUserCommand,
  MessageActionType,
} from '@aws-sdk/client-cognito-identity-provider';

const POOL_ID          = process.env.COGNITO_USER_POOL_ID!;
const API_BASE         = process.env.API_BASE_URL ?? 'https://api.curvexperience.com';
const TEMP_PASSWORD    = 'Curve1234#';
const PAGE_SIZE        = 50;
const DELAY_MS         = 300; // throttle Cognito API calls

if (!POOL_ID) {
  console.error('❌  Set COGNITO_USER_POOL_ID env var before running');
  process.exit(1);
}

const client = new CognitoIdentityProviderClient({ region: 'us-east-2' });

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function userExistsInCognito(email: string): Promise<boolean> {
  try {
    await client.send(new AdminGetUserCommand({ UserPoolId: POOL_ID, Username: email }));
    return true;
  } catch (e: any) {
    if (e.name === 'UserNotFoundException') return false;
    throw e;
  }
}

async function createInCognito(email: string, role: string, dniNumber: string): Promise<'created' | 'skipped' | 'error'> {
  const exists = await userExistsInCognito(email);
  if (exists) return 'skipped';

  try {
    await client.send(
      new AdminCreateUserCommand({
        UserPoolId:        POOL_ID,
        Username:          email,
        TemporaryPassword: TEMP_PASSWORD,
        MessageAction:     MessageActionType.SUPPRESS,
        UserAttributes: [
          { Name: 'email',             Value: email     },
          { Name: 'email_verified',    Value: 'true'    },
          { Name: 'custom:role',       Value: role      },
          { Name: 'custom:dniNumber',  Value: dniNumber },
        ],
      }),
    );
    return 'created';
  } catch (e: any) {
    console.error(`  ✗ ${email}: ${e.message}`);
    return 'error';
  }
}

async function fetchAllUsers(): Promise<{ email: string; role: string; dniNumber: string }[]> {
  const all: { email: string; role: string; dniNumber: string }[] = [];
  let page = 1;

  while (true) {
    const url = `${API_BASE}/users?page=${page}&limit=${PAGE_SIZE}`;
    const res  = await fetch(url);
    const body = await res.json() as any;
    const data = body?.data ?? body;
    const users: any[] = data?.users ?? data ?? [];

    if (!Array.isArray(users) || users.length === 0) break;

    for (const u of users) {
      all.push({
        email:     u.email,
        role:      u.role ?? 'client',
        dniNumber: u.dniNumber ?? u.dni_number ?? '',
      });
    }

    if (!data?.pages || page >= data.pages) break;
    page++;
  }

  return all;
}

async function main() {
  console.log(`\n🚀  Curve Pilates → Cognito Migration`);
  console.log(`   Pool : ${POOL_ID}`);
  console.log(`   API  : ${API_BASE}\n`);

  const users = await fetchAllUsers();
  console.log(`📋  Found ${users.length} users in DB\n`);

  let created = 0, skipped = 0, errors = 0;

  for (let i = 0; i < users.length; i++) {
    const { email, role, dniNumber } = users[i];
    process.stdout.write(`  [${i + 1}/${users.length}] ${email} ... `);
    const result = await createInCognito(email, role, dniNumber);
    console.log(result === 'created' ? '✅ created' : result === 'skipped' ? '⏭  skipped' : '❌ error');
    if (result === 'created')  created++;
    if (result === 'skipped')  skipped++;
    if (result === 'error')    errors++;
    await sleep(DELAY_MS);
  }

  console.log(`\n✅  Migration complete`);
  console.log(`   Created : ${created}`);
  console.log(`   Skipped : ${skipped} (already existed)`);
  console.log(`   Errors  : ${errors}\n`);

  if (errors > 0) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
