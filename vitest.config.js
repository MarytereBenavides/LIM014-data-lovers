export default {
  test: { globals: true, coverage: { include: ['src/**/*.js'], exclude: ['src/vendor/**', 'src/data/**', 'src/scene/!(pace).js'] } },
};
