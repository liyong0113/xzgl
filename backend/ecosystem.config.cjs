module.exports = {
  apps: [
    {
      name: 'runmin-salary-api',
      script: 'src/app.js',
      cwd: __dirname,
      env: {
        NODE_ENV: 'production'
      }
    }
  ]
};
