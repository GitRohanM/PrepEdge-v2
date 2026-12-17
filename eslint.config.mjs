import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';

const eslintConfig = [
  {
    ignores: ['.next/**', 'build/**', 'coverage/**', 'node_modules/**', 'out/**', 'scratch/**'],
  },
  ...nextCoreWebVitals,
  {
    rules: {
      // Preserve the hook rules enforced by the pre-Next 16 lint setup.
      'react-hooks/immutability': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
];

export default eslintConfig;
