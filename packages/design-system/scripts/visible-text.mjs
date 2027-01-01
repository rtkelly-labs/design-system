/**
 * Where a source file writes words a reader will see or hear.
 *
 * A word is visible when it is drawn (text between tags) or read out (`aria-label`, `title`, `placeholder`, `alt`).
 * Those are the places a translation has to reach, so they are the places a literal is refused. What is found:
 *
 * 1. `text`: text between JSX tags, and a string or template in a `{}` between them.
 * 2. `attribute`: a literal given to an attribute a reader meets, or to a prop named like one (`emptyText`).
 * 3. `default`: a literal as the default of a parameter or binding named like one (`closeLabel = 'Close'`).
 * 4. `property`: a literal as the value of an object key named like one (`{ label: 'Go' }`).
 * 5. `sentence`: any other literal that reads as a sentence: a capital, lower case, a space and another word.
 *
 * Each follows `a ? b : c`, `a && b`, `a ?? b`, `a || b`, a list, brackets and the holes of a template, so a word chosen by a
 * condition is found too. A string with no letter in it (`·`, `→`, `0`) is not a word.
 *
 * What it cannot see: a lower-case fragment built outside JSX and outside a named prop (`const noun = 'uses'`). The
 * check says so, so nobody reads a pass as more than it is.
 */

import ts from 'typescript';

/** Attributes of an element that a reader sees or hears. */
const READ_ATTRIBUTES = new Set([
  'aria-label',
  'aria-description',
  'aria-roledescription',
  'aria-valuetext',
  'aria-placeholder',
  'title',
  'placeholder',
  'alt',
]);

/** Names a prop, a binding or a key has when it holds words for a reader. */
/** Named like words for a reader, and not: the browser's own vocabulary. */
const NOT_WORDS = new Set(['enterKeyHint']);

const READ_NAME = /^(label|title|placeholder|caption|heading|description|summary|hint|tooltip|message|text)$|(Label|Text|Message|Title|Placeholder|Description|Hint|Caption|Heading|Tooltip)$/;

/** A capital, then lower case, then a space and another word or a hole: `Close dialog`, `Updated ${age}`, not `flex items-center` or `GET`. */
const SENTENCE = /^\p{Lu}\p{Ll}+(?:['’]\p{Ll}+)? [\p{L}\d…]/u;

const hasLetter = (text) => /\p{L}/u.test(text);

/** A value that is itself a URL, an identifier or a key is not words: `https://…`, `image/png`, `aria-live`. */
const isWords = (text) => hasLetter(text) && !/^(?:[a-z]+:\/\/|#|\.{0,2}\/)\S*$/.test(text.trim());

/**
 * A list of utility classes is lower case throughout, and one of its names has a `-`, `:` or `[` in it. Asked only
 * of a key or a default, where a slot named `label` holds classes. Text between tags and an `aria-label` are always
 * words, so `e-mail address` there is found.
 */
const isClassList = (text) => {
  const names = text.trim().split(/\s+/);
  return names.every((name) => /^[^\p{Lu}]+$/u.test(name)) && names.some((name) => /[-:[]/.test(name));
};

const nameOf = (node) => {
  if (!node) return undefined;
  if (ts.isIdentifier(node) || ts.isStringLiteral(node) || ts.isPrivateIdentifier(node)) return node.text;
  if (ts.isJsxNamespacedName(node)) return `${node.namespace.text}:${node.name.text}`;
  return undefined;
};

/** The literals an expression can evaluate to, through conditions, fallbacks, brackets and template holes. */
function* literalsOf(node) {
  if (!node) return;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) yield { node, text: node.text };
  else if (ts.isTemplateExpression(node)) {
    const fixed = [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join('…');
    if (hasLetter(fixed)) yield { node, text: fixed };
    else for (const span of node.templateSpans) yield* literalsOf(span.expression);
  } else if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node) || ts.isSatisfiesExpression(node)) yield* literalsOf(node.expression);
  else if (ts.isArrayLiteralExpression(node)) for (const element of node.elements) yield* literalsOf(element);
  else if (ts.isConditionalExpression(node)) {
    yield* literalsOf(node.whenTrue);
    yield* literalsOf(node.whenFalse);
  } else if (ts.isBinaryExpression(node)) {
    const operator = node.operatorToken.kind;
    if (operator === ts.SyntaxKind.AmpersandAmpersandToken) yield* literalsOf(node.right);
    else if (operator === ts.SyntaxKind.BarBarToken || operator === ts.SyntaxKind.QuestionQuestionToken || operator === ts.SyntaxKind.PlusToken) {
      yield* literalsOf(node.left);
      yield* literalsOf(node.right);
    }
  }
}

/** Where a sentence is not for a reader: an error for a developer, a log line, a test id, a type. */
function isDeveloperText(node) {
  for (let at = node.parent; at; at = at.parent) {
    if (ts.isThrowStatement(at) || ts.isTypeNode(at) || ts.isImportDeclaration(at) || ts.isExportDeclaration(at)) return true;
    if (ts.isNewExpression(at) && /Error$/.test(at.expression.getText())) return true;
    if (ts.isCallExpression(at) && /^(console\.\w+|warn\w*|invariant|assert\w*)$/.test(at.expression.getText())) return true;
    if (ts.isJsxAttribute(at)) return /^(data-|class)/.test(nameOf(at.name) ?? '');
    if (ts.isFunctionLike(at) || ts.isSourceFile(at)) return false;
  }
  return false;
}

/**
 * Every literal in `source` that a reader would meet.
 *
 * @param {string} file the path findings are reported under
 * @param {string} source
 * @returns {{ file: string, line: number, kind: 'text' | 'attribute' | 'default' | 'property' | 'sentence', where: string, text: string }[]}
 */
export function visibleText(file, source) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found = [];
  const seen = new Set();

  const report = (kind, where, { node, text }) => {
    if (seen.has(node) || !isWords(text) || ((kind === 'property' || kind === 'default') && isClassList(text))) return;
    seen.add(node);
    const line = tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1;
    found.push({ file, line, kind, where, text: text.replace(/\s+/g, ' ').trim() });
  };

  const visit = (node) => {
    if (ts.isJsxText(node)) report('text', 'text', { node, text: node.text });
    else if (ts.isJsxExpression(node) && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) {
      for (const literal of literalsOf(node.expression)) report('text', 'text', literal);
    } else if (ts.isJsxAttribute(node)) {
      const name = nameOf(node.name) ?? '';
      if (READ_ATTRIBUTES.has(name) || (READ_NAME.test(name) && !NOT_WORDS.has(name))) {
        const value = node.initializer && ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
        for (const literal of literalsOf(value)) report('attribute', name, literal);
      }
    } else if ((ts.isBindingElement(node) || ts.isParameter(node)) && node.initializer) {
      const name = nameOf(node.name) ?? '';
      // `thumbLabels = ['Minimum', 'Maximum']` is words, and `edgeLabels = 'auto'` is a choice.
      const list = /Labels$/.test(name) && ts.isArrayLiteralExpression(ts.skipOuterExpressions(node.initializer));
      if (READ_ATTRIBUTES.has(name) || READ_NAME.test(name) || list) for (const literal of literalsOf(node.initializer)) report('default', name, literal);
    } else if (ts.isPropertyAssignment(node)) {
      const name = nameOf(node.name) ?? '';
      if (READ_ATTRIBUTES.has(name) || READ_NAME.test(name)) for (const literal of literalsOf(node.initializer)) report('property', name, literal);
    } else if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) && !isDeveloperText(node)) {
      const text = ts.isTemplateExpression(node) ? [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join('…') : node.text;
      if (SENTENCE.test(text)) report('sentence', 'sentence', { node, text });
    }
    ts.forEachChild(node, visit);
  };

  visit(tree);
  return found.sort((a, b) => a.line - b.line);
}
