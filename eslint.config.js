import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', '.build-outputs/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
