"use client";

import Link from "next/link";
import { AwayTimer } from "@/components/AwayTimer";
import { useState } from "react";
import { ChevronDown, Copy, Heart, Search, Star, Trash2, Wine, X } from "lucide-react";
import { AmountRow } from "@/components/AmountRow";
import { BackupPanel } from "@/components/BackupPanel";
import { Stars } from "@/components/Diary";
import { FavoriteButton } from "@/components/FavoriteButton";
import { Glass } from "@/components/Glass";
import { GlassDiagram } from "@/components/GlassDiagram";
import { GuidedMix } from "@/components/GuidedMix";
import { Ingredients } from "@/components/Ingredients";
import { Method } from "@/components/Method";
import { Empty, Logged } from "@/components/MyBar";
import { MoreFilters } from "@/components/MoreFilters";
import { Notice } from "@/components/Notice";
import { QuickNote } from "@/components/OrderForm";
import { PantryStatus } from "@/components/PantryStatus";
import { PouringTicket } from "@/components/PouringTicket";
import { DrinkRow, SearchOption } from "@/components/rows";
import { openSearch } from "@/components/SearchPalette";
import { Segment } from "@/components/Segment";
import { ShareCard } from "@/components/ShareCard";
import { ShelfGlass } from "@/components/ShelfGlass";
import { Logo, SiteFooter } from "@/components/SiteFooter";
import { ITEM, OrderLink } from "@/components/SiteNav";
import { SmallGlass } from "@/components/SmallGlass";
import { StepTimer as TimerButton } from "@/components/StepTimer";
import { SurpriseMe } from "@/components/SurpriseMe";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogFooter, DialogPopup, DialogTitle } from "@/components/ui/dialog";
import { SearchField } from "@/components/ui/field";
import { FilterLink } from "@/components/ui/filter-link";
import { Tabs, TabsList, TabsTab } from "@/components/ui/tabs";
import { toastManager } from "@/components/ui/toast";
import { openMyBarDrawer } from "@/lib/bar-store";
import { EMPTY_PARTIAL } from "@/lib/domain/partial";
import { MOODS } from "@/lib/domain/vocabulary";
import { drinkLine } from "@/lib/drink-line";
import { useCountdowns, type Clocks } from "@/lib/timers";
import type { Exhibit, Specimen, WallProps } from "@/components/specimens/Wall";

const LONG_CN = "一杯名字特别长的酒：烟熏菠萝与正山小种 Old Fashioned";
const LONG_EN = "Smoky Pineapple & Lapsang Souchong Old Fashioned No. 3";
const nothing = () => {};

/** The four states every control has. */
const four = (node: React.ReactNode, target?: string): Specimen[] => [
  { state: "default", node },
  { state: "hover", node, target, force: "hover" },
  { state: "press", node, target, force: "press" },
  { state: "focus", node, target, force: "focus" },
];

export function exhibits({ locale, dict, drinks, recipe }: WallProps): Exhibit[] {
  const cn = locale === "cn";
  const LONG = cn ? LONG_CN : LONG_EN;
  const drink = drinks.find((item) => item.slug === "gin-tonic") ?? drinks[0];
  const other = drinks.find((item) => item.slug === "hot-toddy") ?? drinks[1];
  const line = drinkLine(drink, dict, locale);

  const button = (props: ButtonProps, label: string, icon?: React.ReactNode): Specimen[] => [
    ...four(<Button {...props}>{icon}{label}</Button>),
    { state: "disabled", node: <Button {...props} disabled>{icon}{label}</Button> },
    { state: "loading", node: <Button {...props} loading>{icon}{label}</Button> },
    { state: "short", node: <Button {...props}>{cn ? "好" : "OK"}</Button> },
    { state: "long", node: <Button {...props} className="max-w-full">{LONG}</Button> },
  ];
  const mood = (checked: boolean, label = dict.options.moods.unwind.label) => (
    <label className="mood-word relative">
      <input type="radio" checked={checked} onChange={nothing} className="absolute inset-0 cursor-pointer opacity-0" />
      {label}
    </label>
  );
  const choice = (checked: boolean, label: string = dict.vocab.spirits.gin) => (
    <label className="choice">
      <input type="checkbox" checked={checked} onChange={nothing} />
      <span>{label}</span>
    </label>
  );
  const choices = (label?: string): Specimen[] => [
    ...four(choice(false, label)),
    { state: "selected", node: choice(true, label) },
    { state: "selected-focus", node: choice(true, label), force: "focus" },
    { state: "short", node: choice(false, cn ? "苦" : "Dry") },
    { state: "long", node: choice(false, LONG) },
  ];
  const segment = <Segment label="x" value={1} onChange={nothing} options={[1, 2, 4].map((value) => ({ value, label: dict.recipe.servingOption.replace("{n}", String(value)) }))} />;
  const tabs = (count: number) => (
    <Tabs value="favorites">
      <TabsList>
        <TabsTab value="favorites">{dict.bar.favoritesTab}<span className="num font-sans text-sm font-normal">{count}</span></TabsTab>
        <TabsTab value="poured">{dict.bar.pouredTab}</TabsTab>
        <TabsTab value="pantry">{dict.bar.pantryTab}</TabsTab>
      </TabsList>
    </Tabs>
  );
  const doors = (
    <nav className="doors !mx-0">
      <Link href="#wall" aria-current className="paper">{dict.gallery.all}</Link>
      {MOODS.map((code) => <Link key={code} href={`#${code}`} data-mood={code}>{dict.options.moods[code].label}</Link>)}
    </nav>
  );
  const tick = (checked: boolean) => <input type="checkbox" className="tick" checked={checked} onChange={nothing} aria-label="tick" />;
  const remove = <Button size="icon" variant="ghost" aria-label="x"><Trash2 aria-hidden /></Button>;
  const favourite = (name: string, extra?: React.ReactNode, image = drink.imageUrl) => (
    <ul><DrinkRow href="#wall" name={name} image={image} mood={drink.mood} action={remove}><span className="block text-sm text-note">{line}</span>{extra}</DrinkRow></ul>
  );
  const poured = (name: string, extra?: React.ReactNode, below?: React.ReactNode) => (
    <ul><DrinkRow href="#wall" name={name} mood="romantic" action={remove} below={below}>{extra}</DrinkRow></ul>
  );
  const shelf = (name: string, image: string | null = drink.imageUrl) => (
    <ul className="shelf !grid-cols-1">
      <ShelfGlass href="#wall" name={name} line={line} glass={drink.servingGlass} imageUrl={image} mood={drink.mood}
        corner={<FavoriteButton compact t={dict.bar} drink={{ slug: `specimen-${name}`, name, mood: drink.mood, baseSpirit: drink.baseSpirit, alcoholLevel: drink.alcoholLevel, imageUrl: null }} />} />
    </ul>
  );
  const option = (active: boolean, name = drink.name) => <ul><SearchOption id="s" name={name} line={line} drink={drink} active={active} /></ul>;
  const filter = (active: boolean) => <ul><SearchOption id="f" name={dict.vocab.spirits.gin} line={dict.recipe.spirit} active={active} /></ul>;
  const amounts = (rows: [string, string, string | null][]) => (
    <ul className="amounts">{rows.map(([name, amount, unit]) => <AmountRow key={name} name={name} amount={amount} unit={unit} />)}</ul>
  );
  const heart = (slug: string, compact: boolean) => (
    <FavoriteButton compact={compact} t={dict.bar} drink={{ slug: `specimen-${slug}`, name: drink.name, mood: drink.mood, baseSpirit: drink.baseSpirit, alcoholLevel: drink.alcoholLevel, imageUrl: null }} />
  );
  const timer = <StepTimer seconds={30} t={dict.recipe} />;
  const search = (value: string) => <SearchField type="search" value={value} onChange={nothing} placeholder={dict.gallery.searchPlaceholder} clear={dict.gallery.clearSearch} className="-ms-2.5 ps-2.5 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-ink" />;
  const ingredient = (name: string, substitute: string | null) => ({ ...recipe.ingredients[0], name, substitute });
  const ingredients = (items: RecipeItems) => <Ingredients drinkKey="specimen" recipe={{ ...recipe, ingredients: items }} servings={1} onServings={nothing} measure="as-written" onMeasure={nothing} t={dict.recipe} />;

  return [
    {
      id: "type", name: "文字", width: "xl",
      specimens: [
        {
          state: "default",
          node: (
            <div>
              <h1 className="text-title">{recipe.name}</h1>
              <p className="display mt-1 text-name font-normal text-note">{recipe.altName}</p>
              <p className="mt-5 max-w-[32em] text-lg">{recipe.description}</p>
              <h2 className="mt-8 text-section">{dict.recipe.ingredients}</h2>
              <p className="mt-2">{dict.detail.back}</p>
              <p className="mt-1 text-note">{dict.gallery.resultCount.replace("{n}", "1234567890")}</p>
              <p className="mt-1">威士忌 45 ml，配 Campari 和 2 滴苦精，搅 30 秒。</p>
            </div>
          ),
        },
      ],
    },
    {
      id: "room", name: "颜色", width: "s",
      specimens: MOODS.map((code) => ({
        state: code,
        node: (
          <div data-mood={code} className="w-full bg-field p-4 text-ink">
            <p className="display text-section">{dict.options.moods[code].label}</p>
            <p>{dict.questions.ready}</p>
            <p className="mt-2 border-t border-rule pt-2 text-note">{line}</p>
          </div>
        ),
      })),
    },
    {
      id: "icon", name: "图标", width: "m",
      specimens: [
        {
          state: "default",
          node: (
            <div className="flex items-center gap-4">
              <Star className="size-4 fill-current" /><Copy className="size-[18px]" /><Search className="size-5" /><Wine className="size-5" /><Heart className="size-5" /><ChevronDown className="size-5" /><Star className="size-6" />
            </div>
          ),
        },
      ],
    },

    { id: "button-main", name: "主按钮", mood: "unwind", specimens: button({}, dict.nav.shake) },
    { id: "button-quiet", name: "次按钮（大）", mood: "unwind", specimens: button({ variant: "quiet" }, dict.drink.again) },
    { id: "button-ghost", name: "弱按钮（大）", mood: "reflect", specimens: button({ variant: "ghost" }, dict.guided.allIngredients) },
    { id: "button-sm", name: "小主按钮", specimens: button({ size: "sm" }, dict.bar.browseMenu) },
    { id: "button-sm-quiet", name: "小次按钮，带图标", specimens: button({ size: "sm", variant: "quiet" }, dict.detail.copyLink, <Copy aria-hidden />) },
    { id: "button-sm-ghost", name: "小弱按钮，带图标", specimens: button({ size: "sm", variant: "ghost" }, dict.recipe.copyIngredients, <Copy aria-hidden />) },
    { id: "button-delete", name: "删除按钮", specimens: button({ size: "sm", variant: "destructive" }, dict.bar.deleteDo) },
    { id: "button-link", name: "文字按钮", mood: "unwind", specimens: button({ size: "inline", variant: "link" }, dict.questions.reset) },
    { id: "button-icon", name: "图标按钮", specimens: [
      ...four(<Button size="icon" variant="ghost" aria-label="x"><X aria-hidden /></Button>),
      { state: "disabled", node: <Button size="icon" variant="ghost" aria-label="x" disabled><X aria-hidden /></Button> },
      { state: "loading", node: <Button size="icon" variant="ghost" aria-label="x" loading><X aria-hidden /></Button> },
    ] },
    { id: "nav-item", name: "顶栏链接", mood: "unwind", specimens: [
      ...four(<Link href="#wall" className={ITEM}>{dict.nav.menu}</Link>),
      { state: "selected", node: <Link href="#wall" aria-current="page" className={`${ITEM} underline-offset-[0.45em] aria-[current=page]:font-semibold aria-[current=page]:underline aria-[current=page]:decoration-2`}>{dict.nav.menu}</Link> },
    ] },
    { id: "text-link", name: "正文里的链接", specimens: four(<p>{dict.drink.publishedNote} <Link href="#wall" className="underlined in-line">{dict.drink.viewPublic}</Link></p>) },
    { id: "favourite", name: "收藏按钮", specimens: [
      ...four(heart("a", false)), { state: "selected", node: heart("b", false), press: '[aria-pressed="false"]' },
    ] },
    { id: "favourite-icon", name: "收藏心形", mood: "unwind", specimens: [
      ...four(heart("c", true)), { state: "selected", node: heart("d", true), press: '[aria-pressed="false"]' },
    ] },

    { id: "mood-word", name: "心情字", mood: "unwind", specimens: [
      ...four(mood(false)), { state: "selected", node: mood(true) }, { state: "selected-focus", node: mood(true), force: "focus" },
      { state: "short", node: mood(false, "静") }, { state: "long", node: mood(false, cn ? "久别重逢之夜" : "Homecoming") },
    ] },
    { id: "choice-room", name: "选项（房间里）", mood: "unwind", specimens: choices() },
    { id: "choice-paper", name: "选项（纸上）", specimens: choices() },
    { id: "segment", name: "分段选择", width: "m", specimens: [
      ...four(segment, "label:nth-of-type(2) input"), { state: "selected-focus", node: segment, force: "focus" },
      { state: "long", node: <Segment label="x" value="default" onChange={nothing} options={(["default", "light", "strong"] as const).map((value) => ({ value, label: dict.gallery.sorts[value] }))} /> },
    ] },
    { id: "tabs", name: "页签", width: "m", specimens: [
      ...four(tabs(3), "[role=tab]:nth-child(2)"), { state: "selected-focus", node: tabs(3), force: "focus" }, { state: "long", node: tabs(60) },
    ] },
    { id: "door", name: "心情门", width: "xl", specimens: four(doors, "a:nth-child(3)") },
    { id: "filter-link", name: "筛选值", specimens: [
      ...four(<FilterLink href="#wall" current={false}>{dict.vocab.spirits.gin}</FilterLink>),
      { state: "selected", node: <FilterLink href="#wall" current>{dict.vocab.spirits.gin}</FilterLink> },
    ] },
    { id: "quick-note", name: "快速补充", mood: "unwind", specimens: [
      ...four(<div className="-ms-3"><QuickNote note={dict.questions.quickNotes[0]} taken={false} /></div>),
      { state: "selected", node: <div className="-ms-3"><QuickNote note={dict.questions.quickNotes[0]} taken /></div> },
    ] },
    { id: "tick", name: "勾选框", specimens: [
      ...four(tick(false)), { state: "selected", node: tick(true) }, { state: "selected-focus", node: tick(true), force: "focus" },
    ] },
    { id: "stars", name: "评分", width: "m", specimens: [
      ...four(<Stars rating={0} t={dict.bar} />, "button:nth-of-type(4)"), { state: "selected", node: <Stars rating={3} t={dict.bar} /> },
    ] },
    { id: "timer", name: "步骤计时", width: "m", specimens: [
      ...four(timer), { state: "running", node: timer, press: "button" },
    ] },

    { id: "field-order", name: "点单备注", mood: "unwind", width: "m", specimens: [
      ...four(<textarea rows={1} placeholder={dict.questions.notesPlaceholder} className="field" />),
      { state: "short", node: <textarea rows={1} value={cn ? "少冰" : "no ice"} onChange={nothing} className="field" /> },
      { state: "long", node: <textarea rows={1} value={`${LONG_CN} ${LONG_EN} ${LONG_CN}`} onChange={nothing} className="field" /> },
    ] },
    { id: "field-diary", name: "喝后笔记", width: "m", specimens: [
      ...four(<textarea rows={2} placeholder={dict.bar.notePlaceholder} className="field min-h-20" />),
      { state: "long", node: <textarea rows={2} value={`${LONG_CN} ${LONG_EN} ${LONG_CN}`} onChange={nothing} className="field min-h-20" /> },
    ] },
    { id: "field-search", name: "酒单搜索", width: "m", specimens: [
      ...four(search(""), "input"), { state: "short", node: search("gin") }, { state: "long", node: search(LONG) },
    ] },

    { id: "shelf-glass", name: "吧台上的一杯", width: "s", specimens: [
      ...four(shelf(drink.name)), { state: "no-photo", node: shelf(cn ? "无图" : "No photo", null) }, { state: "long", node: shelf(LONG, other.imageUrl) },
    ] },
    { id: "small-glass", name: "小杯子", specimens: [
      { state: "default", node: <SmallGlass src={drink.imageUrl} mood={drink.mood} /> },
      { state: "wide", node: <SmallGlass src={other.imageUrl} mood={other.mood} /> },
      { state: "no-photo", node: <SmallGlass src={null} mood="blue" /> },
    ] },
    { id: "row-favourite", name: "收藏的一行", width: "m", specimens: [
      ...four(favourite(drink.name)),
      { state: "logged", node: favourite(drink.name, <Logged entry={{ madeCount: 3, rating: 4, note: cn ? "下次少半勺糖浆" : "Half the syrup next time" }} t={dict.bar} />) },
      { state: "taken", node: <ul><DrinkRow gone href="#wall" name={drink.name} image={drink.imageUrl} mood={drink.mood} action={<Button size="sm" variant="ghost" className="px-2.5">{dict.bar.undo}</Button>}><span className="block text-sm text-note">{dict.bar.removedSaved}</span></DrinkRow></ul> },
      { state: "long", node: favourite(LONG) },
    ] },
    { id: "row-poured", name: "调过的一行", width: "m", specimens: [
      ...four(poured(drink.name)),
      { state: "asking", node: poured(drink.name, undefined, (
        <div className="pb-3">
          <p>{dict.bar.deleteConfirm.replace("{name}", drink.name)}</p>
          <div className="mt-3 flex gap-2.5"><Button size="sm" variant="quiet">{dict.bar.deleteKeep}</Button><Button size="sm" variant="destructive">{dict.bar.deleteDo}</Button></div>
        </div>
      )) },
      { state: "long", node: poured(LONG) },
    ] },
    { id: "row-recent", name: "首页「你调过的」一行", width: "m", specimens: [
      ...four(<ul><DrinkRow href="#wall" name={drink.name} mood="celebrate" /></ul>),
      { state: "empty", node: <ul><DrinkRow href="#wall" name={dict.home.pending} mood="blue" /></ul> },
      { state: "long", node: <ul><DrinkRow href="#wall" name={LONG} mood="spark" /></ul> },
    ] },
    { id: "search-option", name: "搜索结果", width: "m", specimens: [
      { state: "default", node: option(false) }, { state: "selected", node: option(true) }, { state: "long", node: option(false, LONG) },
    ] },
    { id: "filter-option", name: "搜索里的条件", width: "m", specimens: [
      { state: "default", node: filter(false) }, { state: "selected", node: filter(true) },
    ] },
    { id: "amounts", name: "用量行", width: "m", specimens: [
      { state: "default", node: amounts(recipe.ingredients.map((item) => [item.name, item.amount, item.unit])) },
      { state: "mixed", node: amounts([["金酒", "45", "ml"], ["糖浆", "7.5", "ml"], ["Angostura", "2", cn ? "滴" : "dashes"], ["汤力水", cn ? "加满" : "to top", null], ["橙皮", "1", null]]) },
      { state: "long", node: amounts([[LONG, "1 1/2", "oz"], ["盐", "1", cn ? "小撮" : "pinch"]]) },
    ] },
    { id: "ingredients", name: "原料表", width: "l", specimens: [
      ...four(ingredients(recipe.ingredients), ".tick"),
      { state: "selected", node: ingredients(recipe.ingredients), press: ".tick" },
      { state: "long", node: ingredients([ingredient(LONG, LONG), ...recipe.ingredients.slice(1)]) },
    ] },
    { id: "method", name: "做法", width: "l", specimens: [
      { state: "default", node: <Steps recipe={recipe} t={dict.recipe} /> },
      { state: "short", node: <Steps recipe={{ ...recipe, steps: [{ stepNumber: 1, description: cn ? "加冰，搅匀。" : "Add ice. Stir.", tips: null }] }} t={dict.recipe} /> },
    ] },
    { id: "glass", name: "杯子照片", mood: "reflect", specimens: [
      { state: "default", node: <div className="h-64 w-full"><Glass src={drink.imageUrl!} alt="" sizes="200px" /></div> },
      { state: "wide", node: <div className="h-64 w-full"><Glass src={other.imageUrl!} alt="" sizes="200px" /></div> },
    ] },
    { id: "diagram", name: "剖面杯", mood: "romantic", width: "m", specimens: [
      { state: "empty", node: <div className="h-64 w-full"><GlassDiagram glass={null} items={[]} t={dict.pour} /></div> },
      { state: "default", node: <div className="h-64 w-full"><GlassDiagram glass={recipe.servingGlass} items={recipe.ingredients} t={dict.pour} /></div> },
      { state: "mixed", node: <div className="h-64 w-full"><GlassDiagram glass={cn ? "高球杯" : "Highball glass"} items={[{ name: LONG, amount: "45", unit: "ml" }, { name: cn ? "柠檬汁" : "Lemon juice", amount: "20", unit: "ml" }, { name: cn ? "汤力水" : "Tonic water", amount: cn ? "加满" : "to top", unit: null }]} t={dict.pour} /></div> },
    ] },
    { id: "empty", name: "空的吧台", width: "m", specimens: [
      { state: "empty", node: <Empty text={dict.bar.emptyFavorites}><Button size="sm">{dict.bar.browseMenu}</Button></Empty> },
    ] },
    { id: "backup", name: "备份", width: "m", specimens: [
      { state: "default", node: <BackupPanel labels={dict.backup} /> },
    ] },
    { id: "ticket", name: "正在写的单子", mood: "reflect", width: "xl", specimens: [
      { state: "empty", node: <PouringTicket partial={EMPTY_PARTIAL} stage={null} mood={null} t={dict.pour} /> },
      { state: "loading", node: <PouringTicket partial={{ ...EMPTY_PARTIAL, name: recipe.name, description: recipe.description, servingGlass: recipe.servingGlass, ingredients: recipe.ingredients, steps: recipe.steps }} stage="drafting" mood={null} t={dict.pour} /> },
      { state: "lost", node: <PouringTicket partial={EMPTY_PARTIAL} stage={null} mood={null} lost t={dict.pour} /> },
    ] },
    { id: "nav-order", name: "顶栏的下单按钮", specimens: four(<OrderLink href="#wall">{dict.nav.shake}</OrderLink>) },
    { id: "footer", name: "页脚", width: "xl", specimens: four(<SiteFooter locale={locale} dict={dict} />, "li a") },
    { id: "logo", name: "标志", mood: "unwind", specimens: four(<Logo locale={locale} dict={dict} />) },
    { id: "back-link", name: "单独一行的链接", specimens: four(<Button variant="link" size="inline" render={<Link href="#wall" />}>{dict.detail.back}</Button>) },
    { id: "summary", name: "更多条件", width: "m", specimens: [
      ...four(<MoreFilters label={dict.gallery.more} chosen="">{null}</MoreFilters>),
      { state: "selected", node: <MoreFilters label={dict.gallery.more} chosen={cn ? "：低度、金酒" : ": Light, Gin"}><p>…</p></MoreFilters> },
    ] },
    { id: "pantry", name: "酒柜够不够", width: "m", specimens: [
      { state: "default", node: <PantryStatus recipe={recipe} locale={locale} dict={dict} /> },
      { state: "empty", node: <PantryStatus recipe={{ ...recipe, baseSpirit: "none" }} locale={locale} dict={dict} /> },
    ] },
    { id: "timer-done", name: "计时结束", width: "m", specimens: [{ state: "done", node: <StepTimer seconds={1} t={dict.recipe} />, press: "button" }] },
    { id: "away-timer", name: "看不见的计时", width: "m", specimens: [
      { state: "running", node: <div className="paper inline-block rounded-md shadow-float"><AwayTimer step={1} clock={AWAY} done={dict.recipe.timerDone} label={dict.guided.timerAt} /></div> },
      { state: "done", node: <div className="paper inline-block rounded-md shadow-float"><AwayTimer step={1} clock={{ ...AWAY, remaining: 0, finished: true }} done={dict.recipe.timerDone} label={dict.guided.timerAt} /></div> },
    ] },
    { id: "notice", name: "没有东西可看的页", width: "xl", specimens: [
      { state: "missing", node: <Notice title={dict.notFound.title} body={dict.notFound.body}><Button>{dict.notFound.home}</Button></Notice> },
      { state: "error", node: <Notice title={dict.pour.failedTitle} body={dict.pour.failedBody}><Button>{dict.pour.retry}</Button><Button variant="quiet">{dict.pour.edit}</Button><p className="w-full font-semibold">{dict.questions.errors.rateLimited}</p></Notice> },
    ] },
    { id: "overlays", name: "浮在上面的（点开看）", width: "l", specimens: [{ state: "default", node: <Overlays locale={locale} dict={dict} drinks={drinks} recipe={recipe} /> }] },
  ];
}

function Steps({ recipe, t }: { recipe: WallProps["recipe"]; t: WallProps["dict"]["recipe"] }) {
  return <Method recipe={recipe} clocks={useCountdowns(useState<Clocks>({}))} t={t} />;
}

const AWAY = { remaining: 18, running: true, finished: false, active: true, toggle: nothing, reset: nothing };

/** A timer with a clock of its own. */
function StepTimer({ seconds, t }: { seconds: number; t: WallProps["dict"]["recipe"] }) {
  const { countdown } = useCountdowns(useState<Clocks>({}));
  return <TimerButton seconds={seconds} timer={countdown(0, seconds)} t={t} />;
}

/** What floats cannot hang on a wall: each button opens the real thing in one state. */
function Overlays({ locale, dict, drinks, recipe }: WallProps) {
  const [open, setOpen] = useState<"confirm" | "guided" | null>(null);
  const clocks = useCountdowns(useState<Clocks>({}));
  const toast = (id: string, options: Parameters<typeof toastManager.add>[0]) => (
    <Button key={id} size="sm" variant="quiet" data-open={id} onClick={() => toastManager.add({ timeout: 0, ...options })}>{id}</Button>
  );
  const name = locale === "cn" ? LONG_CN : LONG_EN;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {toast("toast-success", { title: dict.detail.copied, type: "success" })}
      {toast("toast-info", { title: dict.bar.deleted.replace("{name}", "Negroni"), type: "info" })}
      {toast("toast-error", { title: dict.drink.actionFailed, type: "error" })}
      {toast("toast-action", { title: dict.bar.pourFailed.replace("{name}", name), type: "error", actionProps: { children: dict.bar.pourFailedOpen } })}
      {toast("toast-long", { title: dict.bar.deleted.replace("{name}", name), type: "info" })}
      <Button size="sm" variant="quiet" data-open="search" onClick={openSearch}>search</Button>
      <Button size="sm" variant="quiet" data-open="bar" onClick={() => openMyBarDrawer("favorites")}>bar</Button>
      <Button size="sm" variant="quiet" data-open="confirm" onClick={() => setOpen("confirm")}>confirm</Button>
      <Button size="sm" variant="quiet" data-open="guided" onClick={() => setOpen("guided")}>guided</Button>
      <span data-open="surprise"><SurpriseMe locale={locale} drinks={drinks} dict={dict} /></span>
      <span data-open="share"><ShareCard recipe={recipe} imageUrl={drinks.find((drink) => drink.slug === "boulevardier")?.imageUrl ?? null} mood="reflect" name="x" publicPath={null} dict={dict} /></span>
      <Dialog open={open === "confirm"} onOpenChange={() => setOpen(null)}>
        <DialogPopup closeLabel={dict.bar.close}>
          <DialogTitle>{dict.drink.withdrawAsk}</DialogTitle>
          <DialogDescription>{dict.drink.withdrawNote}</DialogDescription>
          <DialogFooter>
            <Button variant="quiet" onClick={() => setOpen(null)}>{dict.drink.withdrawKeep}</Button>
            <Button onClick={() => setOpen(null)}>{dict.drink.withdrawConfirm}</Button>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
      {open === "guided" && <GuidedMix open clocks={clocks} sound onSound={nothing} drinkKey="specimen" recipe={recipe} mood="reflect" imageUrl={null} servings={1} onServings={nothing} measure="as-written" onClose={() => setOpen(null)} dict={dict} />}
    </div>
  );
}

type RecipeItems = WallProps["recipe"]["ingredients"];
