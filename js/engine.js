// Loads configured slide fragments and owns presentation state and lifecycle.
export class PresentationEngine {
  #stage;
  #slides;
  #state;
  #stepGroups = new Map();
  #initialized = false;

  constructor(stage, config) {
    if (!stage || typeof stage.replaceChildren !== "function") {
      throw new TypeError("A valid presentation stage element is required.");
    }

    if (!config || !Array.isArray(config.slides) || config.slides.length === 0) {
      throw new TypeError("Presentation configuration must contain at least one slide.");
    }

    const slideIds = new Set();
    this.#slides = config.slides.map((slide, index) => {
      if (
        !slide ||
        typeof slide.id !== "string" ||
        slide.id.trim() === "" ||
        typeof slide.title !== "string" ||
        slide.title.trim() === "" ||
        typeof slide.chapter !== "string" ||
        slide.chapter.trim() === "" ||
        typeof slide.src !== "string" ||
        slide.src.trim() === ""
      ) {
        throw new TypeError(`Slide configuration at index ${index} is incomplete.`);
      }

      if (slideIds.has(slide.id)) {
        throw new TypeError(`Slide ID "${slide.id}" is configured more than once.`);
      }

      slideIds.add(slide.id);
      return { ...slide };
    });

    this.#stage = stage;
    this.#state = {
      currentSlideIndex: -1,
      currentSlideNumber: 0,
      totalSlides: this.#slides.length,
      currentStep: 0,
      totalSteps: 0,
      currentSlideId: null,
      currentTitle: null,
      currentChapter: null,
      isLoading: false,
    };
  }

  async init() {
    if (this.#initialized) {
      return this.getState();
    }

    if (this.#state.isLoading) {
      return false;
    }

    await this.#loadSlide(0, 0);
    this.#initialized = true;
    this.#emit("presentation:ready");
    return this.getState();
  }

  async next() {
    this.#assertInitialized();
    if (this.#state.isLoading) return false;

    if (this.#state.currentStep < this.#state.totalSteps) {
      this.#setStep(this.#state.currentStep + 1);
      return true;
    }

    if (this.#state.currentSlideIndex >= this.#slides.length - 1) return false;
    return this.#loadSlide(this.#state.currentSlideIndex + 1, 0);
  }

  async previous() {
    this.#assertInitialized();
    if (this.#state.isLoading) return false;

    if (this.#state.currentStep > 0) {
      this.#setStep(this.#state.currentStep - 1);
      return true;
    }

    if (this.#state.currentSlideIndex <= 0) return false;
    const previousIndex = this.#state.currentSlideIndex - 1;
    return this.#loadSlide(previousIndex, null);
  }

  async goToSlide(index) {
    this.#assertInitialized();
    if (!Number.isInteger(index) || index < 0 || index >= this.#slides.length) {
      throw new RangeError(`Slide index must be between 0 and ${this.#slides.length - 1}.`);
    }

    if (this.#state.isLoading) return false;
    return this.#loadSlide(index, 0);
  }

  async goToStep(step) {
    this.#assertInitialized();
    if (!Number.isInteger(step) || step < 0 || step > this.#state.totalSteps) {
      throw new RangeError(`Step must be an integer between 0 and ${this.#state.totalSteps}.`);
    }

    if (this.#state.isLoading) return false;
    if (step === this.#state.currentStep) return false;
    this.#setStep(step);
    return true;
  }

  getState() {
    return { ...this.#state };
  }

  destroy() {
    if (this.#state.isLoading) return false;
    this.#stage.replaceChildren();
    this.#stepGroups.clear();
    this.#initialized = false;
    this.#state = {
      currentSlideIndex: -1,
      currentSlideNumber: 0,
      totalSlides: this.#slides.length,
      currentStep: 0,
      totalSteps: 0,
      currentSlideId: null,
      currentTitle: null,
      currentChapter: null,
      isLoading: false,
    };
    this.#emit("presentation:statechange");
    return true;
  }

  async #loadSlide(index, initialStep) {
    const slide = this.#slides[index];
    const previousState = this.getState();
    this.#setLoading(true);
    this.#emit("presentation:loading", { slideId: slide.id });

    try {
      const response = await fetch(slide.src);
      if (!response.ok) {
        throw new Error(`Failed to load slide "${slide.id}": HTTP ${response.status}.`);
      }

      const html = await response.text();
      const parsedDocument = new DOMParser().parseFromString(html, "text/html");
      const roots = parsedDocument.querySelectorAll("[data-slide-root]");
      if (roots.length !== 1) {
        throw new Error(`Slide "${slide.id}" must contain exactly one [data-slide-root].`);
      }

      const root = roots[0];
      if (root.dataset.slideId !== slide.id) {
        throw new Error(
          `Slide root ID "${root.dataset.slideId ?? ""}" does not match configured ID "${slide.id}".`,
        );
      }

      if (root.dataset.chapter !== slide.chapter) {
        throw new Error(`Slide "${slide.id}" chapter metadata does not match its configuration.`);
      }

      const stepGroups = this.#parseStepGroups(root, slide.id);
      const totalSteps = stepGroups.size;
      const targetStep = initialStep === null ? totalSteps : initialStep;
      if (targetStep > totalSteps) {
        throw new Error(`Slide "${slide.id}" does not contain step ${initialStep}.`);
      }

      this.#stage.replaceChildren(root);
      this.#stepGroups = stepGroups;
      this.#state = {
        currentSlideIndex: index,
        currentSlideNumber: index + 1,
        totalSlides: this.#slides.length,
        currentStep: targetStep,
        totalSteps,
        currentSlideId: slide.id,
        currentTitle: slide.title,
        currentChapter: slide.chapter,
        isLoading: true,
      };
      this.#applyStepVisibility(targetStep);
      this.#emit("presentation:statechange", { previousState });

      if (previousState.currentSlideIndex !== index) {
        this.#emit("presentation:slidechange", { previousState });
      }
      if (previousState.currentStep !== targetStep) {
        this.#emit("presentation:stepchange", { previousState });
      }
      return true;
    } catch (error) {
      this.#emit("presentation:error", {
        slideId: slide.id,
        message: error instanceof Error ? error.message : String(error),
      });
      throw error;
    } finally {
      this.#state.isLoading = false;
      this.#emit("presentation:statechange");
    }
  }

  #parseStepGroups(root, slideId) {
    const groups = new Map();

    for (const element of root.querySelectorAll("[data-step]")) {
      const rawStep = element.dataset.step;
      if (!/^[1-9]\d*$/.test(rawStep ?? "")) {
        throw new Error(`Slide "${slideId}" has invalid step metadata "${rawStep ?? ""}".`);
      }

      const step = Number(rawStep);
      if (!Number.isSafeInteger(step)) {
        throw new Error(`Slide "${slideId}" has an out-of-range step number.`);
      }

      if (!groups.has(step)) groups.set(step, []);
      groups.get(step).push(element);
    }

    const stepNumbers = [...groups.keys()].sort((a, b) => a - b);
    if (stepNumbers.some((step, index) => step !== index + 1)) {
      throw new Error(`Slide "${slideId}" step numbers must be consecutive and start at 1.`);
    }

    return groups;
  }

  #setStep(step) {
    const previousState = this.getState();
    this.#state.currentStep = step;
    this.#applyStepVisibility(step);
    this.#emit("presentation:statechange", { previousState });
    this.#emit("presentation:stepchange", { previousState });
  }

  #applyStepVisibility(currentStep) {
    for (const [step, elements] of this.#stepGroups) {
      for (const element of elements) {
        element.hidden = step > currentStep;
      }
    }
  }

  #setLoading(isLoading) {
    this.#state.isLoading = isLoading;
    this.#emit("presentation:statechange");
  }

  #assertInitialized() {
    if (!this.#initialized) {
      throw new Error("PresentationEngine.init() must complete before navigation.");
    }
  }

  #emit(name, detail = {}) {
    document.dispatchEvent(
      new CustomEvent(name, {
        detail: { ...detail, state: this.getState() },
      }),
    );
  }
}
