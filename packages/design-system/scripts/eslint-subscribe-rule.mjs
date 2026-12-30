/**
 * The local rule: hand `useSyncExternalStore` the same subscribe function on
 * every render.
 *
 * React compares `subscribe` by identity. A function written inside the
 * component is a new one each time, so React unsubscribes and subscribes again
 * on every render, and nothing looks wrong: the value is right, no test fails
 * and no published rule reports it. The editor sample did it once per key.
 *
 * Reported: a function written in the call, or a name for one declared in the
 * component. Not reported: a function declared in the module, one from
 * `useCallback`, or anything this file alone cannot settle, such as a prop or
 * an import.
 */

const isFunction = (node) => node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionExpression' || node?.type === 'FunctionDeclaration';

const isHookCall = (callee) =>
  (callee.type === 'Identifier' && callee.name === 'useSyncExternalStore')
  || (callee.type === 'MemberExpression' && !callee.computed && callee.property.name === 'useSyncExternalStore');

export const stableSubscribe = {
  meta: {
    type: 'problem',
    docs: { description: 'Give `useSyncExternalStore` a subscribe function that is the same on every render.' },
    messages: {
      unstable:
        'This subscribe function is new on every render, so React subscribes again every time. Declare it outside the component, or wrap it in `useCallback` when it needs a prop.',
    },
    schema: [],
  },
  create(context) {
    /** The function `name` stands for, when it is declared inside a component or hook. */
    function declaredInside(node) {
      let scope = context.sourceCode.getScope(node);
      while (scope && !scope.set.has(node.name)) scope = scope.upper;
      if (!scope || scope.type === 'module' || scope.type === 'global') return false;
      const definition = scope.set.get(node.name).defs[0];
      return isFunction(definition?.type === 'Variable' ? definition.node.init : definition?.type === 'FunctionName' && definition.node);
    }
    function isNew(node) {
      if (!node) return false;
      if (node.type === 'ConditionalExpression') return isNew(node.consequent) || isNew(node.alternate);
      return isFunction(node) || (node.type === 'Identifier' && declaredInside(node));
    }
    return {
      CallExpression(node) {
        if (isHookCall(node.callee) && isNew(node.arguments[0])) context.report({ node: node.arguments[0], messageId: 'unstable' });
      },
    };
  },
};
