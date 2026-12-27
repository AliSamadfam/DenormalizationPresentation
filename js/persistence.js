// Restores and saves the current slide position through the presentation engine.
export class PersistenceController {
  #engine;
  #slides;
  #initialized = false;
  #initializationPromise = null;
  #restoring = false;
  #lastPosition = null;
  #storedPosition = null;
  #restoreNeedsNormalization = false;
  #onStateChange;

  static storageKey = "denormalization-presentation:position:v1";
  static schemaVersion = 1;

  constructor(engine, config) {
    if (
      !engine ||
      typeof engine.getState !== "function" ||
      typeof engine.goToSlide !== "function" ||
      typeof engine.goToStep !== "function"
    ) {
      throw new TypeError("A PresentationEngine instance is required.");
    }

    if (!config || !Array.isArray(config.slides) || config.slides.length === 0) {
      throw new TypeError("Presentation configuration must contain at least one slide.");
    }

    this.#engine = engine;
    this.#slides = config.slides.map((slide, index) => {
      if (!slide || typeof slide.id !== "string" || slide.id.trim() === "") {
        throw new TypeError(`Slide configuration at index ${index} has no valid ID.`);
      }
      return { id: slide.id };
    });
    this.#onStateChange = () => this.#saveCurrentPosition();
  }

  init() {
    if (this.#initialized) return Promise.resolve(this);
    if (this.#initializationPromise) return this.#initializationPromise;

    this.#initializationPromise = this.#restorePosition()
      .then(() => {
        this.#initialized = true;
        this.#restoring = false;
        document.addEventListener("presentation:statechange", this.#onStateChange);
        const currentPosition = this.#getCurrentPosition();
        if (
          this.#restoreNeedsNormalization &&
          currentPosition &&
          !this.#samePosition(currentPosition, this.#storedPosition)
        ) {
          this.#writePosition(currentPosition);
        }
        this.#lastPosition = currentPosition;
        return this;
      })
      .finally(() => {
        this.#initializationPromise = null;
      });

    return this.#initializationPromise;
  }

  destroy() {
    if (!this.#initialized) return;
    document.removeEventListener("presentation:statechange", this.#onStateChange);
    this.#initialized = false;
    this.#lastPosition = null;
  }

  async #restorePosition() {
    this.#restoring = true;
    this.#restoreNeedsNormalization = false;
    this.#storedPosition = null;
    const storage = this.#getStorage();
    if (!storage) {
      this.#lastPosition = this.#getCurrentPosition();
      this.#restoring = false;
      return;
    }

    let raw;
    try {
      raw = storage.getItem(PersistenceController.storageKey);
    } catch (error) {
      this.#emitError("Could not read the saved presentation position.", error);
      this.#lastPosition = this.#getCurrentPosition();
      this.#restoring = false;
      return;
    }

    if (raw === null) {
      this.#lastPosition = this.#getCurrentPosition();
      this.#restoring = false;
      return;
    }

    const position = this.#parsePosition(raw);
    if (!position) {
      this.#restoreNeedsNormalization = true;
      this.#lastPosition = this.#getCurrentPosition();
      this.#restoring = false;
      return;
    }

    const slideIndex = this.#slides.findIndex((slide) => slide.id === position.slideId);
    if (slideIndex < 0) {
      this.#restoreNeedsNormalization = true;
      this.#lastPosition = this.#getCurrentPosition();
      this.#restoring = false;
      return;
    }

    try {
      if (this.#engine.getState().currentSlideIndex !== slideIndex) {
        await this.#engine.goToSlide(slideIndex);
      }

      const state = this.#engine.getState();
      const step = Math.min(position.currentStep, state.totalSteps);
      if (step !== state.currentStep) {
        await this.#engine.goToStep(step);
      }

      this.#storedPosition = position;
      this.#restoreNeedsNormalization =
        position.currentStep !== step ||
        position.schemaVersion !== PersistenceController.schemaVersion;
    } catch (error) {
      this.#restoreNeedsNormalization = true;
      this.#emitError("Could not restore the saved presentation position.", error);
    }

    this.#lastPosition = this.#getCurrentPosition();
    this.#restoring = false;
  }

  #parsePosition(raw) {
    try {
      const value = JSON.parse(raw);
      if (
        !value ||
        value.schemaVersion !== PersistenceController.schemaVersion ||
        typeof value.slideId !== "string" ||
        !Number.isInteger(value.currentStep) ||
        value.currentStep < 0
      ) {
        this.#restoreNeedsNormalization = true;
        return null;
      }

      return {
        schemaVersion: value.schemaVersion,
        slideId: value.slideId,
        currentStep: value.currentStep,
      };
    } catch {
      this.#restoreNeedsNormalization = true;
      return null;
    }
  }

  #saveCurrentPosition() {
    if (!this.#initialized || this.#restoring) return;

    const state = this.#engine.getState();
    if (state.isLoading) return;

    const position = this.#getCurrentPosition();
    if (!position || this.#samePosition(position, this.#lastPosition)) return;
    if (this.#writePosition(position)) this.#lastPosition = position;
  }

  #getCurrentPosition() {
    const state = this.#engine.getState();
    if (state.currentSlideIndex < 0 || !state.currentSlideId) return null;

    return {
      schemaVersion: PersistenceController.schemaVersion,
      slideId: state.currentSlideId,
      currentStep: state.currentStep,
    };
  }

  #samePosition(left, right) {
    return Boolean(
      left &&
        right &&
        left.slideId === right.slideId &&
        left.currentStep === right.currentStep &&
        left.schemaVersion === right.schemaVersion,
    );
  }

  #getStorage() {
    try {
      return window.localStorage;
    } catch (error) {
      this.#emitError("Browser storage is unavailable; presentation position will not be saved.", error);
      return null;
    }
  }

  #writePosition(position) {
    const storage = this.#getStorage();
    if (!storage) return false;

    try {
      storage.setItem(PersistenceController.storageKey, JSON.stringify(position));
      return true;
    } catch (error) {
      this.#emitError("Could not save the presentation position.", error);
      return false;
    }
  }

  #emitError(message, error) {
    document.dispatchEvent(
      new CustomEvent("presentation:persistenceerror", {
        detail: {
          message,
          error: error instanceof Error ? error.message : String(error),
        },
      }),
    );
  }

}
