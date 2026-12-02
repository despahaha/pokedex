/* The optional on-device chat model (Llama 3.2 1B through WebLLM). It only answers typed questions the app cannot
   route itself, from the facts the app gives it; it never decides anything, and its replies are marked "May be wrong".
   Tests replace any part of it with window.__pdxLlm = { supported, downloaded, ready, download, remove, ask }. */
const LLM_ID = 'Llama-3.2-1B-Instruct-q4f16_1-MLC';
const LLM_LIB = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.88/lib/index.js';
const LLM_SYSTEM = 'You are the Pokémon assistant inside a Pokédex app. Answer the player\'s question in clear, friendly English, in at most 4 sentences, using only the FACTS given. If the facts do not answer it, say you are not sure. Never invent moves, numbers or game terms.';
const Model = {
  off: false,         // the page died while loading the model before: stay off until "Try again"
  have: false,        // downloaded to this phone (Safari and the Home Screen app keep separate copies)
  engine: null, lib: null,
  stub(name) { return window.__pdxLlm && window.__pdxLlm[name] !== undefined ? window.__pdxLlm[name] : undefined; },
  async webllm() { return this.lib || (this.lib = await import(LLM_LIB)); },
  async supported() {
    const s = this.stub('supported'); if (s !== undefined) return !!s;
    try { const a = navigator.gpu && await navigator.gpu.requestAdapter(); return !!(a && a.features.has('shader-f16')); } catch (e) { return false; }
  },
  /* remembered with a flag, so opening the app never loads the 6 MB library just to ask */
  async downloaded() {
    const s = this.stub('downloaded'); if (s !== undefined) return !!s;
    try { return localStorage.getItem('assistant-model') === '1'; } catch (e) { return false; }
  },
  flag(on) { try { on ? localStorage.setItem('assistant-model', '1') : localStorage.removeItem('assistant-model'); } catch (e) {} },
  async check() { this.have = await this.downloaded(); return this.have; },
  ready() {
    if (this.off) return false;
    const s = this.stub('ready');
    return s !== undefined ? !!s : this.have;
  },
  mark(on) { try { on ? localStorage.setItem('assistant-loading', '1') : localStorage.removeItem('assistant-loading'); } catch (e) {} },
  /* loads the model into memory (downloading it the first time); a page death here leaves the mark set */
  async load(onProgress = () => {}, mayDownload = false) {
    if (this.engine) return this.engine;
    const lib = await this.webllm();
    // iOS may have cleared the files to free space: never start a 0.7 GB download from a question
    if (!mayDownload && !(await lib.hasModelInCache(LLM_ID))) {
      this.flag(false); this.have = false;
      throw new Error('The assistant is no longer on this phone. Download it again in Options → Assistant.');
    }
    this.mark(true);
    try { this.engine = await lib.CreateMLCEngine(LLM_ID, { initProgressCallback: r => onProgress(r.progress) }, { context_window_size: 2048 }); }
    finally { this.mark(false); }
    return this.engine;
  },
  async download(onProgress) {
    const s = this.stub('download');
    if (s) await s(onProgress); else await this.load(onProgress, true);
    this.flag(true); this.have = true;
  },
  async remove() {
    const s = this.stub('remove');
    if (s) await s();
    else {
      try { await this.engine?.unload(); } catch (e) {}
      this.engine = null;
      await (await this.webllm()).deleteModelAllInfoInCache(LLM_ID);
    }
    this.flag(false); this.have = false;
  },
  /* When the app can't tell what kind of question it is: the model picks one of `choices` (a JSON schema allows nothing
     else); `names` says what the app already found, so the model never has to supply names. null when there is no model
     or the pick is not one of the choices. */
  async classify(question, names, choices) {
    if (!this.ready() || !choices.length) return null;
    let pick = null;
    try {
      const s = this.stub('classify');
      if (s) pick = await s(question, names, choices);
      else {
        const engine = await this.load();
        const r = await engine.chat.completions.create({
          messages: [{ role: 'system', content: 'Pick the kind of Pokémon question. Answer with JSON only. Kinds: ' + choices.join(', ') + '.' },
            { role: 'user', content: question + (names ? '\n(Found: ' + names + ')' : '') }],
          temperature: 0, max_tokens: 20,
          response_format: { type: 'json_object', schema: JSON.stringify({ type: 'object', properties: { kind: { type: 'string', enum: choices } }, required: ['kind'] }) },
        });
        pick = JSON.parse(r.choices[0].message.content).kind;
      }
    } catch (e) { return null; }
    return choices.includes(pick) ? pick : null;
  },
  /* the model's reply, cleaned of tags and of any copy of the prompt's headings */
  clean(text) {
    return text.replace(/<[^>]*>/g, ' ').split('\n').filter(l => !/^\s*(APP DECISION|FACTS|REASONS|QUESTION)\b/i.test(l))
      .join('\n').replace(/[ \t]+/g, ' ').trim();
  },
  async ask(facts, question, retry = true) {
    const s = this.stub('ask'); if (s) return s(facts, question);
    try {
      const engine = await this.load();
      const r = await engine.chat.completions.create({
        messages: [{ role: 'system', content: LLM_SYSTEM }, { role: 'user', content: 'FACTS:\n' + facts + '\n\nQUESTION: ' + question }],
        temperature: 0.4, max_tokens: 160,
      });
      return this.clean(r.choices[0].message.content || '');
    } catch (err) {
      // iOS can take the graphics memory back (photo picker, another app): load again from this phone and retry once
      if (retry && /dispos|not loaded|device|lost/i.test(String(err && err.message))) { this.engine = null; return this.ask(facts, question, false); }
      throw err;
    }
  },
};
try { if (localStorage.getItem('assistant-loading')) Model.off = true; } catch (e) {}
Model.check();

/* Options → Assistant */
let assistantNote = '';
async function fillAssistant() {
  const box = $('assistant-box'); if (!box) return;
  const body = $('assistant-body');
  const say = (html, msg) => { body.innerHTML = html; $('assistant-msg').textContent = msg; };
  if (Model.off) return say('<button class="btn flat wide" id="assistant-retry">Try again</button>',
    'The assistant was switched off on this phone because the app closed while loading it. Ask still answers from the app.');
  if (!(await Model.supported())) return say('', 'This phone can’t run the assistant (it needs WebGPU). Ask still answers move, item and team questions from the app’s data.');
  if (!Model.have) await Model.check();   // a download finished in this visit stays known
  if (!$('assistant-box')) return;
  if (Model.have) return say('<button class="btn flat wide" id="assistant-rm">Remove</button>', 'Ready. Typed questions the app can’t answer itself go to the assistant.');
  say('<button class="btn flat wide" id="assistant-dl">Download assistant (~0.7 GB, Wi-Fi recommended)</button><div class="meter" id="assistant-progress" hidden><i style="width:0"></i></div>', assistantNote);
}
$('view-more').addEventListener('click', async e => {
  const msg = t => { const m = $('assistant-msg'); if (m) m.textContent = t; };
  if (e.target.closest('#assistant-retry')) {
    Model.off = false; Model.mark(false);
    try { localStorage.removeItem('assistant-reading'); } catch (err) {}
    Photo.broken = false;
    return fillAssistant();
  }
  if (e.target.closest('#assistant-dl')) {
    const btn = $('assistant-dl'), bar = $('assistant-progress');
    btn.disabled = true; bar.hidden = false; msg('Downloading… keep this screen open.');
    try {
      await Model.download(p => { const i = $('assistant-progress'); if (i) i.firstElementChild.style.width = Math.round(p * 100) + '%'; });
      assistantNote = '';
    } catch (err) { assistantNote = 'The download stopped: ' + (err && err.message || err) + '. Ask still works; try again on Wi-Fi.'; }
    return fillAssistant();
  }
  if (e.target.closest('#assistant-rm')) { await Model.remove(); assistantNote = 'Removed from this phone.'; return fillAssistant(); }
});
