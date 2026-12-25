import {
  ArrowDownLeft,
  ArrowUpRight,
  BellRing,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Flame,
  FolderOpen,
  Image as ImageIcon,
  Pin,
  StickyNote,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { useState } from "react";

const FEATURES = [
  {
    icon: Wallet,
    tone: "green",
    title: "Money Tracker & Analytics",
    summary:
      "Track every rupee across personal and shared accounts with live balance, monthly savings, and instant exports.",
    highlights: [
      "Income & expense CRUD with categories, search & filters",
      "Shared accounts with Owner, Editor & Viewer roles",
      "Low-balance threshold alerts so you never overspend",
      "Daily, weekly, monthly & yearly charts + period comparison",
      "One-click filtered CSV & Excel (.xls) exports",
    ],
  },
  {
    icon: CheckCircle2,
    tone: "amber",
    title: "Habit Tracker & Streaks",
    summary:
      "Build consistent routines with custom schedules, daily check-ins, proof photos, and completion analytics.",
    highlights: [
      "Flexible weekday scheduling (pick exact days per habit)",
      "Daily check-in & undo with personal completion notes",
      "Attach proof photos directly to your daily check-ins",
      "Automatic streak counter & weekly/monthly progress charts",
    ],
  },
  {
    icon: FolderOpen,
    tone: "blue",
    title: "Document Storage Vault",
    summary:
      "Keep bills, IDs, receipts, and spreadsheets organized in one secure place with instant previews.",
    highlights: [
      "Supports PDF, DOC/DOCX, XLS/XLSX, CSV & images (up to 15 MB)",
      "Built-in image lightbox preview & one-click downloads",
      "Organize with custom categories, rename & instant search",
    ],
  },
  {
    icon: StickyNote,
    tone: "purple",
    title: "Personal Notes",
    summary:
      "Capture ideas, checklists, and reminders in a clean glass card grid that stays searchable.",
    highlights: [
      "Pin important notes so they always stay at the top",
      "Filter by category or search across titles & content",
      "Automatic last-updated timestamps on every note",
    ],
  },
];

const CALENDAR_DAYS = [
  { day: 1 }, { day: 2 }, { day: 3, kind: "expense" }, { day: 4 }, { day: 5, kind: "income" }, { day: 6 }, { day: 7 },
  { day: 8, kind: "expense" }, { day: 9 }, { day: 10, kind: "both" }, { day: 11 }, { day: 12, kind: "expense" }, { day: 13 }, { day: 14 },
  { day: 15, kind: "income" }, { day: 16 }, { day: 17 }, { day: 18, kind: "expense" }, { day: 19 }, { day: 20, kind: "both" }, { day: 21 },
  { day: 22 }, { day: 23, kind: "expense" }, { day: 24 }, { day: 25, kind: "both" }, { day: 26 }, { day: 27 }, { day: 28 },
];

const DAY_TRANSACTIONS = {
  5: [
    { title: "Monthly Salary", category: "Income", amount: "+₹72,000", type: "income" },
  ],
  10: [
    { title: "Freelance Design", category: "Side Income", amount: "+₹14,500", type: "income" },
    { title: "Electricity Bill", category: "Utilities", amount: "−₹2,180", type: "expense" },
  ],
  15: [
    { title: "Dividend Payout", category: "Investments", amount: "+₹3,200", type: "income" },
  ],
  20: [
    { title: "Grocery Run", category: "Food", amount: "−₹3,450", type: "expense" },
    { title: "Cashback Credit", category: "Rewards", amount: "+₹420", type: "income" },
  ],
  25: [
    { title: "Weekend Dinner", category: "Dining", amount: "−₹1,850", type: "expense" },
    { title: "Client Retainer", category: "Income", amount: "+₹18,000", type: "income" },
  ],
};

const WEEKDAYS = [
  { label: "M", done: true },
  { label: "T", done: true },
  { label: "W", done: true },
  { label: "T", done: true },
  { label: "F", done: true },
  { label: "S", done: false },
  { label: "S", done: false },
];

function tiltCard(event) {
  if (
    event.pointerType === "touch" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return;
  }
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  card.style.setProperty("--tilt-x", `${(0.5 - y) * 10}deg`);
  card.style.setProperty("--tilt-y", `${(x - 0.5) * 10}deg`);
  card.style.setProperty("--spot-x", `${x * 100}%`);
  card.style.setProperty("--spot-y", `${y * 100}%`);
}

function resetCard(event) {
  event.currentTarget.style.setProperty("--tilt-x", "0deg");
  event.currentTarget.style.setProperty("--tilt-y", "0deg");
}

export default function FeatureShowcase() {
  const [selectedDay, setSelectedDay] = useState(25);
  const selectedTx = DAY_TRANSACTIONS[selectedDay] || [
    {
      title: "Coffee & Snacks",
      category: "Food",
      amount: "−₹340",
      type: "expense",
    },
  ];

  return (
    <>
      <section className="landing-section" id="features">
        <div className="landing-section__head">
          <h2>Everything inside Personal Tracker</h2>
          <p>
            Four deeply integrated modules designed to replace scattered
            spreadsheets, sticky notes, and folders.
          </p>
        </div>

        <div className="landing-features landing-features--detailed">
          {FEATURES.map(({ icon: Icon, tone, title, summary, highlights }) => (
            <article
              key={title}
              className="landing-feature"
              onPointerMove={tiltCard}
              onPointerLeave={resetCard}
            >
              <div className="landing-feature__top">
                <span className={`kpi-card__icon kpi-card__icon--${tone}`}>
                  <Icon size={22} />
                </span>
                <h3>{title}</h3>
              </div>
              <p className="landing-feature__summary">{summary}</p>
              <ul className="landing-feature__list">
                {highlights.map((item) => (
                  <li key={item}>
                    <Check size={14} className="landing-feature__check" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section" id="preview">
        <div className="landing-section__head">
          <h2>See the workspace in action</h2>
          <p>
            Interactive previews of the calendar, analytics, habit proof photos,
            and document vault waiting inside.
          </p>
        </div>

        <div className="showcase-grid">
          {/* 1. Interactive MiniCalendar + Day Transactions */}
          <article className="showcase-card showcase-card--wide">
            <div className="showcase-card__header">
              <span className="kpi-card__icon kpi-card__icon--blue">
                <CalendarDays size={20} />
              </span>
              <div>
                <h3>Interactive Activity Calendar</h3>
                <p>Click any highlighted date to inspect that day&apos;s transactions</p>
              </div>
            </div>

            <div className="cal-preview">
              <div className="cal-preview__grid-wrap">
                <div className="cal-preview__month">December 2026</div>
                <div className="cal-preview__weekdays">
                  {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>
                <div className="cal-preview__days">
                  {CALENDAR_DAYS.map(({ day, kind }) => {
                    const active = selectedDay === day;
                    return (
                      <button
                        key={day}
                        type="button"
                        className={`cal-day ${active ? "cal-day--active" : ""} ${
                          kind ? "cal-day--has-data" : ""
                        }`}
                        onClick={() => setSelectedDay(day)}
                      >
                        <span>{day}</span>
                        {kind && (
                          <span className="cal-day__dots" aria-hidden="true">
                            {(kind === "income" || kind === "both") && (
                              <i className="cal-dot cal-dot--income" />
                            )}
                            {(kind === "expense" || kind === "both") && (
                              <i className="cal-dot cal-dot--expense" />
                            )}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="cal-preview__detail">
                <div className="cal-preview__detail-head">
                  <strong>Dec {selectedDay}, 2026</strong>
                  <span className="badge badge--info">
                    {selectedTx.length} {selectedTx.length === 1 ? "entry" : "entries"}
                  </span>
                </div>
                <div className="cal-preview__tx-list">
                  {selectedTx.map((tx) => (
                    <div key={tx.title} className="cal-tx">
                      <span
                        className={`cal-tx__icon cal-tx__icon--${tx.type}`}
                        aria-hidden="true"
                      >
                        {tx.type === "income" ? (
                          <ArrowDownLeft size={15} />
                        ) : (
                          <ArrowUpRight size={15} />
                        )}
                      </span>
                      <div className="cal-tx__meta">
                        <strong>{tx.title}</strong>
                        <span>{tx.category}</span>
                      </div>
                      <span
                        className={`cal-tx__amount tabular-nums cal-tx__amount--${tx.type}`}
                      >
                        {tx.amount}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </article>

          {/* 2. Period Comparison, Shared Accounts & Exports */}
          <article className="showcase-card">
            <div className="showcase-card__header">
              <span className="kpi-card__icon kpi-card__icon--green">
                <TrendingUp size={20} />
              </span>
              <div>
                <h3>Period Comparison &amp; Exports</h3>
                <p>Compare Day, Week, Month, or Year side by side</p>
              </div>
            </div>

            <div className="compare-preview">
              <div className="compare-row">
                <div className="compare-row__top">
                  <span>This Month</span>
                  <strong className="tabular-nums">₹23,750</strong>
                </div>
                <div className="compare-bar">
                  <div className="compare-bar__fill compare-bar__fill--current" style={{ width: "68%" }} />
                </div>
              </div>
              <div className="compare-row">
                <div className="compare-row__top">
                  <span>Last Month</span>
                  <strong className="tabular-nums">₹29,400</strong>
                </div>
                <div className="compare-bar">
                  <div className="compare-bar__fill compare-bar__fill--prev" style={{ width: "86%" }} />
                </div>
              </div>

              <div className="compare-pills">
                <span className="badge badge--success">19.2% less spent</span>
                <span className="badge badge--purple">
                  <Users size={12} /> Shared: Family
                </span>
                <span className="badge badge--warning">
                  <BellRing size={12} /> Alert &lt; ₹10k
                </span>
                <span className="badge badge--info">
                  <Download size={12} /> CSV / Excel
                </span>
              </div>
            </div>
          </article>

          {/* 3. Habit Streaks & Proof Photo */}
          <article className="showcase-card">
            <div className="showcase-card__header">
              <span className="kpi-card__icon kpi-card__icon--amber">
                <Flame size={20} />
              </span>
              <div>
                <h3>Habit Streaks &amp; Proof Photos</h3>
                <p>Check in with a note and attach a quick photo</p>
              </div>
            </div>

            <div className="habit-preview">
              <div className="habit-preview__photo" role="img" aria-label="Morning run sunrise proof photo">
                <svg viewBox="0 0 320 140" className="habit-preview__svg" aria-hidden="true">
                  <defs>
                    <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#312e81" />
                      <stop offset="55%" stopColor="#f97316" />
                      <stop offset="100%" stopColor="#fde68a" />
                    </linearGradient>
                  </defs>
                  <rect width="320" height="140" fill="url(#skyGrad)" />
                  <circle cx="235" cy="72" r="24" fill="#fef08a" opacity="0.92" />
                  <path d="M0 105 Q75 68 150 96 T320 90 L320 140 L0 140 Z" fill="#1e1b4b" opacity="0.72" />
                  <path d="M0 118 Q110 92 210 115 T320 108 L320 140 L0 140 Z" fill="#0f172a" opacity="0.88" />
                </svg>
                <span className="habit-preview__photo-tag">
                  <Camera size={12} /> 6:30 AM · 5.2 km run
                </span>
              </div>

              <div className="habit-preview__days">
                {WEEKDAYS.map((item, idx) => (
                  <span
                    key={`${item.label}-${idx}`}
                    className={`habit-day ${item.done ? "habit-day--done" : ""}`}
                  >
                    {item.done ? <Check size={12} /> : item.label}
                  </span>
                ))}
              </div>
            </div>
          </article>

          {/* 4. Document Vault & Pinned Notes */}
          <article className="showcase-card showcase-card--wide">
            <div className="showcase-card__header">
              <span className="kpi-card__icon kpi-card__icon--purple">
                <FolderOpen size={20} />
              </span>
              <div>
                <h3>Documents Vault &amp; Pinned Notes</h3>
                <p>Preview images, download PDFs, and pin key notes right beside them</p>
              </div>
            </div>

            <div className="vault-preview">
              <div className="vault-docs">
                <div className="vault-item">
                  <span className="vault-item__icon vault-item__icon--pdf">
                    <FileText size={18} />
                  </span>
                  <div className="vault-item__meta">
                    <strong>Health_Insurance_2026.pdf</strong>
                    <span>Insurance · 1.8 MB</span>
                  </div>
                  <span className="badge badge--neutral">PDF</span>
                </div>
                <div className="vault-item">
                  <span className="vault-item__icon vault-item__icon--xls">
                    <FileSpreadsheet size={18} />
                  </span>
                  <div className="vault-item__meta">
                    <strong>Tax_Deductions_FY26.xlsx</strong>
                    <span>Finance · 420 KB</span>
                  </div>
                  <span className="badge badge--success">XLSX</span>
                </div>
                <div className="vault-item">
                  <span className="vault-item__icon vault-item__icon--img">
                    <ImageIcon size={18} />
                  </span>
                  <div className="vault-item__meta">
                    <strong>Warranty_Receipt.png</strong>
                    <span>Receipts · Lightbox Preview</span>
                  </div>
                  <span className="badge badge--info">PNG</span>
                </div>
              </div>

              <div className="vault-note">
                <div className="vault-note__head">
                  <span className="badge badge--purple">
                    <Pin size={11} /> Pinned
                  </span>
                  <span className="vault-note__time">Updated today</span>
                </div>
                <h4>Q1 Personal Goals</h4>
                <p>
                  Keep monthly dining under ₹6,000, hit a 21-day morning walk
                  streak, and upload all tax receipts before March.
                </p>
              </div>
            </div>
          </article>
        </div>
      </section>
    </>
  );
}
