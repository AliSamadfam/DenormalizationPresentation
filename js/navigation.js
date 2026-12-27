// Connects presentation state to navigation UI and keyboard input.
export class NavigationController {
  #engine;
  #title;
  #elements;
  #initialized = false;
  #requestPending = false;
  #onPreviousClick;
  #onNextClick;
  #onKeyDown;
  #onStateChange;
  #onError;

  constructor(engine, title) {
    if (!engine || typeof engine.getState !== "function") {
      throw new TypeError("A PresentationEngine instance is required.");
    }

    this.#engine = engine;
    this.#title = title;
    this.#elements = {
      title: document.querySelector("[data-presentation-title]"),
      chapter: document.querySelector("[data-current-chapter]"),
      counter: document.querySelector("[data-slide-counter]"),
      step: document.querySelector("[data-step-indicator]"),
      previous: document.querySelector("[data-previous-button]"),
      next: document.querySelector("[data-next-button]"),
      feedback: document.querySelector("[data-navigation-feedback]"),
    };

    for (const [name, element] of Object.entries(this.#elements)) {
      if (!element) {
        throw new Error(`Navigation UI element "${name}" was not found.`);
      }
    }

    this.#onPreviousClick = () => this.#run(() => this.#engine.previous());
    this.#onNextClick = () => this.#run(() => this.#engine.next());
    this.#onKeyDown = (event) => this.#handleKeyDown(event);
    this.#onStateChange = () => this.#update();
    this.#onError = (event) => {
      this.#elements.feedback.textContent =
        event.detail?.message ?? "The presentation could not complete that action.";
    };
  }

  init() {
    if (this.#initialized) return this;

    this.#elements.title.textContent = this.#title;
    this.#elements.previous.addEventListener("click", this.#onPreviousClick);
    this.#elements.next.addEventListener("click", this.#onNextClick);
    document.addEventListener("keydown", this.#onKeyDown);
    document.addEventListener("presentation:statechange", this.#onStateChange);
    document.addEventListener("presentation:error", this.#onError);
    this.#initialized = true;
    this.#update();
    return this;
  }

  destroy() {
    if (!this.#initialized) return;

    this.#elements.previous.removeEventListener("click", this.#onPreviousClick);
    this.#elements.next.removeEventListener("click", this.#onNextClick);
    document.removeEventListener("keydown", this.#onKeyDown);
    document.removeEventListener("presentation:statechange", this.#onStateChange);
    document.removeEventListener("presentation:error", this.#onError);
    this.#initialized = false;
  }

  async #run(action) {
    if (this.#requestPending) return;

    this.#requestPending = true;
    this.#elements.feedback.textContent = "";
    this.#update();

    try {
      await action();
    } catch (error) {
      this.#elements.feedback.textContent =
        error instanceof Error ? error.message : String(error);
      console.error("Presentation navigation failed.", error);
    } finally {
      this.#requestPending = false;
      this.#update();
    }
  }

  #handleKeyDown(event) {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      this.#isEditingTarget(event.target)
    ) {
      return;
    }

    if (event.target instanceof Element && event.target.closest("button")) {
      return;
    }

    const state = this.#engine.getState();
    let action;
    switch (event.key) {
      case "ArrowRight":
      case " ":
      case "PageDown":
        action = () => this.#engine.next();
        break;
      case "ArrowLeft":
      case "PageUp":
        action = () => this.#engine.previous();
        break;
      case "Home":
        action = () => this.#engine.goToSlide(0);
        break;
      case "End":
        action = () => this.#engine.goToSlide(state.totalSlides - 1);
        break;
      case "r":
      case "R":
        action = () => this.#engine.goToStep(0);
        break;
      default:
        return;
    }

    event.preventDefault();
    void this.#run(action);
  }

  #isEditingTarget(target) {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest(
        'input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]',
      ),
    );
  }

  #update() {
    const state = this.#engine.getState();
    const busy = this.#requestPending || state.isLoading;
    const atBeginning = state.currentSlideIndex === 0 && state.currentStep === 0;
    const atEnd =
      state.currentSlideIndex === state.totalSlides - 1 &&
      state.currentStep === state.totalSteps;

    this.#elements.chapter.textContent = state.currentChapter ?? "Loading";
    this.#elements.counter.textContent =
      state.currentSlideNumber > 0
        ? `${String(state.currentSlideNumber).padStart(2, "0")} / ${String(state.totalSlides).padStart(2, "0")}`
        : `-- / ${String(state.totalSlides).padStart(2, "0")}`;
    this.#elements.step.textContent =
      state.currentStep > 0
        ? `Step ${state.currentStep} / ${state.totalSteps}`
        : "Overview";

    this.#elements.previous.disabled = busy || atBeginning;
    this.#elements.next.disabled = busy || atEnd;
  }
}
