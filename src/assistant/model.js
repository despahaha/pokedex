/* The optional on-device chat model. It only answers typed questions the app cannot route itself, from the facts the
   app gives it; it never decides anything. Tests put a stand-in at window.__pdxLlm. */
const Model = {
  ready() { return !!(window.__pdxLlm && window.__pdxLlm.ready); },
  async ask(facts, question) {
    if (window.__pdxLlm) return window.__pdxLlm.ask(facts, question);
    throw new Error('The assistant is not downloaded.');
  },
};
