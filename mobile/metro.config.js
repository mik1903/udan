const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

config.resolver.blockList = [
  /.*\/\.git\/.*/,
  /.*\/backend\/.*/,
  /.*\/android-listener\/.*/,
];

module.exports = config;
