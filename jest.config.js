/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: "node",
  testRegex: "src/.*\\.spec\\.ts$",
  transform: {
    "^.+\\.ts$": ["ts-jest", { tsconfig: { module: "commonjs", isolatedModules: true } }],
  },
};
