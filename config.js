// Scott Hub (formerly Scott Free): app-wide settings.
// Only the Supabase URL and anon key may ever go here. Never add other secrets:
// this repo is public.

export const CONFIG = {
  appName: 'Scott Hub',
  ownerName: 'Scott',
  timezone: 'Europe/London',
  locale: 'en-GB',
  currency: 'GBP',

  // Screens narrower than this (in CSS pixels) use the phone layout.
  phoneBreakpoint: 768,

  // Filled in during Supabase setup (see docs/SUPABASE-SETUP.md).
  supabaseUrl: 'https://fkcnfgevtwemgokrjxrk.supabase.co',
  supabaseAnonKey: 'sb_publishable_Br7GyAuvgd0h8Mcud82-RA_RoEcKBO4',

  // Google OAuth client ID for the Photos Picker (see docs/GOOGLE-PHOTOS-SETUP.md).
  // A client ID is public by design and safe to commit. Never add a client secret.
  googleClientId: '105358466663-epc4bgnhpmatq0c8a347lmgq2d43cmjt.apps.googleusercontent.com',

  // Spotify app client ID for morning music (see docs/SPOTIFY-SETUP.md). Public, safe to commit.
  spotifyClientId: '102353d5634b48e6800a17334780abca',

  // Web Push public (VAPID) key for the check-in reminder. Public by design and
  // safe to commit. The private key lives only in the Supabase secret VAPID_PRIVATE_KEY.
  vapidPublicKey: 'BIpbtta1oS-ZC2lQT6tQaZiVLJqb8FeKBo6mbH5DcwkiGU-Dk4KQ-dj2ivDK6lA3tosZvkdJdiMDQJeLgXL0lmk',
};
