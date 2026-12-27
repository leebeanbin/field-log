  const ICONS = {
    star: ["M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"],
    settings: ["M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z", "M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0"],
    camera: ["M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z", "M15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0"],
    alert: ["M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0", "M12 8v4", "M12 16h.01"],
    plus: ["M5 12h14", "M12 5v14"],
    x: ["M18 6 6 18", "m6 6 12 12"],
    mic: ["M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z", "M19 10v2a7 7 0 0 1-14 0v-2", "M12 19v3"],
    check: ["M20 6 9 17l-5-5"],
    chevron: ["m9 18 6-6-6-6"],
    clock: ["M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0", "M12 6v6l4 2"],
    copy: ["M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z", "M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"],
    sparkles: ["M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.13-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.13a.5.5 0 0 1 .96 0L14.06 8.5A2 2 0 0 0 15.5 9.94l6.13 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.13a.5.5 0 0 1-.96 0z", "M20 3v4", "M22 5h-4"],
    loader: ["M21 12a9 9 0 1 1-6.22-8.56"],
    mail: ["M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z", "m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"],
    receipt: ["M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z", "M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8", "M12 17.5v-11"],
    image: ["M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z", "M9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4", "m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"],
    undo: ["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5"],
    file: ["M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z", "M14 2v4a2 2 0 0 0 2 2h4"],
    home: ["M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8", "M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"],
    wallet: ["M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1", "M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"],
    share: ["M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8", "m16 6-4-4-4 4", "M12 2v13"],
    download: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "m7 10 5 5 5-5", "M12 15V3"],
    pen: ["M12 20h9", "M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"],
    left: ["m15 18-6-6 6-6"],
    help: ["M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0", "M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3", "M12 17h.01"],
    food: ["M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2", "M7 2v20", "M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"],
    car: ["M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2", "M9 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0", "M9 17h6", "M19 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0"],
    bed: ["M2 4v16", "M2 8h18a2 2 0 0 1 2 2v10", "M2 17h20", "M6 8v9"],
    dots: ["M12 12h.01", "M19 12h.01", "M5 12h.01"],
    pause: ["M14 4h4v16h-4z", "M6 4h4v16H6z"],
    search: ["m21 21-4.34-4.34", "M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0"],
    chart: ["M3 3v16a2 2 0 0 0 2 2h16", "M18 17V9", "M13 17V5", "M8 17v-3"],
    list: ["M8 6h13", "M8 12h13", "M8 18h13", "M3 6h.01", "M3 12h.01", "M3 18h.01"],
    layers: ["m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z", "m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65", "m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"],
    flag: ["M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"],
  };

  // Material Symbols Rounded names for the app's icon names (ICONS above stay as the list of names the app uses).
  const MSR = { settings: "settings", camera: "photo_camera", alert: "error", plus: "add", x: "close", mic: "mic", check: "check", chevron: "chevron_right",
    clock: "schedule", copy: "content_copy", sparkles: "auto_awesome", loader: "progress_activity", mail: "mail", receipt: "receipt_long", image: "image",
    undo: "undo", file: "description", home: "home", wallet: "account_balance_wallet", share: "ios_share", download: "download", pen: "edit", left: "chevron_left",
    help: "help", food: "restaurant", car: "local_taxi", bed: "hotel", dots: "more_horiz", pause: "pause", search: "search", chart: "bar_chart",
    list: "view_timeline", layers: "layers", flag: "flag", star: "star", done: "check_circle", note: "sticky_note_2", open: "radio_button_unchecked", lock: "lock" };
  // sw (the old stroke width) picks the weight; "fill-current" in className or fill fills the shape (active / on).
  const Icon = ({ n, size = 16, className, sw = 2, fill }) => { const f = fill || /\bfill-current\b/.test(className || ""), w = sw >= 2.6 ? 600 : sw >= 2.2 ? 500 : 400;
    return html`<span aria-hidden="true" data-i=${MSR[n] || n} className=${cn("msr shrink-0", n === "sparkles" && "ai-grad", className)}
      style=${{ fontSize: size + "px", width: size + "px", height: size + "px", fontVariationSettings: `'FILL' ${f ? 1 : 0}, 'wght' ${w}, 'opsz' ${Math.max(20, Math.min(48, size))}` }} />`; };

  // Surface   page → Card (16px radius, hairline border, no shadow). A card = header row + blocks split by hairlines.
  // Action    primary = filled ink-blue, at most one per card · secondary = tinted · ghost = text · danger = tinted red.
  //           40px tall (36px small), 44px in sheet footers; never under 32px.
  // Choice    segments, chips, date tabs: the chosen one is always filled ink-blue with white bold text.
  // List      ListRow — leading mark, title + one meta line, trailing figure, chevron when it opens something.
  // Label     Eyebrow — small bold muted text above a group.  Status — Badge pill with an icon, never color alone.
  const BTN_BASE = "hit inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 select-none";

  const BTN_V = {
    default: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 hover:shadow",
    secondary: "bg-secondary text-secondary-foreground hover:bg-accent",
    outline: "border border-input bg-transparent text-primary hover:bg-tonal/40",
    ghost: "text-primary hover:bg-tonal/40",
    destructive: "bg-destructive text-primary-foreground hover:bg-destructive/90",
    "destructive-outline": "border border-destructive/50 bg-transparent text-destructive hover:bg-destructive-container", // M3 outlined: apart from the filled 저장 and the text 취소
    warning: "bg-warning-container text-warning-on hover:bg-warning/15",
    link: "text-brand underline underline-offset-4",
  };

  const BTN_S = { default: "h-10 px-5", sm: "h-9 px-4", xs: "h-8 px-3 text-xs", lg: "h-12 px-6", icon: "h-10 w-10", "icon-sm": "h-9 w-9", none: "min-h-9" };

  const Button = forwardRef(({ variant = "default", size = "default", className, children, ...p }, ref) =>
    html`<button ref=${ref} type="button" ...${p} className=${cn(BTN_BASE, variant === "ghost" && String(size).startsWith("icon") ? "text-foreground hover:bg-accent" : BTN_V[variant], BTN_S[size], className)}>${children}</button>`); // icon-only ghost buttons stay neutral (M3 standard icon button)

  const Card = ({ className, children, ...p }) => html`<section ...${p} className=${cn("overflow-hidden rounded-2xl bg-card text-card-foreground", className)}>${children}</section>`;

  const CardHeader = ({ title, desc, action, id }) => html`
    <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-4">
      <div className="min-w-0">
        <h2 id=${id} className="text-[1.375rem] font-semibold leading-7 tracking-tight">${title}</h2>
        ${desc && html`<p className="mt-1 text-sm text-muted-foreground">${desc}</p>`}
      </div>
      ${action && html`<div className="-my-1 shrink-0">${action}</div>`}
    </div>`;

  const CardContent = ({ className, children }) => html`<div className=${cn("px-4 pb-4", className)}>${children}</div>`;

  // Sheet anatomy (every modal): title + one-line description, then SheetSections (bold heading, content), then the button dock.
  const SheetSection = ({ title, hint, id, children, className }) => html`<section aria-labelledby=${id} className=${cn("grid gap-3", className)}>
    <h3 id=${id} className="text-base font-bold">${title}${hint && html` <span className="text-sm font-normal text-muted-foreground">${hint}</span>`}</h3>${children}</section>`;

  const Eyebrow = ({ children, id, className }) => html`<p id=${id} className=${cn("text-xs font-medium tracking-wide text-muted-foreground", className)}>${children}</p>`;

  const BADGE_V = {
    secondary: "bg-secondary text-secondary-foreground",
    outline: "bg-secondary text-secondary-foreground",
    success: "bg-success-container text-success-on",
    warning: "bg-warning-container text-warning-on",
    destructive: "bg-destructive-container text-destructive-on",
    brand: "bg-brand/10 text-brand",
  };

  const BADGE_ICON = { success: "check", warning: "alert", destructive: "alert", brand: "clock" };

  const Badge = ({ variant = "secondary", dot, icon, className, children }) => html`
    <span className=${cn("inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap", BADGE_V[variant], className)}>
      ${dot ? html`<span className="h-2 w-2 rounded-full" style=${{ background: dot }} />` : (icon !== false && (icon || BADGE_ICON[variant])) && html`<${Icon} n=${icon || BADGE_ICON[variant]} size=${13} sw=${2.4} />`}${children}
    </span>`;

  const FIELD = "flex w-full min-w-0 rounded-lg border border-input bg-background px-4 text-base transition-colors placeholder:text-muted-foreground disabled:opacity-50 aria-[invalid=true]:border-2 aria-[invalid=true]:border-destructive";

  const Input = forwardRef(({ className, ...p }, ref) => html`<input ref=${ref} ...${p} className=${cn(FIELD, "h-11 py-1", className)} />`);

  const Textarea = forwardRef(({ className, ...p }, ref) => html`<textarea ref=${ref} ...${p} className=${cn(FIELD, "min-h-[76px] py-3 leading-relaxed resize-none", className)} />`);

  const Field = ({ label, htmlFor, className, children, req }) => html`<div className=${cn("grid min-w-0 gap-2", className)}><label htmlFor=${htmlFor} className="text-sm font-semibold">${label}${req && html` <span className="font-medium text-destructive">(필수)</span>`}</label>${children}</div>`;

  const Progress = ({ value, tone = "bg-primary", striped, children, className, label = "진행률" }) => html`
    <div className=${cn("relative h-2.5 w-full overflow-hidden rounded-full bg-secondary", className)} role="progressbar" aria-label=${label} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(value)}>
      <div className=${cn("h-full rounded-full transition-[width] duration-300", tone, striped && "stripes")} style=${{ width: value + "%" }} />
      ${children}
    </div>`;

  const CHOSEN = "bg-tonal font-semibold text-tonal-foreground"; // M3: a selected chip or segment is light-blue tonal

  const Segmented = ({ value, options, onChange, size = "default", label, id, className }) => html`
    <div id=${id} role="group" aria-label=${label} className=${cn("inline-flex items-center gap-1 rounded-xl bg-secondary p-1", className)}>
      ${options.map((o) => html`<button key=${o} type="button" aria-pressed=${value === o} data-v=${o} onClick=${() => onChange(o)}
        className=${cn("hit inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-lg px-3 text-sm transition-colors",
          size === "sm" ? "h-8" : "h-9", value === o ? CHOSEN : "font-medium text-secondary-foreground hover:bg-background")}>${o}</button>`)}
    </div>`;

  const Chips = ({ id, label, value, options, onChange, color, multi }) => html`
    <div id=${id} role="group" aria-label=${label} className="flex flex-wrap gap-2">
      ${options.map((k) => { const on = multi ? value.includes(k) : value === k; return html`<button key=${k} type="button" aria-pressed=${on} data-v=${k} onClick=${() => onChange(multi ? k : on ? "" : k)}
        className=${cn("hit inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm transition-colors", on ? CHOSEN : "bg-secondary font-medium text-secondary-foreground hover:bg-accent")}>
        ${on ? html`<${Icon} n="check" size=${15} sw=${2.6} />` : color && html`<span className="h-2.5 w-2.5 rounded-full" style=${{ background: color(k) }} />`}${k}</button>`; })}
    </div>`;

  // Category / kind mark: a tinted square with an icon, so a row's type reads by shape as well as color.
  // Monochrome like the rest of Base: the icon tells the category, color is kept for status.
  const CAT_MARK = { 식비: ["food", "bg-background text-foreground"], 교통: ["car", "bg-background text-foreground"], 숙박: ["bed", "bg-background text-foreground"], 기타: ["dots", "bg-background text-foreground"] };

  // Leading icon of a row: a soft round chip (M3 list avatar). A tone with its own bg- keeps it (status colors);
  // otherwise the chip is the page color on a card, with the icon in ink.
  const Mark = ({ icon, tone, small }) => { const t = String(tone || ""), bg = t.split(" ").filter((c) => c.startsWith("bg-")).join(" "), fg = t.split(" ").filter((c) => !c.startsWith("bg-")).join(" ");
    return html`<span aria-hidden="true" className=${cn("grid shrink-0 place-items-center rounded-full", small ? "h-9 w-9" : "h-10 w-10", bg && !/bg-background/.test(bg) ? bg : "bg-background/90 shadow-[inset_0_0_0_1px_hsl(var(--border)/.6)]", fg || "text-foreground")}><${Icon} n=${icon} size=${small ? 18 : 20} sw=${icon === "dots" ? 2.6 : 2} className=${icon === "loader" ? "spin" : ""} /></span>`; };

  const CatMark = ({ cat, small }) => html`<${Mark} icon=${(CAT_MARK[cat] || CAT_MARK.기타)[0]} tone=${(CAT_MARK[cat] || CAT_MARK.기타)[1]} small=${small} />`;

  // One list row for everything that opens a record: receipts, issues, trips, exports.
  const RowBody = ({ lead, title, meta, value, valueSub, chevron, wrap, extra }) => html`
    ${lead}
    <span className="min-w-0 flex-1">
      <span className=${cn("block text-base font-semibold leading-snug", wrap ? "[overflow-wrap:anywhere]" : "truncate")}>${title}</span>
      ${meta && html`<span className=${cn("block text-xs text-muted-foreground", wrap ? "[overflow-wrap:anywhere]" : "truncate")}>${meta}</span>`}
      ${extra}
    </span>
    ${value != null && html`<span className="shrink-0 text-right"><span className="block text-sm font-semibold tabular-nums">${value}</span>${valueSub && html`<span className="block text-xs text-muted-foreground">${valueSub}</span>`}</span>`}
    ${chevron && html`<${Icon} n="chevron" size=${16} className="text-muted-foreground" />`}`;

  const ROW = "flex min-h-[3.5rem] w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/70 active:bg-accent disabled:opacity-50";

  const ListRow = ({ className, onClick, id, disabled, label, ...b }) => html`
    <button type="button" id=${id} disabled=${disabled} aria-label=${label} onClick=${onClick} className=${cn(ROW, className)}><${RowBody} ...${b} /></button>`;

  const List = ({ id, children, className }) => html`<ul id=${id} className=${cn("divide-y border-t", className)}>${children}</ul>`;

  const Group = ({ children }) => html`<div className="overflow-hidden rounded-2xl bg-card">${children}</div>`;

  const Empty = ({ children }) => html`<p className="mx-4 mb-4 rounded-xl bg-background px-4 py-6 text-center text-sm text-muted-foreground">${children}</p>`;

  // Open/closed state per card, remembered on this device.
  // 보기 필터: chips in groups — within a group any picked chip matches (or), across groups all must (and); nothing
  // picked = everything. Each chip shows how many rows it has, a chip with none is hidden, and the choice is kept on
  // this device (localStorage) per list. groups: [{ key, label, options: [{ k, n, all }] }] — n under the other groups'
  // choices, all in the whole list; a chip no row has is hidden, one the other choices leave empty is shown faded.
  function useFilter(id) {
    const [f, setF] = useState(() => { try { const v = JSON.parse(localStorage.getItem("f:" + id) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } });
    const put = (v) => { setF(v); try { localStorage.setItem("f:" + id, JSON.stringify(v)); } catch {} };
    const toggle = (key, k) => { const cur = f[key] || []; put({ ...f, [key]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] }); };
    const on = Object.values(f).some((v) => v && v.length);
    // pass(key, values): this row's values for that group (one or several); true when the group allows it
    const pass = (key, vals) => { const want = f[key] || []; if (!want.length) return true; const have = Array.isArray(vals) ? vals : [vals]; return have.some((v) => want.includes(v)); };
    // Someone else (기록 › 경비로 가기) may set this filter: follow it.
    useEffect(() => { const h = (e) => { if (e.detail?.id === id) setF(e.detail.v); }; window.addEventListener("filterset", h); return () => window.removeEventListener("filterset", h); }, [id]);
    return { f, toggle, clear: () => put({}), on, pass, set: put };
  }
  const setFilter = (id, v) => { try { localStorage.setItem("f:" + id, JSON.stringify(v)); } catch {} window.dispatchEvent(new CustomEvent("filterset", { detail: { id, v } })); };
  function FilterBar({ id, label, groups, flt, shown, total }) {
    const vis = groups.map((g) => ({ ...g, options: g.options.filter((o) => (o.all ?? o.n) > 0 || (flt.f[g.key] || []).includes(o.k)) })).filter((g) => g.options.length > 0);
    if (!vis.length) return null;
    return html`<div id=${id} role="group" aria-label=${label} className="no-swipe no-bar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-3">
      <button type="button" aria-pressed=${!flt.on} onClick=${flt.clear} className=${cn("hit inline-flex h-8 shrink-0 items-center rounded-full px-3 text-xs transition-colors", !flt.on ? CHOSEN : "bg-secondary font-medium text-secondary-foreground hover:bg-accent")}>전체${flt.on ? ` · ${shown}/${total}` : ""}</button>
      ${vis.map((g, gi) => html`${gi > 0 && html`<span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-border" />`}${g.options.map((o) => { const on = (flt.f[g.key] || []).includes(o.k); return html`
        <button key=${g.key + o.k} type="button" aria-pressed=${on} data-f=${g.key + ":" + o.k} onClick=${() => flt.toggle(g.key, o.k)} aria-label=${`${g.label ? g.label + " " : ""}${o.k} ${o.n}건`}
          className=${cn("hit inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs transition-colors", on ? CHOSEN : "bg-secondary font-medium text-secondary-foreground hover:bg-accent", !on && !o.n && "opacity-60")}>
          ${on && html`<${Icon} n="check" size=${13} sw=${2.8} />`}${o.k}<span className=${cn("tabular-nums", on ? "opacity-80" : "text-muted-foreground")}>${o.n}</span></button>`; })}`)}
    </div>`;
  }

  // 중요 표시: a filled star before an issue's or a note's title; StarToggle marks one from its sheet.
  const Star = () => html`<span className="sr-only">중요 </span><${Icon} n="star" size=${13} sw=${2} className="star mr-1 inline -mt-1 fill-current text-star" />`;
  // In a sheet's title row: an outline star that fills in its own color when on (with a short pop), like Gmail's.
  const StarToggle = ({ id, on, onChange }) => html`<button id=${id} type="button" aria-pressed=${!!on} aria-label=${on ? "중요 표시 끄기" : "중요 표시"} title=${on ? "중요 표시됨" : "중요 표시"} onClick=${() => onChange(!on)}
    className=${cn("hit grid h-10 w-10 place-items-center rounded-xl transition-colors", on ? "text-star hover:bg-star/10" : "text-muted-foreground hover:bg-accent hover:text-foreground")}>
    <${Icon} n="star" size=${20} sw=${1.9} className=${cn("transition-transform duration-200", on && "star-pop fill-current")} /></button>`;
  function useOpen(id, def) {
    const [open, setOpen] = useState(() => { try { const v = localStorage.getItem("open:" + id); return v == null ? def : v === "1"; } catch { return def; } });
    const set = (v) => { setOpen(v); try { localStorage.setItem("open:" + id, v ? "1" : "0"); } catch {} };
    return [open, set];
  }

  // A Card whose header toggles the detail part; `summary` stays visible either way.
  const Fold = ({ id, title, desc, action, open, onToggle, summary, children }) => html`
    <${Card} aria-labelledby=${id + "T"} id=${id}>
      <div className="flex items-start gap-2 px-4 pb-3 pt-4">
        <h2 className="min-w-0 flex-1 text-[1.375rem] font-semibold leading-7 tracking-tight">
          <button type="button" aria-expanded=${open} aria-controls=${id + "B"} onClick=${() => onToggle(!open)}
            className="group -m-2 flex min-h-11 w-[calc(100%+0.75rem)] items-start gap-2 rounded-lg p-2 text-left">
            <span className="min-w-0 flex-1">
              <span id=${id + "T"} className="block">${title}</span>
              ${desc && html`<span className="mt-1 block text-sm font-normal text-muted-foreground">${desc}</span>`}
            </span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground transition-colors group-hover:bg-accent">
              <${Icon} n="chevron" size=${16} sw=${2.4} className=${cn("transition-transform duration-200", open ? "-rotate-90" : "rotate-90")} />
            </span>
          </button>
        </h2>
        ${action && html`<div className="-my-1 shrink-0">${action}</div>`}
      </div>
      ${summary}
      ${open && html`<div id=${id + "B"} className="fold-body">${children}</div>`}
    <//>`;

  const Separator = ({ className }) => html`<div role="separator" className=${cn("h-px w-full bg-border", className)} />`;

  // Sheets can stack (a time picker over the receipt form): only the top one listens for keys and the rest go inert.
  const SHEETS = [];

  // tools: small round controls in the title row, left of ✕ (e.g. the 중요 star).
  function Sheet({ onClose, title, desc, children, footer, id, tools }) {
    const closeRef = useRef(onClose); closeRef.current = onClose;
    const boxRef = useRef(null), drag = useRef(null);
    // Closing slides the sheet down and fades the backdrop first (0.17 s), unless motion is reduced.
    const [leaving, setLeaving] = useState(false), leavingRef = useRef(false);
    const close = () => {
      if (leavingRef.current) return;
      const still = document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (still) { closeRef.current(); return; }
      leavingRef.current = true; setLeaving(true); setTimeout(() => closeRef.current(), 170);
    };
    const closeAnim = useRef(close); closeAnim.current = close;
    // Read during the first render, before an autoFocus field inside the dialog takes focus.
    const opener = useRef(document.activeElement);
    const [z] = useState(() => 50 + SHEETS.length * 2);
    useEffect(() => {
      const prev = opener.current;
      const box = boxRef.current;
      const under = SHEETS[SHEETS.length - 1];
      SHEETS.push(box);
      // Focus stays inside the open dialog: Tab from the last control wraps to the first, Shift+Tab the other way.
      const key = (e) => {
        if (SHEETS[SHEETS.length - 1] !== box) return;
        if (e.key === "Escape") { e.stopPropagation(); closeAnim.current(); return; }
        if (e.key !== "Tab") return;
        const f = [...box.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter((el) => el.getClientRects().length);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      };
      // Fields with autoFocus take focus themselves; otherwise the dialog does, so a screen reader starts at its title.
      setTimeout(() => { if (!box.contains(document.activeElement)) box.focus({ preventScroll: true }); }, 0);
      // On phones the keyboard covers the lower half: bring the focused field back into view once it opens.
      const focus = (e) => { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) setTimeout(() => e.target.scrollIntoView?.({ block: "center", behavior: "smooth" }), 300); };
      document.addEventListener("keydown", key);
      box.addEventListener("focusin", focus);
      document.documentElement.style.overflow = "hidden";
      // Everything under this dialog is inert: no focus, no screen-reader browsing, no taps.
      const behind = under ? [under] : [...["shell", "bottomBar"].map((x) => document.getElementById(x)), document.querySelector("a.skip")].filter(Boolean);
      behind.forEach((el) => (el.inert = true));
      // Base: never stack overlays. A sheet opened from a sheet takes its place; the one below comes back on close.
      const underScrim = under?.parentElement;
      if (underScrim) underScrim.style.visibility = "hidden";
      return () => {
        document.removeEventListener("keydown", key);
        SHEETS.splice(SHEETS.indexOf(box), 1);
        behind.forEach((el) => (el.inert = false));
        if (underScrim) underScrim.style.visibility = "";
        if (!SHEETS.length) document.documentElement.style.overflow = "";
        // Back to the control that opened the dialog (or the page body if that control is gone).
        if (prev && document.contains(prev)) prev.focus({ preventScroll: true }); else document.getElementById("main")?.focus({ preventScroll: true });
      };
    }, []);
    // Pull the grab handle (or title row) down to dismiss, like a native sheet. The ✕ button does the same for everyone else.
    const tStart = (e) => { if (boxRef.current.scrollTop > 0) return; drag.current = { y: e.touches[0].clientY, dy: 0 }; };
    const tMove = (e) => { const d = drag.current; if (!d) return; d.dy = Math.max(0, e.touches[0].clientY - d.y); boxRef.current.style.transform = `translateY(${d.dy}px)`; };
    const tEnd = () => { const d = drag.current; drag.current = null; if (!d) return; const el = boxRef.current; el.style.transition = "transform .22s cubic-bezier(.2,.8,.2,1)"; el.style.transform = ""; setTimeout(() => { el.style.transition = ""; }, 240); if (d.dy > 90) close(); };
    return html`
      <div className=${cn("scrim fixed inset-0 flex items-end justify-center bg-black/45 sm:items-center sm:p-4", leaving && "scrim-out")} style=${{ zIndex: z }} onMouseDown=${(e) => { if (e.target === e.currentTarget) close(); }}>
        <div ref=${boxRef} role="dialog" aria-modal="true" aria-labelledby=${id + "-t"} aria-describedby=${desc ? id + "-d" : undefined} id=${id} tabIndex="-1"
          className=${cn("sheet relative flex max-h-[92dvh] w-full max-w-lg flex-col gap-6 overflow-y-auto overscroll-contain rounded-t-2xl bg-background px-5 pb-0 pt-5 shadow-2xl sm:rounded-2xl", leaving && "sheet-out")}>
          <div className="-mx-5 -mt-5 -mb-3 flex cursor-grab touch-none justify-center pb-1 pt-3 sm:hidden" onTouchStart=${tStart} onTouchMove=${tMove} onTouchEnd=${tEnd}>
            <span className="h-1.5 w-10 rounded-full bg-border" />
          </div>
          <div className="flex items-start justify-between gap-3" onTouchStart=${tStart} onTouchMove=${tMove} onTouchEnd=${tEnd}>
            <div className="min-w-0">
              <h2 id=${id + "-t"} className="text-[1.375rem] font-semibold leading-7 tracking-tight">${title}</h2>
              ${desc && html`<p id=${id + "-d"} className="mt-1 text-sm text-muted-foreground">${desc}</p>`}
            </div>
            <div className="-mr-1 flex shrink-0 items-center gap-2">${tools}<${Button} variant="secondary" size="icon" className="rounded-full" aria-label="닫기" onClick=${close}><${Icon} n="x" size=${18} sw=${2.4} /><//></div>
          </div>
          ${children}
          ${footer ? html`<div className="sheet-foot sticky bottom-0 z-10 -mx-5 mt-auto flex items-center gap-2 border-t bg-background px-5 pt-3">${footer}</div>` : html`<div className="sheet-foot" />`}
        </div>
      </div>`;
  }

  // Sheet footer: optional danger action on the left, then 취소 · primary on the right. Same order in every sheet.
  // Base button dock on phones: buttons stacked, never side by side — destructive on top, primary, then 취소 closest to the thumb.
  // Sheet footer. Phone: the main action full width on top (where the thumb lands), then 삭제 and 취소 side by side
  // below it, so a destructive button is never the first thing under the content. Wider: one row, main action right.
  // A setting that is on or off: the words on the left, an M3 switch on the right (one row, the whole row toggles).
  const SwitchRow = ({ id, on, onChange, title, sub, className }) => html`
    <label className=${cn("flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-xl border border-input px-4 py-3", className)}>
      <span className="min-w-0 text-sm"><span className="block font-semibold">${title}</span>${sub && html`<span className="text-muted-foreground">${sub}</span>`}</span>
      <input id=${id} type="checkbox" role="switch" className="switch" checked=${!!on} onChange=${(e) => onChange(e.target.checked)} />
    </label>`;
  // A record someone else added, opened by a 팀원: who added it, and that only they or the 팀장 change it.
  // 이/가 by the last syllable's final consonant (김현장이, 이수집이, 박기록이; 팀장이; a name ending in a vowel takes 가).
  const iga = (w) => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 === 0 ? w + "가" : w + "이"; };
  const OwnerNote = ({ by, ctx, extra }) => html`<p id="roNote" role="note" className="flex items-start gap-2 rounded-xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
    <${Icon} n="lock" size=${16} className="mt-0.5 shrink-0" /><span><b className="font-semibold">${iga(ctx.nameOf(by) || "팀장")}</b> 넣은 기록입니다. 고치고 지우는 건 넣은 사람이나 팀장만 합니다.${extra ? " " + extra : ""}</span></p>`;
  const SheetFoot = ({ danger, onCancel, primary }) => html`<div className="grid w-full gap-2 sm:flex sm:flex-row-reverse sm:items-center sm:justify-start">
    <span className="grid [&>button]:w-full sm:[&>button]:w-auto">${primary}</span>
    <span className="flex gap-2 sm:contents [&>*]:flex-1 sm:[&>*]:flex-none">
      <${Button} variant="ghost" size="lg" onClick=${onCancel} className="sm:mr-auto">${primary ? "취소" : "닫기"}<//>
      ${danger && html`<span className="grid sm:order-last [&>button]:w-full">${danger}</span>`}</span></div>`;

  // Detail on demand for a strip or chart over a range (minutes or day index): pointer, finger or arrow keys move a cursor,
  // and <ScrubTip> shows what is at that point. Leaving (or Esc) hides it. step = arrow-key move.
  function useScrub(lo, hi, step) {
    const [at, setAt] = useState(null);
    const ref = useRef(null);
    const from = (e) => { const r = ref.current?.getBoundingClientRect(); if (!r || !r.width) return; setAt(Math.round(lo + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (hi - lo))); };
    const props = {
      ref, tabIndex: 0,
      onPointerMove: from, onPointerDown: from,
      onPointerLeave: (e) => { if (e.pointerType === "mouse") setAt(null); },
      onBlur: () => setAt(null),
      onKeyDown: (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); setAt((v) => Math.min(hi, Math.max(lo, (v ?? (e.key === "ArrowRight" ? lo - step : hi + step)) + (e.key === "ArrowRight" ? step : -step)))); }
        else if (e.key === "Escape" && at != null) { e.stopPropagation(); setAt(null); }
      },
    };
    const pct = at == null ? null : ((at - lo) / (hi - lo || 1)) * 100;
    return { at, pct, props, clear: () => setAt(null) };
  }
  // The tip sits above the cursor, kept inside its box; head = the bold first line, rows = [label, text] or text.
  function ScrubTip({ pct, head, rows, id }) {
    if (pct == null) return null;
    // Beside the cursor line, inside the chart (never over the card's title or buttons), on whichever side has room.
    const right = pct > 55;
    return html`<div id=${id} role="status" aria-live="polite" className="pointer-events-none absolute top-1 z-30 w-max max-w-[min(15rem,calc(100%-1.5rem))] rounded-lg bg-foreground/95 px-2.5 py-1.5 text-xs leading-[1.125rem] text-background shadow-md"
      style=${right ? { right: `calc(${100 - pct}% + 10px)` } : { left: `calc(${pct}% + 10px)` }}>
      <p className="font-bold tabular-nums">${head}</p>
      ${rows.filter(Boolean).map((r, i) => html`<p key=${i} className="flex gap-2">${Array.isArray(r) ? html`<span className="shrink-0 font-semibold">${r[0]}</span><span className="min-w-0 [overflow-wrap:anywhere]">${r[1]}</span>` : r}</p>`)}
    </div>`;
  }

  // 도움말 용어집. The help sheet lists all of it; <Term> shows one entry in place (no sheet swap, so nothing typed is lost).
  const GLOSSARY = [
    ["근무", "출근부터 퇴근까지에서 휴게를 뺀 시간. 휴게를 넣지 않은 날은 퇴근 때 기본 휴게를 뺍니다. 근무 중에는 법정 휴게만큼만 미리 뺍니다."],
    ["법정 휴게", "근로기준법 54조. 4시간 일하면 30분, 8시간이면 1시간 이상. 근무 중에는 이만큼만 미리 빼고, 근무 확정에서 모자라면 채울지 묻습니다."],
    ["기본 휴게", "출장 설정에서 정한 휴게. 휴게를 넣지 않은 날 퇴근 때 이만큼 뺍니다."],
    ["근무 확정", "[지금 퇴근]을 누르면 열리는 확인 화면. 출근·휴게·퇴근을 고치고 법정 휴게(54조)가 모자라면 채웁니다."],
    ["연장 · 야간", "기준 근무를 넘긴 시간 · 22:00~06:00에 일한 시간 (휴게 제외)."],
    ["수집", "그날 모인 데이터 시간."],
    ["수집 확인", "지금까지 모은 시간 합계를 적는 것. 하루에 여러 번 넣을수록 수집률 흐름이 정확해집니다."],
    ["실제 일한 시간", "근무(휴게를 뺀 시간)에서 이슈로 멈춘 시간을 뺀 시간."],
    ["수집률", "수집 ÷ 실제 일한 시간. 100%면 일한 시간만큼 모였고, 넘으면 일한 시간보다 많이 모였다는 뜻."],
    ["%p", "수집률끼리의 차이. 60%에서 70%가 되면 +10%p."],
    ["시간당 수집", "근무 1시간에 몇 분을 모았나. 이슈로 멈춘 시간도 근무에 넣어서, 이슈가 많은 날은 수집률보다 낮게 나옵니다."],
    ["작업 멈춤 이슈 · 작업 느려짐 이슈", "작업 멈춤 이슈는 작업이 멈춘 것(수집률 계산에서 그 시간을 뺌), 작업 느려짐 이슈는 작업은 계속됐지만 느려진 것(분석의 이슈 전후 수집률에서 비교)."],
    ["이슈로 멈춘 시간", "작업 멈춤 이슈의 시작~끝 중 근무 시간에 걸친 부분. 겹치는 이슈는 한 번만 셉니다."],
    ["이슈 전후 수집률 · 가장 좋았던 구간", "작업 느려짐 이슈마다 이슈 전 3일과 이슈 동안의 수집률을 비교. 가장 좋았던 구간은 수집 확인 사이 30분 이상 구간 중 수집률이 가장 높았던 곳."],
    ["범위 변경", "시나리오 추가·제외·길이 변경. 수집률과 이슈 시간에는 넣지 않습니다."],
  ];
  const termOf = (t) => (GLOSSARY.find(([k]) => k === t || k.split(" · ").includes(t)) || [])[1] || "";
  // label: the button carries that text too (a KPI label), so the target is wide enough without a separate chip.
  function Term({ t, className, label }) {
    const [open, setOpen] = useState(false);
    const id = useMemo(() => "term" + Math.random().toString(36).slice(2, 8), []);
    const text = termOf(t);
    if (!text) return null;
    // A small ⓘ beside the label: the label stays plain text, the 44px tap target is invisible around the 18px mark.
    return html`<span className=${cn("inline", className)}>${label && html`<span className="text-muted-foreground">${label}</span>`}<button type="button" className="term-btn group -my-[0.8125rem] -ml-[0.5625rem] -mr-[0.8125rem] inline-flex h-11 w-11 items-center justify-center rounded-full align-middle text-muted-foreground" aria-expanded=${open} aria-controls=${id} aria-label=${label ? `${label}, 뜻 보기` : `${t} 뜻`} title="뜻" onClick=${(e) => { e.stopPropagation(); e.preventDefault(); setOpen(!open); }}><span className="inline-flex h-[1.125rem] w-[1.125rem] items-center justify-center rounded-full transition-colors group-hover:bg-tonal group-hover:text-primary group-aria-expanded:bg-tonal group-aria-expanded:text-primary"><${Icon} n="help" size=${14} /></span></button>${open && html`<span id=${id} role="note" className="mt-1.5 block rounded-lg bg-tonal px-3 py-2 text-xs font-normal leading-5 text-tonal-foreground"><b className="font-bold">${t}</b> · ${text}</span>`}</span>`;
  }

  const Msg = ({ m, id }) => (m && m[0] ? html`<p id=${id} role=${m[1] === "err" ? "alert" : "status"} className=${cn("flex items-start gap-2 text-sm", m[1] === "err" ? "font-semibold text-destructive" : m[1] === "ok" ? "font-medium text-success" : "text-muted-foreground")}>
    ${m[1] === "err" && html`<${Icon} n="alert" size=${16} className="mt-1" />`}${m[1] === "ok" && html`<${Icon} n="check" size=${16} className="mt-1" />`}<span>${m[0]}</span></p>` : null);

  const MicButton = ({ on, onClick, id }) => html`
    <${Button} id=${id} variant=${on ? "destructive" : "secondary"} size="icon-sm" className=${cn("absolute right-1 top-1 rounded-full", on && "mic-on")} aria-label=${on ? "말로 입력 멈추기" : "말로 입력"} aria-pressed=${!!on} onClick=${onClick}>
      <${Icon} n="mic" size=${17} />
    <//>`;

  // A file picker that looks like a Button: the real input covers it so the tap opens the picker on phones.
  const FileButton = ({ id, accept, multiple, capture, onFiles, variant = "secondary", size = "sm", className, children, label }) => html`
    <label className=${cn(BTN_BASE, BTN_V[variant], BTN_S[size], "relative cursor-pointer overflow-hidden focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[hsl(var(--ring))]", className)}>
      ${children}
      <input id=${id} type="file" accept=${accept} multiple=${multiple} capture=${capture} aria-label=${label}
        className="absolute inset-0 cursor-pointer text-[0px] opacity-0"
        onChange=${(e) => { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) onFiles(fs); }} />
    </label>`;

  // Our own picker, because the browser's time picker does not open inside claude.ai.
  // Type the hour and minute, step them with ▲▼ (hold to repeat), nudge ±5/±15/±30 min, or tap a preset or 지금.
  function useRepeat(fn) {
    const fnRef = useRef(fn); fnRef.current = fn;
    const t = useRef(null);
    const stop = () => { clearTimeout(t.current); clearInterval(t.current); t.current = null; };
    useEffect(() => stop, []);
    return {
      onPointerDown: (e) => { if (e.button) return; fnRef.current(); stop(); t.current = setTimeout(() => { t.current = setInterval(() => fnRef.current(), 70); }, 380); },
      onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop,
      onClick: (e) => { if (e.detail === 0) fnRef.current(); }, // keyboard Enter / Space
      onContextMenu: (e) => e.preventDefault(),
    };
  }

  const StepBtn = ({ dir, label, onStep }) => html`
    <button type="button" aria-label=${label} ...${useRepeat(onStep)}
      className="grid h-11 w-full touch-none place-items-center rounded-lg bg-secondary text-secondary-foreground transition-colors hover:bg-accent active:bg-accent">
      <${Icon} n="chevron" size=${20} sw=${2.6} className=${dir > 0 ? "-rotate-90" : "rotate-90"} /></button>`;

  function TimeUnit({ id, label, value, max, onType, onStep }) {
    const [draft, setDraft] = useState(null);
    return html`
      <div className="grid w-[5.5rem] gap-2">
        <${StepBtn} dir=${1} label=${label + " 올리기"} onStep=${() => { setDraft(null); onStep(1); }} />
        <label htmlFor=${id} className="sr-only">${label}</label>
        <input id=${id} inputMode="numeric" autoComplete="off" maxLength="2" value=${draft ?? value}
          onFocus=${(e) => e.target.select()}
          onChange=${(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 2); setDraft(v); if (v.length === 2 || (v.length === 1 && Number(v) * 10 > max)) { onType(Math.min(max, Number(v))); } }}
          onBlur=${() => { if (draft != null && draft !== "") onType(Math.min(max, Number(draft))); setDraft(null); }}
          onKeyDown=${(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); setDraft(null); onStep(e.key === "ArrowUp" ? 1 : -1); } }}
          className="h-[4.5rem] w-full rounded-xl border-2 border-input bg-background text-center text-[2.5rem] font-semibold tabular-nums leading-none focus-visible:border-primary" />
        <${StepBtn} dir=${-1} label=${label + " 내리기"} onStep=${() => { setDraft(null); onStep(-1); }} />
      </div>`;
  }

  function TimeSheet({ title, desc, value, presets = [], allowClear, onSave, onClose }) {
    const [t, setT] = useState(() => toMin(value) ?? toMin(nowHM()));
    const wrap = (x) => ((x % 1440) + 1440) % 1440;
    const hh = pad2(Math.floor(t / 60)), mm = pad2(t % 60), cur = hh + ":" + mm;
    const nudge = (d) => setT((x) => wrap(x + d));
    const chip = (label, onClick, on, aria) => html`<button key=${aria || label} type="button" aria-label=${aria} aria-pressed=${on == null ? undefined : on} onClick=${onClick}
      className=${cn("hit inline-flex h-9 items-center justify-center rounded-full px-4 text-sm tabular-nums transition-colors", on ? CHOSEN : "bg-secondary font-medium text-secondary-foreground hover:bg-accent")}>${label}</button>`;
    const n = nowHM();
    return ReactDOM.createPortal(html`
      <${Sheet} id="timeSheet" onClose=${onClose} title=${title} desc=${desc}
        footer=${html`<${SheetFoot} onCancel=${onClose}
          danger=${allowClear && value && html`<${Button} id="tClear" variant="destructive-outline" size="lg" onClick=${() => { onSave(null); onClose(); }}>지우기<//>`}
          primary=${html`<${Button} id="tOk" size="lg" onClick=${() => { onSave(cur); onClose(); }}>저장<//>`} />`}>
        <div className="flex items-center justify-center gap-3" role="group" aria-label=${title + " " + cur}>
          <${TimeUnit} id="tHour" label="시" value=${hh} max=${23} onType=${(v) => setT((x) => v * 60 + (x % 60))} onStep=${(d) => nudge(d * 60)} />
          <span aria-hidden="true" className="pb-1 text-[2.5rem] font-semibold leading-none text-muted-foreground">:</span>
          <${TimeUnit} id="tMin" label="분" value=${mm} max=${59} onType=${(v) => setT((x) => Math.floor(x / 60) * 60 + v)} onStep=${(d) => nudge(d)} />
        </div>
        <p className="-mt-2 text-center text-xs text-muted-foreground">숫자를 누르거나 ▲▼</p>
        <div className="grid gap-2">
          <h3 className="text-base font-bold">조금씩 옮기기</h3>
          <div className="grid grid-cols-6 gap-2">
            ${[-30, -15, -5, 5, 15, 30].map((d) => html`<button key=${d} type="button" aria-label=${`${Math.abs(d)}분 ${d < 0 ? "앞으로" : "뒤로"}`} onClick=${() => nudge(d)}
              className="hit h-10 rounded-lg bg-secondary text-sm font-semibold tabular-nums text-secondary-foreground hover:bg-accent">${d > 0 ? "+" : "−"}${Math.abs(d)}</button>`)}
          </div>
        </div>
        <div className="grid gap-2 pb-1">
          <h3 className="text-base font-bold">빠른 선택</h3>
          <div className="flex flex-wrap gap-2">
            ${chip(html`<span className="mr-2 font-sans">지금</span>${n}`, () => setT(toMin(n)), cur === n, "지금 시각 " + n)}
            ${[...new Set(presets)].filter((p) => p && p !== n).map((p) => chip(p, () => setT(toMin(p)), cur === p))}
          </div>
        </div>
      <//>`, document.body);
  }

  // A form field that shows the chosen time and opens the picker.
  function TimeField({ id, label, value, onChange, presets, invalid, describedBy, allowClear = true }) {
    const [open, setOpen] = useState(false);
    return html`
      <button id=${id} type="button" aria-haspopup="dialog" aria-label=${`${label} ${value || "선택 안 함"}. 눌러서 바꾸기`} onClick=${() => setOpen(true)}
        aria-invalid=${invalid ? "true" : undefined} aria-describedby=${invalid ? describedBy : undefined}
        className=${cn(FIELD, "h-11 items-center justify-between text-left tabular-nums hover:bg-accent/60")}>
        <span className=${value ? "" : "font-sans text-muted-foreground"}>${value || "시각 선택"}</span><${Icon} n="clock" size=${18} className="text-muted-foreground" />
      </button>
      ${open && html`<${TimeSheet} title=${label} value=${value} presets=${presets} allowClear=${allowClear} onSave=${(v) => onChange(v || "")} onClose=${() => setOpen(false)} />`}`;
  }

  const TimeTile = ({ id, label, time, auto, sub, onOpen }) => html`
    <button id=${id} type="button" aria-haspopup="dialog" aria-label=${`${label} 시간 ${time || "없음"}, ${sub}. 눌러서 바꾸기`} onClick=${onOpen}
      className="flex min-w-0 flex-col items-start rounded-xl border border-input bg-background px-4 py-3 text-left transition-colors hover:bg-accent/60 active:bg-accent">
      <span className="flex w-full items-center justify-between text-xs font-medium text-muted-foreground">${label}<${Icon} n="pen" size=${14} /></span>
      <span className=${cn("mt-1 text-[1.75rem] font-semibold leading-tight tabular-nums", !time && "text-muted-foreground")}>${time || "--:--"}</span>
      <span className=${cn("mt-1 max-w-full truncate text-xs", auto ? "font-semibold text-brand" : "text-muted-foreground")}>${sub}</span>
    </button>`;

  // A textarea that saves itself shortly after typing stops, and on blur / unmount.
  function AutoText({ id, label, hint, initial, onSave, mic, micOn, placeholder, rows = 3 }) {
    const [val, setVal] = useState(initial);
    const [state, setState] = useState("");
    const valRef = useRef(val);
    const dirty = useRef(false), timer = useRef(null), ref = useRef(null);
    const saveRef = useRef(onSave); saveRef.current = onSave;
    const flush = () => {
      clearTimeout(timer.current);
      if (!dirty.current) return;
      dirty.current = false;
      Promise.resolve(saveRef.current(valRef.current.replace(/\n{3,}/g, "\n\n").trim())).then((ok) => setState(ok === false ? "" : "저장됨"));
    };
    useEffect(() => { if (!dirty.current && document.activeElement !== ref.current) { setVal(initial); valRef.current = initial; } }, [initial]);
    useEffect(() => () => flush(), []);
    const change = (v) => { setVal(v); valRef.current = v; dirty.current = true; setState("입력 중…"); clearTimeout(timer.current); timer.current = setTimeout(flush, 900); };
    return html`
      <div className="grid gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor=${id} className="text-sm font-medium">${label} ${hint && html`<span className="font-normal text-muted-foreground">${hint}</span>`}</label>
          <span id=${id + "Saved"} className="text-xs text-muted-foreground">${state}</span>
        </div>
        <div className="relative">
          <${Textarea} id=${id} ref=${ref} rows=${rows} maxLength="1200" value=${val} placeholder=${placeholder} className=${mic ? "pr-14" : ""}
            onChange=${(e) => change(e.target.value)} onBlur=${flush} />
          ${mic && html`<${MicButton} id=${id + "Mic"} on=${micOn} onClick=${() => mic(valRef.current, (text, final) => {
            setVal(text); valRef.current = text; if (final) { dirty.current = true; flush(); } })} />`}
        </div>
      </div>`;
  }

  const Stat = ({ label, value, tone, id, sub }) => html`<div className="min-w-0"><${Eyebrow}>${label}<//><p id=${id} className=${cn("mt-1 text-xl font-bold tabular-nums tracking-tight", HANGUL.test(value) && "font-sans", tone)}>${value}</p>${sub && html`<p className="text-xs text-muted-foreground">${sub}</p>`}</div>`;

  let secN = 0;

  const Section = ({ title, desc, children, anchor }) => { const id = useMemo(() => "sec" + ++secN, []); return html`<div id=${anchor} role="group" aria-labelledby=${id} className="col-span-2 grid min-w-0 scroll-mt-4 grid-cols-2 gap-3"><h3 id=${id} className="col-span-2 text-base font-bold">${title}</h3>${desc && html`<p className="col-span-2 -mt-2 text-sm text-muted-foreground">${desc}</p>`}${children}</div>`; };

  // Small bottom toast; an action (e.g. 되돌리기) keeps it up a little longer.
  // KWCAG 응답시간 조절: the toast waits while a finger, pointer or keyboard focus is on it, and an undo toast stays 10 s.
  // Screen readers hear the text through the page's permanent live region, not this box.
  function Toast({ t, onDone }) {
    const timer = useRef(null);
    const run = () => { clearTimeout(timer.current); timer.current = setTimeout(onDone, t.action ? 10000 : 4000); };
    const hold = () => clearTimeout(timer.current);
    useEffect(() => { run(); return hold; }, [t.key]);
    // M3 snackbar: 8px above the bottom bar, whatever its height is now (--bar-h, kept by the app).
    return html`
      <div role="region" aria-label="알림" className="pointer-events-none fixed inset-x-0 z-[45] flex justify-center px-4" style=${{ bottom: "max(calc(var(--bar-h, 0px) + 0.5rem), calc(1rem + env(safe-area-inset-bottom, 0px)))" }}>
        <div id="toast" onMouseEnter=${hold} onMouseLeave=${run} onTouchStart=${hold} onFocus=${hold} onBlur=${run}
          className="toast pointer-events-auto flex max-w-md items-center gap-3 rounded bg-foreground py-2 pl-4 pr-2 text-sm text-background shadow-lg">
          <span className="min-w-0 flex-1 py-2 [overflow-wrap:anywhere]">${t.text}</span>
          ${t.action ? html`<button id="toastUndo" type="button" className="min-h-11 rounded-full px-3 font-semibold text-[hsl(var(--inverse-primary))] hover:bg-background/10" onClick=${() => { t.action(); onDone(); }}>${t.label || "되돌리기"}</button>` : html`<button type="button" aria-label="알림 닫기" className="grid h-11 w-11 place-items-center rounded-md hover:bg-background/10" onClick=${onDone}><${Icon} n="x" size=${16} /></button>`}
        </div>
      </div>`;
  }

  // Attendance lives in a dock above the tab bar on every tab (the pattern HR apps use for live clock-in):
  // the left side is the number that matters (time worked) with a small label, the right side the one action,
  // with the clock time it will record. The 오늘 tab then shows the day as a bar on an hour axis and the week total.
  function useSecondTick(on) {
    const [, tick] = useState(0);
    useEffect(() => {
      if (!on) return;
      const id = setInterval(() => { if (document.visibilityState === "visible") tick((x) => x + 1); }, 1000);
      return () => clearInterval(id);
    }, [on]);
  }

  // Marks the matched words inside a result line.
  const Hi = ({ text, terms }) => {
    if (!terms?.length || !text) return text;
    const re = new RegExp("(" + terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "ig");
    return String(text).split(re).map((part, i) => (i % 2 ? html`<mark key=${i} className="rounded-sm bg-warning-container px-1 text-warning-on">${part}</mark>` : part));
  };
