// Renders compact slide progress from configured slides and engine state.
export class ProgressController {
  #engine;
  #slides;
  #elements;
  #initialized = false;
  #requestPending = false;
  #onStateChange;
  #onError;

  constructor(engine, config) {
    if (!engine || typeof engine.getState !== "function" || typeof engine.goToSlide !== "function") {
      throw new TypeError("A PresentationEngine instance is required.");
    }

    if (!config || !Array.isArray(config.slides) || config.slides.length === 0) {
      throw new TypeError("Presentation configuration must contain at least one slide.");
    }

    this.#engine = engine;
    this.#slides = config.slides.map((slide) => ({ ...slide }));

    this.#slides.forEach((slide, index) => {
      if (!slide.id || !slide.title || !slide.chapter) {
        throw new TypeError(`Slide configuration at index ${index} is incomplete.`);
      }
    });

    this.#elements = {
      segments: document.querySelector("[data-slide-segments]"),
      feedback: document.querySelector("[data-progress-feedback]"),
    };

    for (const [name, element] of Object.entries(this.#elements)) {
      if (!element) throw new Error(`Progress UI element "${name}" was not found.`);
    }

    this.#onStateChange = () => this.#update();
    this.#onError = (event) => {
      this.#elements.feedback.textContent =
        event.detail?.message ?? "The presentation could not complete that action.";
    };
  }

  init() {
    if (this.#initialized) return this;

    this.#renderSlides();
    document.addEventListener("presentation:statechange", this.#onStateChange);
    document.addEventListener("presentation:error", this.#onError);
    this.#initialized = true;
    this.#update();
    return this;
  }

  destroy() {
    if (!this.#initialized) return;

    document.removeEventListener("presentation:statechange", this.#onStateChange);
    document.removeEventListener("presentation:error", this.#onError);
    this.#elements.segments.replaceChildren();
    this.#initialized = false;
  }

  #renderSlides() {
    const fragment = document.createDocumentFragment();
    this.#slides.forEach((slide, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "presentation-progress__segment";
      button.dataset.slideIndex = String(index);
      button.dataset.slideId = slide.id;
      button.dataset.slideState = "upcoming";
      button.style.setProperty("--slide-progress", "0%");
      button.title = slide.title;
      button.setAttribute("aria-label", `Go to slide ${index + 1}: ${slide.title}`);
      button.addEventListener("click", () => {
        if (index === this.#engine.getState().currentSlideIndex) return;
        void this.#goToSlide(index);
      });
      fragment.append(button);
    });
    this.#elements.segments.replaceChildren(fragment);
  }

  async #goToSlide(index) {
    if (this.#requestPending || this.#engine.getState().isLoading) return;

    this.#requestPending = true;
    this.#elements.feedback.textContent = "";
    this.#update();
    try {
      await this.#engine.goToSlide(index);
    } catch (error) {
      this.#elements.feedback.textContent =
        error instanceof Error ? error.message : String(error);
      console.error("Progress navigation failed.", error);
    } finally {
      this.#requestPending = false;
      this.#update();
    }
  }

  #update() {
    const state = this.#engine.getState();
    const busy = this.#requestPending || state.isLoading;
    const currentIndex = state.currentSlideIndex;
    const segments = this.#elements.segments.querySelectorAll("[data-slide-index]");

    for (const segment of segments) {
      const index = Number(segment.dataset.slideIndex);
      const slideState =
        index < currentIndex ? "completed" : index === currentIndex ? "current" : "upcoming";
      const stateLabel =
        slideState === "current"
          ? `current slide, step ${state.currentStep} of ${state.totalSteps}`
          : slideState;
      const stepProgress =
        index === currentIndex
          ? state.totalSteps > 0
            ? Math.min(1, Math.max(0, state.currentStep / state.totalSteps))
            : 1
          : index < currentIndex
            ? 1
            : 0;

      segment.dataset.slideState = slideState;
      segment.setAttribute(
        "aria-label",
        `Go to slide ${index + 1}: ${this.#slides[index].title} (${stateLabel})`,
      );
      segment.style.setProperty("--slide-progress", `${stepProgress * 100}%`);
      segment.disabled = busy;
      if (slideState === "current") {
        segment.setAttribute("aria-current", "step");
      } else {
        segment.removeAttribute("aria-current");
      }
    }
  }
}
