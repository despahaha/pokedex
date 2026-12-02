/* Reads the text in a photo of the game screen, on the phone (PaddleOCR in the browser). The reader's glue is in
   assistant/ocr-glue.js; its runtime and models load from jsDelivr on the first photo (about 40 MB), then stay cached.
   Tests can put a stand-in at window.__pdxOcr. */
const OCR_MODELS = 'https://cdn.jsdelivr.net/npm/@gutenye/ocr-models@1.4.2/assets/';
const Photo = {
  broken: false,      // the page died while loading the reader before: don't try again on its own
  engine: null,
  /* A full-size iPhone photo (24–48 MP) runs the reader out of memory; the game's text is big, so 1280 px is plenty. */
  async shrink(file, max = 1280) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
    c.width = c.height = 0;
    return URL.createObjectURL(blob);
  },
  async load() {
    if (this.engine) return this.engine;
    // the mark stays only if the page dies mid-load; an ordinary error (offline, out of memory) clears it
    const mark = on => { try { on ? localStorage.setItem('assistant-reading', '1') : localStorage.removeItem('assistant-reading'); } catch (e) {} };
    mark(true);
    try {
      const { default: Ocr } = await import(new URL('assistant/ocr-glue.js', location.href).href);
      this.engine = await Ocr.create({ models: { detectionPath: OCR_MODELS + 'ch_PP-OCRv4_det_infer.onnx', recognitionPath: OCR_MODELS + 'ch_PP-OCRv4_rec_infer.onnx', dictionaryPath: OCR_MODELS + 'ppocr_keys_v1.txt' } });
    } finally { mark(false); }
    return this.engine;
  },
  async read(file) {
    if (window.__pdxOcr) return window.__pdxOcr(file);
    const url = await this.shrink(file);
    try {
      const engine = await this.load();
      const res = await engine.detect(url);
      return (res.texts || res).map(x => x.text);
    } finally { URL.revokeObjectURL(url); }
  },
};
try { if (localStorage.getItem('assistant-reading')) Photo.broken = true; } catch (e) {}
