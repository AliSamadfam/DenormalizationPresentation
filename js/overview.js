// Provides an accessible, chapter-grouped slide overview.
export class SlideOverviewController {
  #engine;
  #slides;
  #groups;
  #elements;
  #initialized = false;
  #isOpen = false;
  #requestPending = false;
  #opener = null;
  #previousInert = false;
  #onTriggerClick;
  #onCloseClick;
  #onBackdropClick;
  #onKeyDown;
  #onStateChange;
  #onError;
  #onTransitionEnd;

  constructor(engine, config) {
    if (!engine || typeof engine.getState !== "function" || typeof engine.goToSlide !== "function") {
      throw new TypeError("A PresentationEngine instance is required.");
    }

    if (!config || !Array.isArray(config.slides) || config.slides.length === 0) {
      throw new TypeError("Presentation configuration must contain at least one slide.");
    }

    this.#engine = engine;
    this.#slides = config.slides.map((slide, index) => {
      if (!slide?.id || !slide?.title || !slide?.chapter) {
        throw new TypeError(`Slide configuration at index ${index} is incomplete.`);
      }
      return { ...slide };
    });

    const groups = new Map();
    this.#slides.forEach((slide, index) => {
      if (!groups.has(slide.chapter)) groups.set(slide.chapter, []);
      groups.get(slide.chapter).push({ slide, index });
    });
    this.#groups = [...groups];

    this.#elements = {
      app: document.querySelector("#presentation-app"),
      trigger: document.querySelector("[data-overview-trigger]"),
      backdrop: document.querySelector("[data-overview-backdrop]"),
      dialog: document.querySelector("[data-overview-dialog]"),
      close: document.querySelector("[data-overview-close]"),
      subtitle: document.querySelector("[data-overview-subtitle]"),
      content: document.querySelector("[data-overview-content]"),
      feedback: document.querySelector("[data-overview-feedback]"),
    };

    for (const [name, element] of Object.entries(this.#elements)) {
      if (!element) throw new Error(`Slide overview UI element "${name}" was not found.`);
    }

    this.#onTriggerClick = (event) => this.open(event.currentTarget);
    this.#onCloseClick = () => this.close();
    this.#onBackdropClick = (event) => {
      if (event.target === this.#elements.backdrop) this.close();
    };
    this.#onKeyDown = (event) => this.#handleKeyDown(event);
    this.#onStateChange = () => this.#update();
    this.#onError = (event) => {
      this.#elements.feedback.textContent =
        event.detail?.message ?? "The selected slide could not be opened.";
      this.#update();
    };
    this.#onTransitionEnd = (event) => {
      if (
        event.target === this.#elements.dialog &&
        !this.#isOpen &&
        this.#elements.backdrop.classList.contains("is-closing")
      ) {
        this.#finishClose();
      }
    };
  }

  init() {
    if (this.#initialized) return this;

    this.#renderSlides();
    this.#elements.subtitle.textContent = `${this.#slides.length} configured ${this.#slides.length === 1 ? "slide" : "slides"}`;
    this.#elements.trigger.addEventListener("click", this.#onTriggerClick);
    this.#elements.close.addEventListener("click", this.#onCloseClick);
    this.#elements.backdrop.addEventListener("click", this.#onBackdropClick);
    this.#elements.dialog.addEventListener("transitionend", this.#onTransitionEnd);
    document.addEventListener("keydown", this.#onKeyDown, true);
    document.addEventListener("presentation:statechange", this.#onStateChange);
    document.addEventListener("presentation:error", this.#onError);
    this.#initialized = true;
    this.#update();
    return this;
  }

  open(opener = document.activeElement) {
    if (!this.#initialized || this.#isOpen) return;

    this.#opener = opener instanceof HTMLElement ? opener : this.#elements.trigger;
    this.#previousInert = this.#elements.app.inert;
    this.#elements.app.inert = true;
    this.#isOpen = true;
    this.#elements.feedback.textContent = "";
    this.#elements.backdrop.hidden = false;
    this.#elements.backdrop.classList.remove("is-closing");
    this.#update();
    requestAnimationFrame(() => {
      if (!this.#isOpen) return;
      this.#elements.backdrop.classList.add("is-open");
      this.#elements.close.focus();
    });
  }

  close() {
    if (!this.#isOpen) return;

    this.#isOpen = false;
    this.#elements.app.inert = this.#previousInert;
    this.#elements.backdrop.classList.remove("is-open");
    this.#elements.backdrop.classList.add("is-closing");

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.#finishClose();
    } else {
      window.setTimeout(() => this.#finishClose(), 250);
    }

    if (this.#opener?.isConnected && !this.#opener.disabled) {
      this.#opener.focus();
    }
  }

  destroy() {
    if (!this.#initialized) return;

    if (this.#isOpen) this.close();
    this.#elements.trigger.removeEventListener("click", this.#onTriggerClick);
    this.#elements.close.removeEventListener("click", this.#onCloseClick);
    this.#elements.backdrop.removeEventListener("click", this.#onBackdropClick);
    this.#elements.dialog.removeEventListener("transitionend", this.#onTransitionEnd);
    document.removeEventListener("keydown", this.#onKeyDown, true);
    document.removeEventListener("presentation:statechange", this.#onStateChange);
    document.removeEventListener("presentation:error", this.#onError);
    this.#elements.content.replaceChildren();
    this.#initialized = false;
  }

  #renderSlides() {
    const fragment = document.createDocumentFragment();
    this.#groups.forEach(([chapter, slides], groupIndex) => {
      const section = document.createElement("section");
      section.className = "overview-chapter";

      const heading = document.createElement("h3");
      heading.className = "overview-chapter__title";
      heading.id = `overview-chapter-${groupIndex + 1}`;
      heading.textContent = chapter;
      section.setAttribute("aria-labelledby", heading.id);
      section.append(heading);

      const grid = document.createElement("div");
      grid.className = "overview-chapter__grid";
      for (const entry of slides) {
        grid.append(this.#createCard(entry.slide, entry.index));
      }

      section.append(grid);
      fragment.append(section);
    });

    this.#elements.content.replaceChildren(fragment);
  }

  #createCard(slide, index) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "overview-card";
    button.dataset.slideIndex = String(index);
    button.dataset.slideId = slide.id;
    button.setAttribute(
      "aria-label",
      `Go to slide ${index + 1}: ${slide.title}, chapter ${slide.chapter}`,
    );
    button.addEventListener("click", () => {
      void this.#navigateToSlide(index);
    });

    const preview = document.createElement("span");
    preview.className = "overview-card__preview";
    preview.setAttribute("aria-hidden", "true");
    for (const className of [
      "overview-card__preview-line",
      "overview-card__preview-line",
      "overview-card__preview-block",
    ]) {
      const shape = document.createElement("span");
      shape.className = className;
      preview.append(shape);
    }

    const number = document.createElement("span");
    number.className = "overview-card__number";
    number.textContent = String(index + 1).padStart(2, "0");

    const title = document.createElement("span");
    title.className = "overview-card__title";
    title.textContent = slide.title;

    const chapter = document.createElement("span");
    chapter.className = "overview-card__chapter";
    chapter.textContent = slide.chapter;

    const current = document.createElement("span");
    current.className = "overview-card__current";
    current.textContent = "Current";

    button.append(preview, number, title, chapter, current);
    return button;
  }

  async #navigateToSlide(index) {
    if (this.#requestPending || this.#engine.getState().isLoading) return;

    if (index === this.#engine.getState().currentSlideIndex) {
      this.close();
      return;
    }

    this.#requestPending = true;
    this.#elements.feedback.textContent = "";
    this.#update();
    try {
      const navigated = await this.#engine.goToSlide(index);
      if (navigated) this.close();
    } catch (error) {
      this.#elements.feedback.textContent =
        error instanceof Error ? error.message : String(error);
    } finally {
      this.#requestPending = false;
      this.#update();
    }
  }

  #handleKeyDown(event) {
    if (!this.#isOpen) {
      if (
        event.key.toLowerCase() !== "g" ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        this.#isEditingTarget(event.target)
      ) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();
      this.open(document.activeElement);
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.close();
      return;
    }

    if (event.key === "Tab") {
      this.#trapTab(event);
      event.stopImmediatePropagation();
      return;
    }

    event.stopImmediatePropagation();
  }

  #trapTab(event) {
    const focusable = this.#getFocusableElements();
    if (focusable.length === 0) {
      event.preventDefault();
      this.#elements.dialog.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !this.#elements.dialog.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (
      !event.shiftKey &&
      (document.activeElement === last || !this.#elements.dialog.contains(document.activeElement))
    ) {
      event.preventDefault();
      first.focus();
    }
  }

  #getFocusableElements() {
    return [
      ...this.#elements.dialog.querySelectorAll(
        'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
      ),
    ].filter((element) => !element.hidden);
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
    for (const card of this.#elements.content.querySelectorAll("[data-slide-index]")) {
      const index = Number(card.dataset.slideIndex);
      const active = index === state.currentSlideIndex;
      card.disabled = busy;
      card.classList.toggle("is-current", active);
      if (active) {
        card.setAttribute("aria-current", "true");
      } else {
        card.removeAttribute("aria-current");
      }
    }
  }

  #finishClose() {
    if (this.#isOpen) return;
    this.#elements.backdrop.hidden = true;
    this.#elements.backdrop.classList.remove("is-closing");
  }
}
