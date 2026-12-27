// Application entry point: locate the stage and initialize the presentation engine.
import { presentationConfig } from "./config.js";
import { PresentationEngine } from "./engine.js";
import { NavigationController } from "./navigation.js";
import { ProgressController } from "./progress.js";
import { SlideOverviewController } from "./overview.js";
import { FullscreenController } from "./fullscreen.js";
import { PersistenceController } from "./persistence.js";
import { AnimationController } from "./animations.js";

async function initializeApplication() {
  const stage = document.querySelector("[data-presentation-stage]");
  if (!stage) {
    throw new Error("Presentation stage was not found.");
  }

  document.title = presentationConfig.title;
  const engine = new PresentationEngine(stage, presentationConfig);
  window.denormalizationPresentation = {
    ...window.denormalizationPresentation,
    engine,
  };
  await engine.init();

  const persistence = new PersistenceController(engine, presentationConfig);
  await persistence.init();

  const navigation = new NavigationController(engine, presentationConfig.title);
  navigation.init();
  const progress = new ProgressController(engine, presentationConfig);
  progress.init();
  const overview = new SlideOverviewController(engine, presentationConfig);
  overview.init();
  const fullscreen = new FullscreenController();
  fullscreen.init();
  const animations = new AnimationController(engine, stage);
  animations.init();
  window.denormalizationPresentation = {
    ...window.denormalizationPresentation,
    navigation,
    progress,
    overview,
    fullscreen,
    animations,
    persistence,
  };
}

initializeApplication().catch((error) => {
  console.error("Presentation initialization failed.", error);
});
