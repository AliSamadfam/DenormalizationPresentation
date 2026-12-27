// Controls native browser fullscreen and mirrors its actual state in the UI.
export class FullscreenController {
  #button;
  #feedback;
  #requestPending = false;
  #initialized = false;
  #onClick;
  #onKeyDown;
  #onFullscreenChange;
  #onFullscreenError;

  constructor() {
    this.#button = document.querySelector("[data-fullscreen-button]");
    this.#feedback = document.querySelector("[data-fullscreen-feedback]");
    if (!this.#button || !this.#feedback) {
      throw new Error("Fullscreen controls were not found.");
    }

    this.#onClick = () => void this.toggle();
    this.#onKeyDown = (event) => this.#handleKeyDown(event);
    this.#onFullscreenChange = () => {
      this.#feedback.textContent = "";
      this.#update();
    };
    this.#onFullscreenError = () => {
      this.#update();
      this.#feedback.textContent = "Fullscreen could not be changed by the browser.";
    };
  }

  init() {
    if (this.#initialized) return this;

    this.#button.addEventListener("click", this.#onClick);
    document.addEventListener("fullscreenchange", this.#onFullscreenChange);
    document.addEventListener("fullscreenerror", this.#onFullscreenError);
    document.addEventListener("keydown", this.#onKeyDown);
    this.#initialized = true;
    this.#update();
    return this;
  }

  async toggle() {
    if (!this.#initialized || this.#requestPending) return false;

    this.#requestPending = true;
    this.#button.disabled = true;
    this.#feedback.textContent = "";
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        if (typeof document.documentElement.requestFullscreen !== "function") {
          throw new Error("Fullscreen is not supported by this browser.");
        }
        await document.documentElement.requestFullscreen();
      }
      return true;
    } catch (error) {
      this.#feedback.textContent =
        error instanceof Error ? error.message : "Fullscreen could not be changed.";
      return false;
    } finally {
      this.#requestPending = false;
      this.#update();
    }
  }

  destroy() {
    if (!this.#initialized) return;

    this.#button.removeEventListener("click", this.#onClick);
    document.removeEventListener("fullscreenchange", this.#onFullscreenChange);
    document.removeEventListener("fullscreenerror", this.#onFullscreenError);
    document.removeEventListener("keydown", this.#onKeyDown);
    this.#initialized = false;
    this.#update();
  }

  #handleKeyDown(event) {
    if (
      event.defaultPrevented ||
      event.key.toLowerCase() !== "f" ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      this.#isEditingTarget(event.target)
    ) {
      return;
    }

    event.preventDefault();
    void this.toggle();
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
    const active = Boolean(document.fullscreenElement);
    const supported =
      typeof document.documentElement.requestFullscreen === "function" &&
      typeof document.exitFullscreen === "function";
    this.#button.textContent = active ? "Exit Fullscreen" : "Enter Fullscreen";
    this.#button.setAttribute("aria-pressed", String(active));
    this.#button.setAttribute(
      "aria-label",
      active ? "Exit fullscreen mode" : "Enter fullscreen mode",
    );
    this.#button.disabled = this.#requestPending || !supported;
    if (!supported && !this.#feedback.textContent) {
      this.#feedback.textContent = "Fullscreen is not supported by this browser.";
    }
  }
}
