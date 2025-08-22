const requiredEnvVars = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_KEY',
  'JWT_SECRET'
];

// Check for required environment variables (non-fatal in development)
requiredEnvVars.forEach(varName => {
  if (!process.env[varName]) {
    const message = `Missing required environment variable: ${varName}`;
    if (process.env.NODE_ENV === 'development' || process.env.CI === 'true') {
      console.warn(message);
    } else {
      console.error(message);
      process.exit(1);
    }
  }
});

module.exports = {
  supabase: {
    url: process.env.SUPABASE_URL,
    anonKey: process.env.SUPABASE_ANON_KEY,
    serviceKey: process.env.SUPABASE_SERVICE_KEY
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  },
  server: {
    port: process.env.PORT || 5000,
    env: process.env.NODE_ENV || 'development'
  },
  client: {
    url: process.env.FRONTEND_URL || 'http://localhost:3000'
  }
};