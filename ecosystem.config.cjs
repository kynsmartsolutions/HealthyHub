module.exports = {
  apps: [
    {
      name: "healthyhub",
      script: "npm",
      args: "run preview -- --port 4173 --host 0.0.0.0",
      cwd: __dirname,
      autorestart: true,
      max_restarts: 10,
      restart_delay: 2000,
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
