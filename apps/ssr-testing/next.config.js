module.exports = {
  experimental: {
    externalDir: true,
    // Package source imports TypeScript siblings by their runtime `.js`
    // extension. Switch back to turbopack once it has a built-in way of
    // handling this.
    // https://github.com/vercel/next.js/pull/95426
    extensionAlias: {
      '.js': ['.ts', '.tsx', '.js'],
    },
  },
  typescript: {
    ignoreBuildErrors: true,
  },
};
