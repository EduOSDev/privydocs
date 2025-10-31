/**
 * chromeAI.js
 *
 * Hybrid adapter for Chrome Built-in AI APIs (Gemini Nano) with graceful fallback.
 * Works in JS and TS projects by declaring navigator.ai and adding JSDoc types.
 */

/**
 * Extend Navigator to declare the experimental `ai` property.
 * This silences IDE/type-checker errors until Chrome ships official typings.
 */
/**
 * @typedef {Object} NavigatorAI
 * @property {Function} getPromptModel
 * @property {Function} getSummarizerModel
 * @property {Function} getProofreaderModel
 * @property {Function} getRewriterModel
 * @property {Function} getWriterModel
 * @property {Function} getTranslatorModel
 * @property {Function} getSpeechRecognitionModel
 */

/** @type {{ ai?: NavigatorAI }} */
const _navigator = navigator; // typed alias for safety

export const chromeAI = (() => {
  /** Toggle mock mode manually if needed */
  const FORCE_MOCK = false;

  /** @type {boolean} */
  const hasNativeAI = !FORCE_MOCK && typeof _navigator !== "undefined" && !!_navigator.ai;

  console.log(
    hasNativeAI
      ? "🧠 Chrome Built-in AI detected → using real Gemini Nano APIs"
      : "⚙️ Using mock AI implementations (navigator.ai unavailable)"
  );

  /**
   * Safe execution helper for any AI call.
   * @template T
   * @param {() => Promise<T>} fn - The actual API call.
   * @param {T} mockReturn - Value to return if API not available.
   * @param {string} label - API label for logging.
   * @returns {Promise<T>}
   */
  const safeExec = async (fn, mockReturn, label) => {
    try {
      if (!hasNativeAI) throw new Error("navigator.ai not available");
      return await fn();
    } catch (err) {
      console.warn(`${label} API unavailable:`, err);
      return mockReturn;
    }
  };

  /** ---------- PROMPT API ---------- */
  const prompt = async (input, options = {}) =>
    safeExec(
      async () => {
        const model = await _navigator.ai.getPromptModel();
        const session = await model.create();
        const result = await session.prompt(input, options);
        return result.output_text;
      },
      `Simulated response for "${input}"`,
      "Prompt"
    );

  /** ---------- SUMMARIZER API ---------- */
  const summarize = async (text) =>
    safeExec(
      async () => {
        const model = await _navigator.ai.getSummarizerModel();
        const session = await model.create();
        const result = await session.summarize(text);
        return result.summary;
      },
      `Summary: ${text.slice(0, 40)}...`,
      "Summarizer"
    );

  /** ---------- PROOFREADER API ---------- */
  const proofread = async (text) =>
    safeExec(
      async () => {
        const model = await _navigator.ai.getProofreaderModel();
        const session = await model.create();
        const result = await session.proofread(text);
        return result.corrected_text;
      },
      text.replace(/\bteh\b/g, "the"),
      "Proofreader"
    );

  /** ---------- REWRITER API ---------- */
  const rewrite = async (text, tone = "professional") =>
    safeExec(
      async () => {
        const model = await _navigator.ai.getRewriterModel();
        const session = await model.create();
        const result = await session.rewrite(text, { tone });
        return result.output_text;
      },
      `[${tone.toUpperCase()} REWRITE] ${text}`,
      "Rewriter"
    );

  /** ---------- WRITER API ---------- */
  const write = async (promptText) =>
    safeExec(
      async () => {
        const model = await _navigator.ai.getWriterModel();
        const session = await model.create();
        const result = await session.write(promptText);
        return result.output_text;
      },
      `Generated paragraph based on: "${promptText}"`,
      "Writer"
    );

  /** ---------- TRANSLATOR API ---------- */
  const translate = async (text, targetLang = "fr") =>
    safeExec(
      async () => {
        const model = await _navigator.ai.getTranslatorModel();
        const session = await model.create();
        const result = await session.translate(text, targetLang);
        return result.output_text;
      },
      `[${targetLang.toUpperCase()} Translation] ${text}`,
      "Translator"
    );

  /** ---------- MULTIMODAL IMAGE ---------- */
  const extractFromImage = async (file) =>
    safeExec(
      async () => {
        const model = await _navigator.ai.getPromptModel({ multimodal: true });
        const session = await model.create();
        const blob = await file.arrayBuffer();
        const result = await session.prompt("Describe this image", { image: blob });
        return result.output_text;
      },
      `Detected objects (simulated) from image "${file.name}"`,
      "Multimodal Prompt"
    );

  /** ---------- AUDIO ---------- */
  const transcribeAudio = async (audioBlob) =>
    safeExec(
      async () => {
        const model = await _navigator.ai.getSpeechRecognitionModel();
        const session = await model.create();
        const result = await session.transcribe(audioBlob);
        return result.transcript;
      },
      "Simulated audio transcription result.",
      "Audio Transcription"
    );

  // Export unified API
  return {
    hasNativeAI,
    prompt,
    summarize,
    proofread,
    rewrite,
    write,
    translate,
    extractFromImage,
    transcribeAudio,
  };
})();
