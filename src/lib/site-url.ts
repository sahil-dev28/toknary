export interface SiteEnv {
  readonly SITE_URL?: string;
  /** Set by Vercel: the production domain, without https://. */
  readonly VERCEL_PROJECT_PRODUCTION_URL?: string;
}

/**
 * Where the app lives, for links in emails and previews. Never taken from the
 * request: a forged Host header would otherwise end up in our emails.
 */
export function siteUrl(env: SiteEnv): URL {
  if (env.SITE_URL) return new URL(env.SITE_URL);
  if (env.VERCEL_PROJECT_PRODUCTION_URL) {
    return new URL(`https://${env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }
  return new URL("http://localhost:3000");
}

export const SITE_URL = siteUrl({
  SITE_URL: process.env.SITE_URL,
  VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
});
