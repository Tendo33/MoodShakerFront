import type { Locale } from "@/lib/i18n";
import type {
  AlcoholLevel,
  BaseSpirit,
  FlavorProfile,
  Mood,
  SkillLevel,
  Strength,
  Style,
} from "@/lib/domain/vocabulary";
import { cn } from "@/lib/dictionaries/cn";
import { en } from "@/lib/dictionaries/en";

type Option = { label: string; note: string };

/**
 * The full string table. Defined as an interface rather than inferred from one
 * locale, so both dictionaries are checked against it and neither can drift.
 */
export interface Dictionary {
  meta: Record<
    | "siteName"
    | "homeTitle"
    | "homeDescription"
    | "questionsTitle"
    | "questionsDescription"
    | "galleryTitle"
    | "galleryDescription"
    | "drinkTitle",
    string
  >;
  nav: Record<"shake" | "menu" | "switchTo" | "switchLabel" | "home" | "skip", string>;
  home: {
    eyebrow: string;
    headline: [string, string];
    lede: string;
    ctaNote: string;
    heroStrip: readonly [string, string, string];
    heroMenuCount: string;
    ticket: Record<"title" | "mood" | "strength" | "spirits" | "skill" | "style" | "anySpirit" | "read", string>;
    moodPrompt: string;
    ctaForMood: string;
    pouredFor: string;
    /** Statement split where the inline pictures go. */
    stepsTitle: string;
    steps: { title: string; body: string }[];
    menuTitle: string;
    menuStatement: string;
    archiveEyebrow: string;
    methodEyebrow: string;
    shakerEyebrow: string;
    tonightsPour: string;
    viewMenu: string;
    closeEyebrow: string;
    closeTitle: string;
    closeBody: string;
    closeFact: string;
    closeSecondary: string;
    cta: string;
    yoursTitle: string;
    yoursHint: string;
    yoursMore: string;
    yoursLess: string;
    /** Shown for a saved pour that has no name yet. */
    yoursPending: string;
    prevDrink: string;
    nextDrink: string;
    pauseRotation: string;
    playRotation: string;
    allMoods: string;
    viewRecipe: string;
    exploreMood: string;
  };
  questions: {
    progress: string;
    order: string;
    liveHint: string;
    back: string;
    next: string;
    submit: string;
    restart: string;
    choose: string;
    mood: { title: string; hint: string };
    strength: { title: string; hint: string };
    bar: {
      title: string;
      hint: string;
      hintNoAlcohol: string;
      spirits: string;
      skill: string;
      choose: string;
      clearSpirits: string;
    };
    style: {
      title: string;
      hint: string;
      notes: string;
      notesPlaceholder: string;
      notesCount: string;
      quickNotesLabel: string;
      quickNotes: string[];
      remixBanner: string;
      remixStarter: string;
      remixQuickNotes: string[];
    };
    pantrySynced: string;
    keyboardHint: string;
    shaking: { title: string; done: string; lines: string[]; note: string };
    errors: Record<"generic" | "rateLimited" | "unavailable", string>;
  };
  options: {
    moods: Record<Mood, Option>;
    strengths: Record<Strength, Option>;
    skills: Record<SkillLevel, Option>;
    styles: Record<Style, Option>;
  };
  vocab: {
    spirits: Record<BaseSpirit, string>;
    alcohol: Record<AlcoholLevel, string>;
    flavors: Record<FlavorProfile, string>;
  };
  recipe: Record<
    | "ingredients"
    | "method"
    | "tools"
    | "glass"
    | "time"
    | "spirit"
    | "strength"
    | "flavor"
    | "mood"
    | "substitute"
    | "tip"
    | "alternative"
    | "measure"
    | "measureAsWritten"
    | "measureOz"
    | "measureTbsp"
    | "servings"
    | "servingOption"
    | "checkedProgress"
    | "resetChecklist"
    | "timerStart"
    | "timerPause"
    | "timerReset"
    | "timerDone"
    | "stepDone"
    | "stepsProgress"
    | "resetSteps"
    | "copyIngredients"
    | "ingredientsCopied"
    | "keepAwake"
    | "awakeOn"
    | "estimatedVolume"
    | "printRecipe",
    string
  >;
  drink: Record<
    | "loading"
    | "missingTitle"
    | "loadFailedTitle"
    | "missingBody"
    | "imagePending"
    | "imageFailed"
    | "retryImage"
    | "takePhoto"
    | "retakePhoto"
    | "publish"
    | "publishing"
    | "published"
    | "publishedNote"
    | "viewPublic"
    | "withdraw"
    | "withdrawAsk"
    | "withdrawNote"
    | "withdrawKeep"
    | "withdrawConfirm"
    | "withdrawing"
    | "withdrawn"
    | "publishNeedsPhoto"
    | "share"
    | "sharing"
    | "shared"
    | "sharePreview"
    | "shareHint"
    | "shareSave"
    | "shareClose"
    | "again"
    | "retry"
    | "fromMenu"
    | "actionFailed"
    | "closestStrong"
    | "pouring"
    | "pourFailedTitle"
    | "pourFailedBody",
    string
  >;
  backup: Record<
    | "title"
    | "note"
    | "export"
    | "import"
    | "exported"
    | "imported"
    | "importedNone"
    | "invalid"
    | "storage"
    | "empty"
    | "importHint",
    string
  >;
  gallery: Record<
    | "title"
    | "lede"
    | "all"
    | "filter"
    | "reset"
    | "empty"
    | "next"
    | "prev"
    | "first"
    | "stamp"
    | "searchPlaceholder"
    | "resultCount"
    | "clearSearch"
    | "noSearchMatch"
    | "sortLabel"
    | "sortDefault"
    | "sortLightFirst"
    | "sortStrongFirst"
    | "myBarCount"
    | "archiveEyebrow"
    | "pageScopeNote",
    string
  >;
  detail: Record<
    | "back"
    | "pouredFor"
    | "shakeYours"
    | "riffOnThis"
    | "more"
    | "moreForMood"
    | "moreSimilar"
    | "stamp"
    | "copyLink"
    | "copied"
    | "inspectPhoto",
    string
  >;
  footer: { disclaimer: string; credit: string; explore: string; studioLine: string };
  bar: {
    button: string;
    title: string;
    close: string;
    favoritesTab: string;
    pouredTab: string;
    pantryTab: string;
    emptyFavorites: string;
    emptyPoured: string;
    browseMenu: string;
    shakeOne: string;
    pantryHint: string;
    pantryClear: string;
    pantryExplore: string;
    saveDrink: string;
    savedDrink: string;
    removeSaved: string;
    makeWithBar: string;
    inYourBar: string;
    loadPantry: string;
    pantryLoaded: string;
    saveToPantry: string;
    pantrySaved: string;
    stockPantry: string;
    madeIt: string;
    madeCount: string;
    logMade: string;
    loggedMade: string;
    tastingNoteLabel: string;
    tastingNotePlaceholder: string;
    noteSaved: string;
    drawerStats: string;
    ratingLabel: string;
    ratingCleared: string;
    pantryReadyDetail: string;
    pantryAlsoNeeds: string;
    pantryReadyMocktail: string;
    pantryMissingDetail: string;
    pantryMarkOwned: string;
    pantryMarkedToast: string;
    nextBottleEyebrow: string;
    nextBottleText: string;
    nextBottleAdd: string;
    copyShoppingList: string;
    shoppingListCopied: string;
    deletePoured: string;
    deletePouredConfirm: string;
    deletePouredDeleted: string;
    /** A poured drink saved before it had a name: the pour is still being made. */
    pouredPending: string;
  };
  surprise: {
    button: string;
    title: string;
    shuffling: string;
    again: string;
    open: string;
    close: string;
  };
  guided: {
    start: string;
    exit: string;
    stepOf: string;
    prev: string;
    next: string;
    finish: string;
    restart: string;
    cheersTitle: string;
    cheersBody: string;
    ingredientsShow: string;
    ingredientsHide: string;
    keyboardHint: string;
    soundOn: string;
    soundOff: string;
  };
  notFound: Record<"title" | "body" | "home", string>;
  error: Record<"title" | "body" | "retry", string>;
}

const dictionaries: Record<Locale, Dictionary> = { cn, en };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

/** Replaces `{name}` placeholders. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
