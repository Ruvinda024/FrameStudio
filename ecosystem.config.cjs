module.exports = {
  apps: [
    {
      name: 'framestudio-api',
      cwd: './server',
      script: 'src/server.js',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '512M',
      env_production: {
        NODE_ENV: 'production',
      },
      time: true,
    },
    {
      name: 'framestudio-email-worker',
      cwd: './server',
      script: 'src/workers/email.worker.js',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '256M',
      env_production: {
        NODE_ENV: 'production',
      },
      time: true,
    },
  ],
};
