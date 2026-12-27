/** Code by role. Shiki names a custom property for each kind of token; these say which role it is. */
export const CODE = [
  '[--shiki-foreground:var(--ds-text-primary)] [--shiki-token-parameter:var(--ds-text-primary)]',
  '[--shiki-token-keyword:var(--ds-syntax-keyword)] [--shiki-token-constant:var(--ds-syntax-constant)]',
  '[--shiki-token-string:var(--ds-syntax-string)] [--shiki-token-string-expression:var(--ds-syntax-string)]',
  '[--shiki-token-function:var(--ds-syntax-function)] [--shiki-token-type:var(--ds-syntax-type)]',
  '[--shiki-token-comment:var(--ds-syntax-comment)] [--shiki-token-punctuation:var(--ds-syntax-punctuation)]',
  '[--shiki-token-link:var(--ds-accent-primary)]',
  '[--shiki-token-inserted:var(--ds-delta-added)] [--shiki-token-deleted:var(--ds-delta-removed)]',
];
