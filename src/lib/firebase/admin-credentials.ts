/**
 * Which credential does server-side Firebase/Google code use?
 *
 * - Production (Cloud Run): Application Default Credentials, i.e. the runtime
 *   service account of the Cloud Run service. No JSON key.
 * - Local dev: FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY when both are set;
 *   otherwise also ADC (`gcloud auth application-default login`).
 *
 * On Cloud Run (K_SERVICE is set) a leftover key env is ignored on purpose:
 * the service-account keys were revoked, and a dead key would make every
 * Admin SDK call fail.
 */

export interface EnvServiceAccount {
  projectId?: string;
  clientEmail: string;
  privateKey: string;
}

let warnedIgnoredKey = false;

export function isCloudRun(): boolean {
  return Boolean(process.env.K_SERVICE);
}

function normalizePrivateKey(raw: string): string {
  let key = raw;
  // Remove surrounding quotes if present (common in Docker/.env files)
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1);
  }
  // Replace literal \n sequences with real newlines
  return key.replace(/\\n/g, '\n');
}

/**
 * The service account from env, for local dev only. Returns null when the
 * env is incomplete or when running on Cloud Run; callers then use ADC.
 */
export function getServiceAccountFromEnv(): EnvServiceAccount | null {
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const rawKey = process.env.FIREBASE_PRIVATE_KEY;
  if (!clientEmail || !rawKey) return null;

  if (isCloudRun()) {
    if (!warnedIgnoredKey) {
      warnedIgnoredKey = true;
      console.warn(
        'Firebase Admin: FIREBASE_PRIVATE_KEY is set but ignored on Cloud Run; using the runtime service account (ADC). Remove the env var from the service.'
      );
    }
    return null;
  }

  return {
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail,
    privateKey: normalizePrivateKey(rawKey),
  };
}
