import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'python_ai4s/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
