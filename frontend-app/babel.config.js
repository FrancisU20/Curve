module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      [
        'module-resolver',
        {
          root: ['.'],
          alias: {
            '@': './src',
            '@/theme':        './src/theme',
            '@/types':        './src/types',
            '@/services':     './src/services',
            '@/stores':       './src/stores',
            '@/components':   './src/components',
            '@/constants':    './src/constants',
          },
          extensions: ['.ts', '.tsx', '.js', '.jsx'],
        },
      ],
    ],
  };
};
