"use client";

import { useMemo, useState, useTransition } from "react";
import { ChevronLeft, Package, Plus, Search } from "lucide-react";
import { saveScannedFood } from "@/app/actions";
import { reach } from "@/lib/reach";
import { basisLabel, type Food } from "@/lib/food";
import { searchNamed } from "@/lib/search";
import { FoodPicker, type PickerStep } from "@/components/food-picker";
import { EditFoodSheet } from "@/components/edit-food-sheet";
import { FoodSourceBadge } from "@/components/food-source-badge";
import { OffNotice } from "@/components/off-notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ShowMore, usePaged } from "@/components/show-more";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { liftForKeyboard } from "@/lib/sheet";
import { useSwipe } from "@/lib/swipe";
import { useBack } from "@/lib/back";
import { useScreenRouter } from "@/lib/offline";
import { PAGE_WIDE, ROW_PAIRS, SURFACE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

/** Matches the add sheet: the search field and the first results without
 * burying the shelf, and vaul's keyboard handling comes with the snap points. */
const SNAP_POINTS = [0.6, 1] as const;

/**
 * The foods you have saved, and the way to save one without eating it.
 *
 * Every other path into the catalog runs through logging -- you scan a barcode
 * because you are about to write an entry, and the row lands as a side effect
 * of that entry (S3). Standing in an aisle with a packet you are not eating
 * today had no path at all, and a food saved anyway had nowhere to be seen
 * afterwards. This is both: the shelf, and the scanner pointed at it rather
 * than at a meal.
 */
export function FoodShelf({ foods }: { foods: Food[] }) {
  const [query, setQuery] = useState("");
  const [step, setStep] = useState<PickerStep | null>(null);
  const [snap, setSnap] = useState<number | string | null>(SNAP_POINTS[0]);
  const [editing, setEditing] = useState<Food | null>(null);
  const [, startSave] = useTransition();

  // Unfiltered, the shelf is a LIST rather than a search: `searchNamed` scores
  // nothing against an empty query and returns nothing, which is right where a
  // sheet should stay quiet until you type and wrong here, where the whole
  // point is seeing what you have saved.
  const results = useMemo(
    () => (query.trim() === "" ? foods : searchNamed(foods, query)),
    [foods, query],
  );
  const page = usePaged(results, query);
  const mine = useMemo(() => new Set(foods.map((f) => f.id)), [foods]);
  // A recipe is corrected on its own page, not in the sheet a food opens here.
  const savedLast = useMemo(() => foods.filter((f) => f.source !== "recipe").slice(0, 8), [foods]);

  function open() {
    setStep({ kind: "search" });
    setSnap(SNAP_POINTS[0]);
  }

  /** Steps that need the whole screen take it -- the camera wants the height. */
  function go(next: PickerStep) {
    setStep(next);
    if (next.kind !== "search") setSnap(1);
  }

  /**
   * The end of the picker, where the log would have asked for a quantity.
   *
   * A row already on the shelf opens for correction instead of being written
   * twice; a Health Canada hit was saved by the lookup that produced it, and a
   * label was saved by the reader. Only an Open Food Facts result arrives here
   * unwritten (S3).
   */
  function keep(food: Food, scanned: boolean) {
    if (mine.has(food.id)) {
      setStep(null);
      setEditing(food);
      return;
    }
    startSave(async () => {
      if (scanned) {
        const res = await reach(saveScannedFood(food));
        if (res.error) {
          toast.error(res.error);
          return;
        }
      }
      setStep(null);
      toast.success(`Saved ${food.name}`);
    });
  }

  const router = useScreenRouter();
  const goBack = useBack("/log");

  const back = useSwipe({ onRight: goBack });

  return (
    <>
      <main className={cn(PAGE_WIDE, "touch-pan-y")} {...back}>
        <header className="flex items-center gap-1 py-1">
          <Button size="icon-xl" variant="ghost" aria-label="Back to the log" onClick={goBack}>
            <ChevronLeft className="size-5" />
          </Button>
          <h1 className="flex-1 text-sm font-medium">My foods</h1>
          <Button size="sm" variant="ghost" className="h-11" onClick={open}>
            <Plus className="size-4" /> Add
          </Button>
        </header>

        {foods.length === 0 && (
          <Empty className="py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Package />
              </EmptyMedia>
              <EmptyTitle>Nothing saved yet</EmptyTitle>
              <EmptyDescription>
                Scan a barcode or photograph a label and the food is yours to log later —
                today, next week, or never. Nothing here is a meal.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {foods.length > 0 && (
          <>
            <div className="mb-2">
              <InputGroup className="h-11">
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
                <InputGroupInput
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${foods.length} saved`}
                  autoComplete="off"
                  enterKeyHint="search"
                  className="text-base"
                />
              </InputGroup>
            </div>

            <Card className={cn(SURFACE, "overflow-hidden")}>
              {results.length === 0 && (
                <Empty className="py-6">
                  <EmptyHeader>
                    <EmptyTitle className="text-sm font-normal text-muted-foreground">
                      No match for &ldquo;{query}&rdquo;.
                    </EmptyTitle>
                  </EmptyHeader>
                </Empty>
              )}
              <ul className={cn("divide-y divide-border", ROW_PAIRS)}>
                {page.visible.map((f) => (
                  // A grid, so a short row can be tapped down to the line it shares with a tall one.
                  <li key={f.id} className="grid grid-cols-1">
                    <Item asChild size="sm" className="content-start rounded-none px-4 py-3 active:bg-accent">
                      {/* Tapping opens the correction sheet: the shelf is where
                          a number read off a crowded packet gets fixed, and
                          that was reachable only mid-log. */}
                      <button
                        // A recipe's numbers come from its ingredients, so it is
                        // corrected in the recipe rather than here.
                        onClick={() =>
                          f.source === "recipe"
                            ? router.push(`/recipes/${f.id.replace(/^recipe_/, "")}`)
                            : setEditing(f)
                        }
                        className="text-left"
                      >
                        <ItemContent className="min-w-0">
                          <ItemTitle className="font-normal">{f.name}</ItemTitle>
                          <ItemDescription className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            <span>
                              {Math.round(f.kcal).toLocaleString()} cal per {basisLabel(f)}
                            </span>
                            <FoodSourceBadge source={f.source} />
                          </ItemDescription>
                        </ItemContent>
                      </button>
                    </Item>
                  </li>
                ))}
              </ul>
              <ShowMore paged={page} />
              <OffNotice foods={page.visible} className="border-t border-border px-4 py-3" />
            </Card>
          </>
        )}
      </main>

      <Drawer
        open={step !== null}
        onOpenChange={(isOpen) => setStep(isOpen ? { kind: "search" } : null)}
        snapPoints={[...SNAP_POINTS]}
        activeSnapPoint={snap}
        setActiveSnapPoint={setSnap}
        // A drag down must not discard a read label.
        dismissible={step?.kind !== "label"}
        onStepBack={step === null || step.kind === "search" ? undefined : () => go({ kind: "search" })}
      >
        <DrawerContent snapped onFocusCapture={liftForKeyboard(setSnap)}>
          <DrawerHeader className="px-5 pb-2 pt-0">
            <DrawerTitle className="text-base">Save a food</DrawerTitle>
            <DrawerDescription className="sr-only">
              Scan a barcode or photograph a label to keep the food without logging it.
            </DrawerDescription>
          </DrawerHeader>

          {step && (
            <FoodPicker
              foods={foods}
              recent={savedLast}
              recentTitle="Recently saved"
              step={step}
              onStep={go}
              onPick={keep}
            />
          )}
        </DrawerContent>
      </Drawer>

      <EditFoodSheet
        food={editing}
        onOpenChange={(isOpen) => !isOpen && setEditing(null)}
        onSaved={() => setEditing(null)}
        onDeleted={() => setEditing(null)}
      />
    </>
  );
}
