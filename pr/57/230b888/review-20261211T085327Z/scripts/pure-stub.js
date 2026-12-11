export const PURE = { domain: [], contracts: ['zod'] };
export const pureImports = {
  meta: {
    type: 'problem',
    schema: [{ type: 'object', properties: { root: { type: 'string' } }, additionalProperties: false }],
    messages: { outside: 'x {{name}} {{specifier}} {{allowed}}', test: 'x {{specifier}}', unknown: 'x' },
  },
  create() {
    return {};
  },
};
