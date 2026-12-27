// Applies opt-in motion to engine-driven slide and step changes.
const SUPPORTED_ANIMATIONS = new Set([
  "fade-in",
  "slide-up",
  "slide-down",
  "slide-left",
  "slide-right",
  "scale-in",
  "draw-line",
  "highlight",
  "slide-enter",
]);

export class AnimationController {
  #engine;
  #stage;
  #initialized = false;
  #active = new Map();
  #completed = new Set();
  #ownedClasses = new Map();
  #onSlideChange;
  #onStepChange;
  #onStateChange;

  constructor(engine, stage = document.querySelector("[data-presentation-stage]")) {
    if (!engine || typeof engine.getState !== "function") {
      throw new TypeError("A PresentationEngine instance is required.");
    }

    if (!stage || typeof stage.querySelector !== "function") {
      throw new TypeError("A valid presentation stage element is required.");
    }

    this.#engine = engine;
    this.#stage = stage;
    this.#onSlideChange = () => this.#animateSlideEntrance();
    this.#onStepChange = (event) => this.#handleStepChange(event.detail);
    this.#onStateChange = (event) => {
      if (event.detail?.state?.isLoading) {
        this.#cancelActive();
        this.#clearCompleted();
        this.#clearOwnedClasses();
      }
    };
  }

  init() {
    if (this.#initialized) return this;

    document.addEventListener("presentation:slidechange", this.#onSlideChange);
    document.addEventListener("presentation:stepchange", this.#onStepChange);
    document.addEventListener("presentation:statechange", this.#onStateChange);
    this.#initialized = true;
    return this;
  }

  destroy() {
    if (!this.#initialized) return;

    document.removeEventListener("presentation:slidechange", this.#onSlideChange);
    document.removeEventListener("presentation:stepchange", this.#onStepChange);
    document.removeEventListener("presentation:statechange", this.#onStateChange);
    this.#cancelActive();
    this.#clearCompleted();
    this.#clearOwnedClasses();
    this.#initialized = false;
  }

  #animateSlideEntrance() {
    this.#cancelActive();
    const root = this.#stage.querySelector("[data-slide-root]");
    if (!root) return;
    this.#animate(root, "slide-enter");
  }

  #handleStepChange(detail) {
    const state = detail?.state ?? this.#engine.getState();
    const previousState = detail?.previousState;
    if (
      !state ||
      !previousState ||
      state.isLoading ||
      state.currentSlideIndex !== previousState.currentSlideIndex
    ) {
      return;
    }

    this.#cancelActive();
    if (state.currentStep <= previousState.currentStep) return;

    const root = this.#stage.querySelector("[data-slide-root]");
    if (!root) return;
    this.#animateRevealedStep(root, state.currentStep);
  }

  #animateRevealedStep(root, step) {
    const stepSelector = `[data-step="${step}"]`;
    const revealed = [...root.querySelectorAll(stepSelector)];
    const staggered = new Set();

    for (const group of root.querySelectorAll('[data-animation="stagger"]')) {
      const members = group.matches("[data-step]")
        ? [...group.children]
        : revealed.filter((element) => element.closest('[data-animation="stagger"]') === group);
      if (members.length === 0) continue;

      this.#addOwnedClass(group, "animate-stagger");
      for (const [index, element] of members.entries()) {
        if (element.matches("[data-step]") && Number(element.dataset.step) !== step) continue;
        staggered.add(element);
        this.#animate(element, element.dataset.animation ?? "slide-up", index);
      }
    }

    for (const element of revealed) {
      if (staggered.has(element)) continue;
      const animation = element.dataset.animation;
      if (animation && animation !== "stagger") this.#animate(element, animation);
    }
  }

  #animate(element, name, staggerIndex = null) {
    if (
      !SUPPORTED_ANIMATIONS.has(name) ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    this.#cancelElement(element);
    const className = `animate-${name}`;
    this.#addOwnedClass(element, className);
    element.classList.remove("is-animation-complete");
    element.classList.add("is-animating");

    if (staggerIndex !== null) {
      const computed = getComputedStyle(element);
      const baseDelay = this.#timeInMilliseconds(
        computed.getPropertyValue("--animation-delay"),
      );
      const staggerDelay = this.#timeInMilliseconds(
        computed.getPropertyValue("--animation-stagger-delay"),
      );
      element.style.setProperty(
        "--animation-delay",
        `${baseDelay + staggerIndex * staggerDelay}ms`,
      );
    }

    const finish = (event) => {
      if (event && event.target !== element) return;
      element.removeEventListener("animationend", finish);
      element.removeEventListener("animationcancel", cancel);
      element.classList.remove("is-animating");
      element.classList.add("is-animation-complete");
      element.style.removeProperty("--animation-delay");
      this.#active.delete(element);
      this.#completed.add(element);
    };
    const cancel = () => {
      element.removeEventListener("animationend", finish);
      element.removeEventListener("animationcancel", cancel);
      element.classList.remove("is-animating");
      element.style.removeProperty("--animation-delay");
      this.#active.delete(element);
    };

    element.addEventListener("animationend", finish);
    element.addEventListener("animationcancel", cancel);
    this.#active.set(element, { finish, cancel, className });
  }

  #timeInMilliseconds(value) {
    const match = value.trim().match(/^(-?[\d.]+)\s*(ms|s)$/);
    if (!match) return 0;
    const amount = Number(match[1]);
    return match[2] === "s" ? amount * 1000 : amount;
  }

  #cancelElement(element) {
    const active = this.#active.get(element);
    if (!active) return;
    active.cancel();
    if (this.#ownedClasses.get(element)?.has(active.className)) {
      element.classList.remove(active.className);
      this.#ownedClasses.get(element).delete(active.className);
    }
    this.#active.delete(element);
  }

  #addOwnedClass(element, className) {
    if (!this.#ownedClasses.has(element)) this.#ownedClasses.set(element, new Set());
    if (element.classList.contains(className)) return;
    element.classList.add(className);
    this.#ownedClasses.get(element).add(className);
  }

  #cancelActive() {
    for (const [element, active] of this.#active) {
      active.cancel();
      if (this.#ownedClasses.get(element)?.has(active.className)) {
        element.classList.remove(active.className);
        this.#ownedClasses.get(element).delete(active.className);
      }
    }
    this.#active.clear();
  }

  #clearCompleted() {
    for (const element of this.#completed) {
      element.classList.remove("is-animation-complete");
    }
    this.#completed.clear();
  }

  #clearOwnedClasses() {
    for (const [element, classes] of this.#ownedClasses) {
      for (const className of classes) element.classList.remove(className);
    }
    this.#ownedClasses.clear();
  }
}
