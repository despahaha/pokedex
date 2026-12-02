/* Reads the text in a photo of the game screen. Tests put a stand-in at window.__pdxOcr. */
const Photo = {
  broken: false,
  async read(file) {
    if (window.__pdxOcr) return window.__pdxOcr(file);
    throw new Error('Photo reading is not available on this phone.');
  },
};
