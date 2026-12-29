"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from "react";
import {
  Camera,
  ChevronDown,
  ImageUp,
  Leaf,
  Sparkles,
  Barcode,
  ScanBarcode,
  Search,
} from "lucide-react";
import { show, basisLabel, type Food } from "@/lib/food";
import { HELD, useHeld } from "@/lib/held";
import { searchNamed } from "@/lib/search";
import {
  saveLabelFood,
  searchCnfFoods,
  addCnfFood,
  searchOffFoods,
  lookupBarcode,
} from "@/app/actions";
import { firstKept, forgetKept } from "@/lib/kept";
import { useKeptEdits, useKeptSave } from "@/lib/kept-edits";
import { once } from "@/lib/once";
import { post, reach } from "@/lib/reach";
import { CNF_ATTRIBUTION, CNF_LICENCE_URL, type CnfHit } from "@/lib/cnf";
import type { OffHit } from "@/lib/off";
import { NAME_LENGTH, lengthFault, numberFault } from "@/lib/faults";
import { downscaleToDataUrl } from "@/lib/image";
import type { LabelDraft, LabelResult, PrintedServing } from "@/lib/label";
import { BarcodeScanner } from "@/components/barcode-scanner";
import { FoodSourceBadge } from "@/components/food-source-badge";
import { KeptNotice } from "@/components/kept-notice";
import { OffNotice } from "@/components/off-notice";
import { PrivateBadge } from "@/components/private-badge";
import { SearchField } from "@/components/search-field";
import { StepBack } from "@/components/step-back";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { CheckedInput } from "@/components/checked-input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type { MicroKey } from "@/lib/micros";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { toast } from "sonner";
import { changeAndGoTo, useAnswerFocus, useStepFocus } from "@/lib/return-focus";
import { useSwipe } from "@/lib/swipe";
import { SHEET_GROUP, SHEET_PANE } from "@/lib/ui";
import { cn } from "@/lib/utils";

/**
 * The four ways to name a food: search the catalog, scan a barcode, photograph
 * a label, or give up and type it. Three of them end in a `Food`, and this
 * component owns all three.
 *
 * It lives apart from the add sheet because a recipe ingredient has to be
 * picked exactly the same way an entry is (S15) -- and the moment there are two
 * pickers, one of them starts missing the scanner, or the label reader, or the
 * source badge. The caller supplies only what happens AFTER a food is named:
 * the log turns it into an entry, a recipe turns it into an ingredient.
 */
export type PickerStep =
  | { kind: "search" }
  | { kind: "scan" }
  | { kind: "label"; barcode: string | null };

/**
 * A promise when the caller saves the food right away. It holds what went wrong, or null, and the
 * picker shows progress until then, because its rows and its scanner are what is on screen.
 */
export type PickFood = (food: Food, scanned: boolean) => void | Promise<string | null>;

/** A label read for a barcode is kept under it, so that it never comes back for another packet. */
const LABELS = "edits:label:";

export function FoodPicker({
  foods,
  step,
  onStep,
  onPick,
  onCustom,
  hidden = false,
  recent = [],
  recentTitle = "Recent",
}: {
  foods: Food[];
  step: PickerStep;
  /** Step state is the caller's so it can reset the picker and size its sheet. */
  onStep: (step: PickerStep) => void;
  /**
   * `scanned` is true when the food may not exist in `foods` yet -- a fresh
   * Open Food Facts result is assembled in memory and has never been written,
   * and anything referencing it by id has to save the catalog row first (S3).
   */
  onPick: PickFood;
  /** Omitted where typing a one-off makes no sense, which hides the button. */
  onCustom?: () => void;
  /** The caller is showing a step of its own. The search stays mounted so
   * going back finds the query and the online results where they were. */
  hidden?: boolean;
  /** Shown before anything is typed, most recent first. */
  recent?: Food[];
  recentTitle?: string;
}) {
  useStepFocus(hidden ? "hidden" : step.kind);
  // Stays mounted, because the phone's Back can be pressed by accident and a read label is work to redo.
  // `done` once it was saved or left by its own arrow, so that the next label starts empty.
  const [label, setLabel] = useState<{ barcode: string | null; done: boolean } | null>(null);
  if (step.kind === "label") {
    if (label?.barcode !== step.barcode) setLabel({ barcode: step.barcode, done: false });
  } else if (label?.done) setLabel(null);
  const labelDone = () => setLabel((now) => now && { ...now, done: true });
  const [scanned, setScanned] = useState(false);

  return (
    <>
      {!hidden && step.kind === "scan" && (
        <BarcodeScanner
          onFood={(food) => onPick(food, true)}
          onMiss={(barcode) => {
            setScanned(true);
            onStep({ kind: "label", barcode });
          }}
          onBack={() => onStep({ kind: "search" })}
        />
      )}

      {label && (
        <div className={!hidden && step.kind === "label" ? "contents" : "hidden"}>
          <LabelStep
            key={label.barcode ?? ""}
            barcode={label.barcode}
            // Already written to the catalog by saveLabelFood, so it is not
            // "scanned" in the sense that matters here.
            onFood={(food) => {
              labelDone();
              onPick(food, false);
            }}
            onBack={() => {
              labelDone();
              onStep({ kind: "search" });
            }}
            // Behind Label no packet was scanned, so the next photo must not go to the barcode of this one.
            onDiscarded={() => !scanned && onStep({ kind: "label", barcode: null })}
          />
        </div>
      )}

      <div className={hidden || step.kind !== "search" ? "hidden" : "contents"}>
        <SearchStep
          foods={foods}
          recent={recent}
          recentTitle={recentTitle}
          active={!hidden && step.kind === "search"}
          onPick={onPick}
          onScan={() => onStep({ kind: "scan" })}
          onLabel={() => {
            setScanned(false);
            onStep({ kind: "label", barcode: firstKept(LABELS)?.slice(LABELS.length) || null });
          }}
          onCustom={onCustom}
        />
      </div>
    </>
  );
}

function SearchStep({
  foods,
  recent,
  recentTitle,
  active,
  onPick,
  onScan,
  onLabel,
  onCustom,
}: {
  foods: Food[];
  recent: Food[];
  recentTitle: string;
  /** On screen. Coming back to it re-enables the rows a pick disabled. */
  active: boolean;
  /**
   * `scanned` is threaded through rather than fixed at false: a local result
   * and a Health Canada row are both already in the catalog, but S96's Open
   * Food Facts row is assembled in memory and has to be written before an
   * entry can reference it.
   */
  onPick: PickFood;
  onScan: () => void;
  onLabel: () => void;
  onCustom?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (active) setPicked(null);
  }
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const results = useMemo(() => searchNamed(foods, query), [foods, query]);

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(t);
  }, []);

  const row = (f: Food) => (
    <li key={f.id}>
      <PickRow
        onClick={() => {
          setPicked(f.id);
          onPick(f, false);
        }}
        disabled={picked !== null}
      >
        <ItemContent className="min-w-0">
          <ItemTitle className="font-normal">{f.name}</ItemTitle>
          {/* S6. Below the name rather than beside it: the badge
              must never push the name into an ellipsis, and the
              description line is where the row already answers
              "what am I looking at". */}
          <ItemDescription className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span>
              {Math.round(f.kcal).toLocaleString()} cal per {basisLabel(f)}
            </span>
            <FoodSourceBadge source={f.source} className="ml-auto" />
          </ItemDescription>
        </ItemContent>
      </PickRow>
    </li>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-5 pb-3">
        <SearchField
          label="Find a food"
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for a food"
          // Search runs as you type, so the key's job is to put the keyboard
          // away and go on to the results under it.
          onKeyDown={(e) => e.key === "Enter" && resultsRef.current?.focus({ preventScroll: true })}
        />

        {/* Directly under the search field rather than pinned to the bottom.
            The sheet opens at its 60% snap point, but `snapped` makes
            DrawerContent h-full and vaul translates it down -- so anything at
            the bottom of the content sits below the fold until the sheet is
            dragged all the way up. These are the entry points to three of the
            four ways to add a food; they have to be visible on open. */}
        <ButtonGroup className={cn(SHEET_GROUP, "mt-2")}>
          <Button variant="outline" className="h-11 flex-1 gap-1 px-2" onClick={onScan}>
            <ScanBarcode className="size-4" /> Scan
          </Button>
          <Button variant="outline" className="h-11 flex-1 gap-1 px-2" onClick={onLabel}>
            <Camera className="size-4" /> Label
          </Button>
          {onCustom && (
            <Button variant="outline" className="h-11 flex-1 gap-1 px-2" onClick={onCustom}>
              <Sparkles className="size-4" /> Describe
            </Button>
          )}
        </ButtonGroup>
      </div>

      <div
        ref={resultsRef}
        role="region"
        aria-label="Results"
        tabIndex={-1}
        className={cn(
          SHEET_PANE,
          "pb-safe outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset",
        )}
      >
        {query === "" && recent.length > 0 && (
          <>
            <p className="px-5 pb-1 text-xs font-medium text-muted-foreground">{recentTitle}</p>
            <ul className="divide-y divide-border">{recent.map(row)}</ul>
          </>
        )}

        {query === "" && recent.length === 0 && (
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Search />
              </EmptyMedia>
              <EmptyTitle>Search your foods</EmptyTitle>
              <EmptyDescription>
                Or scan a barcode to pull one in.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {query !== "" && results.length === 0 && (
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyTitle>No match for &ldquo;{query}&rdquo;</EmptyTitle>
              <EmptyDescription>
                Look it up in Health Canada or Open Food Facts below, scan its barcode, or
                photograph its label.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {results.length > 0 && <ul className="divide-y divide-border">{results.map(row)}</ul>}

        <OffNotice foods={query === "" ? recent : results} className="px-5 pt-1 pb-3" />

        {/* Keyed on the query so a new search REMOUNTS this rather than
            resetting four pieces of state in an effect. Editing the search
            after a lookup must not leave results for a word no longer on
            screen. */}
        {query !== "" && (
          <CnfSection key={query} query={query} onPick={(food) => onPick(food, false)} />
        )}

        {/* S96. Below Health Canada, matching the ranks 0022 settled: CNF is
            laboratory data about a reference food, OFF is crowd-entered and
            says itself that it offers no assurance of accuracy. Keyed on the
            query for the same remount reason as above. */}
        {query !== "" && <OffSection key={`off-${query}`} query={query} onPick={onPick} />}
      </div>
    </div>
  );
}

/**
 * A food to choose, in the search and in both catalogs. `Item` brings no button of its own, and
 * `Button` keeps its text on one line, which long names need more than.
 */
function PickRow({
  onClick,
  disabled,
  children,
}: Pick<ComponentProps<"button">, "onClick" | "disabled" | "children">) {
  // Off while a pick is in flight: a slow request used to let a second tap fire a second insert.
  const held = useHeld({ onClick, disabled });
  return (
    <Item
      asChild
      size="sm"
      className={cn("rounded-none px-5 py-3 active:bg-accent", HELD, "data-held:focus-visible:-outline-offset-3")}
    >
      <button {...held} className="text-left disabled:opacity-60">
        {children}
      </button>
    </Item>
  );
}

/** Always there, because a screen reader may miss an alert that arrives together with its text. */
function SearchError({ message }: { message: string | null }) {
  return (
    <p role="alert" className="text-center text-sm text-muted-foreground not-empty:pt-2">
      {message}
    </p>
  );
}

/** Can hold the focus, because there is no result to take it. */
function NothingFound({ ref, children }: { ref: Ref<HTMLParagraphElement>; children: ReactNode }) {
  return (
    <p
      ref={ref}
      tabIndex={-1}
      className="rounded-lg px-5 py-3 text-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
    >
      {children}
    </p>
  );
}

/**
 * S91. The Canadian Nutrient File, reached from the same search box.
 *
 * BELOW the local results and never mixed into them, because the two lists
 * answer different questions: yours is "the food I have logged before", this is
 * "the food Health Canada measured". Interleaving them would put a reference
 * preparation above the row you built out of a real label.
 *
 * ON DEMAND, not per keystroke. The search itself is a filter over a cached
 * catalog and costs nothing, but firing it on every character would render a
 * shifting list under the one the user is already reading. A tap says "I did
 * not find it", which is exactly when this is wanted.
 */
function CnfSection({ query, onPick }: { query: string; onPick: (food: Food) => void }) {
  const [hits, setHits] = useState<CnfHit[] | null>(null);
  const answer = useAnswerFocus(hits !== null);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();

  const search = () => {
    startTransition(async () => {
      const res = await reach(searchCnfFoods(query));
      if (res.status === "error") {
        setError(res.message);
        return;
      }
      setError(null);
      setHits(res.hits);
    });
  };

  const choose = (hit: CnfHit) => {
    setPicking(hit.code);
    startTransition(async () => {
      const res = await reach(addCnfFood(hit.code, hit.description));
      setPicking(null);
      if (res.error || !res.food) {
        toast.error(res.error ?? "Could not add that food.");
        return;
      }
      // Already written to the catalog by the action, so it is not "scanned" in
      // the sense the caller cares about.
      onPick(res.food);
    });
  };

  if (hits === null) {
    return (
      <div className="px-5 py-4">
        <Button variant="outline" className="h-auto min-h-11 w-full py-1 text-balance whitespace-normal" onClick={search} disabled={pending}>
          {pending ? <Spinner /> : <Leaf className="size-4" />}
          Search Health Canada for basic foods
        </Button>
        <SearchError message={error} />
      </div>
    );
  }

  return (
    <div className="border-t border-border">
      <p className="px-5 pt-4 text-xs text-muted-foreground">
        Health Canada · per 100 g, laboratory values for a reference food
      </p>
      {/* REQUIRED, not a footnote. The Open Government Licence - Canada grants
          these rights on condition the source is acknowledged and the licence
          linked where feasible, and the grant ends automatically if it is not.
          It sits with the results rather than in an About screen because this
          is the screen where the information is actually used. */}
      <p className="px-5 pt-1 text-xs text-muted-foreground">
        {CNF_ATTRIBUTION}{" "}
        <a
          href={CNF_LICENCE_URL}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
        >
          Licence
        </a>
      </p>

      {hits.length === 0 && (
        <NothingFound ref={answer}>
          Nothing in the Canadian Nutrient File matches &ldquo;{query}&rdquo;.
        </NothingFound>
      )}

      <ul ref={hits.length > 0 ? answer : undefined} className="divide-y divide-border">
        {hits.map((hit) => (
          <li key={hit.code}>
            <PickRow onClick={() => choose(hit)} disabled={picking !== null}>
              <ItemContent className="min-w-0">
                {/* CNF's FULL description, not a shortened one. Two rows here
                    routinely differ only in their last clause -- raw against
                    grilled is about a 30% swing per 100 g -- so trimming it
                    would turn a real choice into a coin toss (S91). */}
                <ItemTitle className="font-normal whitespace-normal">{hit.description}</ItemTitle>
              </ItemContent>
              {picking === hit.code && <Spinner />}
            </PickRow>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * S96. Open Food Facts by name, for the packaged food whose barcode is not to
 * hand -- eaten out of someone else's cupboard, already in the bin, remembered
 * rather than held.
 *
 * ON DEMAND, and here that is not only a UI judgement. Open Food Facts rate-limit
 * text search to TEN REQUESTS A MINUTE PER IP and say in as many words not to
 * wire it to a keystroke. The limit is per IP, so it is this server's budget
 * shared by everyone signed in, not each user's own.
 *
 * A hit is a barcode and a name, not a food. Choosing one runs the ordinary
 * barcode lookup, so your own corrected row wins if you have one (S7), the
 * catalog is checked before the network, and `toFood` stays the single mapping.
 */
function OffSection({
  query,
  onPick,
}: {
  query: string;
  onPick: PickFood;
}) {
  const [hits, setHits] = useState<OffHit[] | null>(null);
  const answer = useAnswerFocus(hits !== null);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const search = () => {
    startTransition(async () => {
      const res = await reach(searchOffFoods(query));
      if (res.status === "error") {
        setError(res.message);
        return;
      }
      setError(null);
      setHits(res.hits);
    });
  };

  /** Hands the food on, and returns what went wrong. */
  const add = async (hit: OffHit) => {
    const res = await reach(lookupBarcode(hit.barcode));
    if (res.source === "error") return res.error ?? "Could not add that food.";
    // The search index knew this product and the product endpoint does not,
    // or it carries no usable nutrition after all. Nothing the user can act
    // on, so say what happened rather than opening an empty form.
    if (res.source === "miss" || !res.food) return "Open Food Facts has no nutrition for that product.";
    // `scanned` for a remote row, which has never been written -- the same
    // contract the barcode scanner hands back. A catalog row is already
    // there and must not be re-saved.
    return onPick(res.food, res.source === "remote");
  };

  const choose = (hit: OffHit) => {
    setPicking(hit.barcode);
    startTransition(async () => {
      const fault = await add(hit);
      setPicking(null);
      if (fault) toast.error(fault);
    });
  };

  if (hits === null) {
    return (
      <div className="border-t border-border px-5 py-4">
        <Button variant="outline" className="h-auto min-h-11 w-full py-1 text-balance whitespace-normal" onClick={search} disabled={pending}>
          {pending ? <Spinner /> : <Barcode className="size-4" />}
          Search Open Food Facts for packaged foods
        </Button>
        <SearchError message={error} />
      </div>
    );
  }

  return (
    <div className="border-t border-border">
      <p className="px-5 pt-4 text-xs text-muted-foreground">
        Open Food Facts · crowd-entered, unconfirmed, often the US version of a product sold
        here
      </p>
      <OffNotice className="px-5 pt-1" />

      {hits.length === 0 && (
        <NothingFound ref={answer}>
          Nothing in Open Food Facts matches &ldquo;{query}&rdquo;.
        </NothingFound>
      )}

      <ul ref={hits.length > 0 ? answer : undefined} className="divide-y divide-border">
        {hits.map((hit) => (
          <li key={hit.barcode}>
            <PickRow onClick={() => choose(hit)} disabled={picking !== null}>
              <ItemContent className="min-w-0">
                <ItemTitle className="font-normal whitespace-normal">{hit.name}</ItemTitle>
                {/* The same line the local results carry, for the same
                    reason: a search for "oreo" returns eleven products whose
                    names are near-identical, and the calorie figure is what
                    tells the biscuit from the yoghurt. The barcode used to be
                    here and told nobody anything. */}
                <ItemDescription className="tabular-nums">
                  {show(hit.kcal)} cal per {hit.unit === "ml" ? "100 ml" : "100 g"}
                </ItemDescription>
              </ItemContent>
              {picking === hit.barcode && <Spinner />}
            </PickRow>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * S4/S5. Photograph a nutrition panel, check what was read off it, save.
 *
 * The draft is shown in the units the LABEL uses -- per serving where the panel
 * is per serving -- because the entire point is checking it against the packet
 * in your hand, and "49.2 per 100 ml" cannot be checked against a panel that
 * says 160. It is converted back to the app's per-100 basis on save.
 */
function LabelStep({
  barcode,
  onFood,
  onBack,
  onDiscarded,
}: {
  barcode: string | null;
  onFood: (food: Food) => void;
  onBack: () => void;
  onDiscarded: () => void;
}) {
  type Phase =
    | { kind: "idle" }
    | { kind: "reading" }
    | {
        kind: "draft";
        draft: LabelDraft;
        /** The serving the PANEL states, where that is more than one piece. */
        printed: PrintedServing | null;
        warning: string | null;
      }
    | { kind: "failed"; message: string };

  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [form, setForm] = useState<Record<string, string>>({});
  const reading = useRef<AbortController | null>(null);
  useEffect(() => () => reading.current?.abort(), []);

  const keptKey = `${LABELS}${barcode ?? ""}` as const;
  // Straight into the existing quantity step -- extraction produces a food, never an entry.
  const [saving, send] = useKeptSave<Food>(keptKey, onFood);
  const discard = useKeptEdits(keptKey, {
    // Nothing on the server to compare with, so only the shape of what is kept. Raise it when that changes.
    base: "1",
    // As text, because a number the panel did not print would count as another shape.
    edits: { label: phase.kind === "draft" ? JSON.stringify({ phase, form }) : "" },
    dirty: phase.kind === "draft",
    show: ({ label }) => {
      const kept = label === "" ? null : (JSON.parse(label) as { phase: Phase; form: Record<string, string> });
      setPhase(kept?.phase ?? { kind: "idle" });
      setForm(kept?.form ?? {});
    },
    inSheet: true,
  });
  // Two inputs rather than one: `capture` is a hint the browser cannot be asked
  // to drop per click, so a single input either always opens the camera or
  // never does. A label is as often already in the camera roll -- photographed
  // in the shop, sent by someone else, screenshotted off a product page -- as
  // it is in front of you.
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  // Per-serving where the label was, so the numbers on screen are the numbers
  // printed on the package -- INCLUDING the count, since a panel headed "Per 2
  // pieces" prints two pieces' worth while the draft stores one.
  const perServing = (draft: LabelDraft, printed: PrintedServing | null) =>
    draft.basis === "per_100g" && draft.grams_per_unit
      ? (draft.grams_per_unit * (printed?.count ?? 1)) / 100
      : 1;

  function loadDraft(draft: LabelDraft, printed: PrintedServing | null, warning: string | null) {
    const f = perServing(draft, printed);
    const at = (n: number | null) => String(Math.round(((n ?? 0) * f + Number.EPSILON) * 10) / 10);
    setForm({
      name: draft.name,
      kcal: String(Math.round(draft.kcal * f)),
      protein_g: at(draft.protein_g),
      carb_g: at(draft.carb_g),
      fat_g: at(draft.fat_g),
      fiber_g: at(draft.fiber_g),
      sodium_mg: at(draft.sodium_mg),
      // S37. Blank rather than "0" where the panel had nothing: an empty field
      // reads as "not printed", and a zero would be a claim the photo does not
      // support -- the same rule the draft itself follows.
      sugar_g: draft.sugar_g === null ? "" : at(draft.sugar_g),
      ...Object.fromEntries(
        MICRO_FIELDS.map(([key]) => {
          const value = draft.micros[key as MicroKey];
          return [key, value === undefined ? "" : at(value)];
        }),
      ),
    });
    setPhase({ kind: "draft", draft, printed, warning });
  }

  async function pick(file: File) {
    setPhase({ kind: "reading" });
    let image: string;
    try {
      image = await downscaleToDataUrl(file);
    } catch {
      // Reached most often by an upload rather than a capture: pickers on
      // Android hand back PDFs and HEICs that the canvas cannot decode.
      setPhase({ kind: "failed", message: "That file could not be opened as a photo." });
      return;
    }

    const controller = new AbortController();
    reading.current = controller;
    const res = await post<LabelResult>("/api/label", { image }, controller.signal);
    // The step was closed while reading: there is nowhere to put the answer.
    if (res === null) return;

    if (res.status === "found") {
      changeAndGoTo(nameRef, () => loadDraft(res.draft, res.printed, res.warning));
    } else setPhase({ kind: "failed", message: res.message });
  }

  function save() {
    if (phase.kind !== "draft") return;
    const f = perServing(phase.draft, phase.printed);
    const num = (key: string) => {
      const parsed = Number(form[key]);
      return Number.isFinite(parsed) ? parsed / f : 0;
    };
    /** Blank means the panel did not print it, which is not the same as zero. */
    const optional = (key: string) => {
      const text = (form[key] ?? "").trim();
      if (text === "") return null;
      const parsed = Number(text);
      return Number.isFinite(parsed) ? parsed / f : null;
    };

    // With the step gone, nothing else on the screen says so.
    const announce = (food: Food) => toast.success(`Saved ${food.name}`);
    send(async () => {
      const res = await once(`label ${barcode} ${form.name.trim()}`, (id) => saveLabelFood(
        {
          ...phase.draft,
          name: form.name.trim(),
          kcal: num("kcal"),
          protein_g: num("protein_g"),
          carb_g: num("carb_g"),
          fat_g: num("fat_g"),
          fiber_g: num("fiber_g"),
          sodium_mg: num("sodium_mg"),
          // Blank stays absent all the way to the row. `num` returns 0 for an
          // unparseable field, which is right for a macro and wrong here.
          sugar_g: optional("sugar_g"),
          micros: Object.fromEntries(
            MICRO_FIELDS.map(([key]) => [key, optional(key)]).filter(([, v]) => v !== null),
          ) as LabelDraft["micros"],
        },
        barcode,
        id,
      ));
      if (res.error || !res.food) {
        toast.error(res.error ?? "Could not save that food");
        return null;
      }
      return res.food;
    }, announce);
  }

  const draft = phase.kind === "draft" ? phase.draft : null;
  const printed = phase.kind === "draft" ? phase.printed : null;
  // The panel's own serving, named the way the panel names it: a food whose
  // serving is two pieces is checked against the two-piece column, even though
  // one piece is what gets stored and later logged.
  const servingText =
    draft?.grams_per_unit == null
      ? ""
      : printed
        ? `per ${printed.label} (${Math.round(draft.grams_per_unit * printed.count)} ${draft.unit})`
        : `per serving (${draft.grams_per_unit} ${draft.unit})`;
  const basisText =
    draft === null
      ? ""
      : draft.basis === "per_unit"
        ? `per ${draft.unit}`
        : servingText || `per 100 ${draft.unit}`;

  /**
   * S37. The rows a Canadian panel is legally required to print, plus the two
   * it prints anyway. Behind a disclosure rather than in the grid above: six
   * more fields would push Save below the fold, and the macros are what the
   * user came to confirm.
   */
  const MICRO_FIELDS: [string, string][] = [
    ["calcium_mg", "Calcium (mg)"],
    ["iron_mg", "Iron (mg)"],
    ["potassium_mg", "Potassium (mg)"],
    ["vit_d_ug", "Vitamin D (µg)"],
    ["cholesterol_mg", "Cholesterol (mg)"],
  ];

  const macroFields: [string, string][] = [
    ["kcal", "Calories"],
    ["protein_g", "Protein (g)"],
    ["carb_g", "Carbs (g)"],
    ["fat_g", "Fat (g)"],
    ["fiber_g", "Fibre (g)"],
    ["sodium_mg", "Sodium (mg)"],
  ];
  const moreFields: [string, string][] = [["sugar_g", "Sugars (g)"], ...MICRO_FIELDS];
  const [moreOpen, setMoreOpen] = useState(false);

  const rangeOf = (label: string) => ({ name: label.replace(/ \(.*/, "") });
  const faultIn = (key: string, label: string) => numberFault(form[key] ?? "", rangeOf(label));
  const nameFault = lengthFault(form.name ?? "", "Name", NAME_LENGTH);
  const isWrong = ([key, label]: [string, string]) => faultIn(key, label) !== null;

  // The Back button as a gesture -- until there is a read label on screen,
  // which a stray sideways drag would otherwise throw away.
  const busy = phase.kind === "draft" || phase.kind === "reading";
  const back = useSwipe({ onRight: busy ? undefined : onBack });

  return (
    <div className="flex min-h-0 flex-1 flex-col touch-pan-y" {...back}>
      <div className={cn(SHEET_PANE, "px-5 pb-4")}>
        <StepBack
          onClick={() => {
            if (!saving) forgetKept(keptKey);
            onBack();
          }}
        >
          <PrivateBadge />
        </StepBack>

        {/* Cleared on change so picking the same file again fires it again. */}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void pick(file);
          }}
        />
        <input
          ref={uploadRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void pick(file);
          }}
        />

        {phase.kind === "idle" && (
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Camera />
              </EmptyMedia>
              <EmptyTitle>
                {barcode === null ? "Photograph the nutrition panel" : "No match for that barcode"}
              </EmptyTitle>
              <EmptyDescription>
                {barcode === null
                  ? "Take a photo with the panel filling the frame, or upload one. You can edit every number before saving."
                  : `Barcode ${barcode} scanned, but no database has it. Photograph its nutrition panel to add it.`}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {phase.kind === "reading" && (
          <div className="flex flex-col items-center gap-3 py-16">
            <Spinner className="size-6" />
            <p aria-live="polite" className="text-sm text-muted-foreground">
              Reading the label
            </p>
          </div>
        )}

        {phase.kind === "failed" && (
          <p aria-live="polite" className="py-6 text-sm text-muted-foreground">
            {phase.message}
          </p>
        )}

        {draft !== null && (
          <>
            <p className="text-xs text-muted-foreground">
              Read from the label, {basisText}. Check every number against the package.
            </p>
            {discard && !saving && (
              <KeptNotice
                onDiscard={() => {
                  discard();
                  // Here too, because the step may be gone before it sees the change.
                  forgetKept(keptKey);
                  onDiscarded();
                }}
              >
                The label you read is back.
              </KeptNotice>
            )}

            {phase.kind === "draft" && phase.warning && (
              <p className="mt-3 text-xs text-destructive">{phase.warning}</p>
            )}

            {barcode !== null && (
              <p className="mt-3 text-xs text-muted-foreground">
                Saved against barcode {barcode}, so the next scan finds it straight away.
              </p>
            )}

            <Field className="mt-4">
              <FieldLabel htmlFor="label_name" className="text-xs font-normal text-muted-foreground">
                Name
              </FieldLabel>
              <CheckedInput
                ref={nameRef}
                id="label_name"
                fault={nameFault}
                required="Enter a name"
                value={form.name ?? ""}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="h-11 text-base"
                placeholder="Product name"
                // Nothing legible on the packet, so this is the one field the
                // user has to supply; put the cursor in it rather than making
                // them hunt for the reason Save is disabled.
                autoFocus={(form.name ?? "") === ""}
              />
            </Field>

            <FieldGroup className="mt-4 grid grid-cols-2 gap-3 @max-[11rem]/sheet:grid-cols-1">
              {macroFields.map(([key, label]) => (
                <Field key={key}>
                  <FieldLabel
                    htmlFor={`label_${key}`}
                    className="text-xs font-normal text-muted-foreground"
                  >
                    {label}
                  </FieldLabel>
                  <CheckedInput
                    id={`label_${key}`}
                    fault={faultIn(key, label)}
                    range={rangeOf(label)}
                    type="text"
                    inputMode="decimal"
                    value={form[key] ?? ""}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                    className="h-11 text-base tabular-nums"
                    placeholder="0"
                  />
                </Field>
              ))}
            </FieldGroup>

            {/* Registry Collapsible, already in the project. Closed by default:
                the macros are what the user came to confirm, and six more
                fields open would push Save below the fold (learning 6). The
                values are still saved whether or not it is ever opened. */}
            <Collapsible
              className="mt-4"
              // Closed over a wrong value, it would leave Save off with no reason in sight.
              open={moreOpen || moreFields.some(isWrong)}
              onOpenChange={setMoreOpen}
            >
              <CollapsibleTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="relative -ml-2 h-auto min-h-7 py-1 text-left whitespace-normal text-muted-foreground after:absolute after:inset-x-0 after:-inset-y-3"
                >
                  <ChevronDown className="size-4" />
                  Vitamins and minerals
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <p className="pt-1 text-xs text-muted-foreground">
                  Read from the bottom of the panel. Blank means it was not printed — leave it
                  blank rather than entering 0.
                </p>
                <FieldGroup className="mt-3 grid grid-cols-2 gap-3 @max-[11rem]/sheet:grid-cols-1">
                  {moreFields.map(
                    ([key, label]) => (
                      <Field key={key}>
                        <FieldLabel
                          htmlFor={`label_${key}`}
                          className="text-xs font-normal text-muted-foreground"
                        >
                          {label}
                        </FieldLabel>
                        <CheckedInput
                          id={`label_${key}`}
                          fault={faultIn(key, label)}
                          range={rangeOf(label)}
                          type="text"
                          inputMode="decimal"
                          value={form[key] ?? ""}
                          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                          className="h-11 text-base tabular-nums"
                          placeholder="—"
                        />
                      </Field>
                    ),
                  )}
                </FieldGroup>
              </CollapsibleContent>
            </Collapsible>
          </>
        )}
      </div>

      <div className="shrink-0 border-t border-border px-5 pt-3 pb-safe">
        {draft === null ? (
          <ButtonGroup className={SHEET_GROUP}>
            <Button
              className="h-auto min-h-11 flex-1 px-2 text-base @max-[11rem]/sheet:whitespace-normal"
              disabled={phase.kind === "reading"}
              onClick={() => cameraRef.current?.click()}
            >
              <Camera className="size-4" />
              {phase.kind === "reading"
                ? "Reading"
                : phase.kind === "failed"
                  ? "Retake"
                  : "Take a photo"}
            </Button>
            <Button
              variant="outline"
              className="h-11 flex-1 px-2 text-base"
              disabled={phase.kind === "reading"}
              onClick={() => uploadRef.current?.click()}
            >
              <ImageUp className="size-4" /> Upload
            </Button>
          </ButtonGroup>
        ) : (
          <Button
            className="h-11 w-full text-base"
            onClick={save}
            disabled={
              saving ||
              nameFault !== null ||
              (form.name ?? "").trim() === "" ||
              [...macroFields, ...moreFields].some(isWrong)
            }
          >
            {saving ? "Saving" : "Save food"}
          </Button>
        )}
      </div>
    </div>
  );
}
