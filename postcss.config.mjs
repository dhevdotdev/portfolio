// The stylesheets ship as written. Without this file Next runs postcss-preset-env, which rewrites
// the media query ranges, logical properties and font-variant rules for browsers that cannot
// render this site anyway (it relies on :has(), subgrid and svh).
const config = {
  plugins: [],
};

export default config;
