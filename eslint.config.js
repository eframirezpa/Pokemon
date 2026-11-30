import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'public']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // Regla pensada para el React Compiler, que este proyecto no usa. Marca
      // como error el patrón normal de "al cambiar X, pido los datos y pongo
      // cargando": decenas de efectos correctos. Apagada a propósito
      // (2026-11-29); el resto de reglas de hooks sigue activo y en cero.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  // Archivos que corren en Node, no en el navegador
  {
    files: ['vite.config.js', 'eslint.config.js', 'test/**/*.js'],
    languageOptions: { globals: globals.node },
  },
])
