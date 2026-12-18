// @ts-check
const eslint = require('@eslint/js')
const tseslint = require('typescript-eslint')
const angular = require('angular-eslint')
const rudiPlugin = require('./eslint-plugin-rudi')

module.exports = tseslint.config(
  {
    ignores: ['dist/**', '.angular/**', 'node_modules/**', 'coverage/**'],
  },
  {
    files: ['**/*.ts'],
    extends: [eslint.configs.recommended, ...tseslint.configs.recommended, ...angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'app',
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'app',
          style: 'kebab-case',
        },
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility],
    plugins: { rudi: rudiPlugin },
    rules: {
      '@angular-eslint/template/banana-in-box': 'error',
      '@angular-eslint/template/no-negated-async': 'error',

      // ── Règles d'accessibilité RGAA ──────────────────────────────────
      // Images : alt obligatoire (RGAA 1.1.1)
      '@angular-eslint/template/alt-text': 'error',
      // Éléments interactifs : contenu accessible (RGAA 11.1, 11.2)
      '@angular-eslint/template/elements-content': 'error',
      // Liens : intitulé explicite (RGAA 6.1)
      '@angular-eslint/template/valid-aria': 'error',
      // Rôles ARIA valides (RGAA 7.1)
      '@angular-eslint/template/role-has-required-aria': 'error',
      // Labels de formulaires (RGAA 11.1)
      '@angular-eslint/template/label-has-associated-control': 'error',
      // Pas de tabindex positif (RGAA 12.8)
      '@angular-eslint/template/no-positive-tabindex': 'error',
      // Interactivité clavier : pas de gestionnaire de clic sans clavier (RGAA 7.1, 12.13)
      '@angular-eslint/template/click-events-have-key-events': 'error',
      '@angular-eslint/template/mouse-events-have-key-events': 'error',
      // Éléments interactifs accessibles au focus (RGAA 12.13)
      '@angular-eslint/template/interactive-supports-focus': 'error',
      // Structure : pas d'éléments dupliqués (RGAA 8.2)
      '@angular-eslint/template/no-duplicate-attributes': 'error',
      // Table : en-têtes accessibles (RGAA 5.7)
      '@angular-eslint/template/table-scope': 'error',
      // Autocomplétion sur les champs utilisateur (RGAA 11.13)
      '@angular-eslint/template/no-autofocus': 'warn',
      // Icônes : aria-hidden="true" (décoratif) ou aria-label (informatif) (RGAA 1.1)
      'rudi/mat-icon-requires-aria': 'warn',
    },
  },
)
