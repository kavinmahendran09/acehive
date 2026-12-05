// Single source of truth for the resource catalogue: resource types, years,
// branches, specialisations and subjects. The search page, the detail page,
// the navbar and the footer all read from here.

import type { IconType } from "react-icons";
import { BsBook, BsJournalBookmark, BsJournalText } from "react-icons/bs";

export interface Resource {
  id: number | string;
  title: string;
  description?: string | null;
  bullet_points?: string[] | null;
  file_urls: string[];
  tags?: string[] | null;
  year?: string | null;
  degree?: string | null;
  specialisation?: string | null;
  subject?: string | null;
  elective?: string | null;
  resource_type?: string | null;
  created_at?: string | null;
}

/* ------------------------------------------------------------------ */
/* Resource types                                                      */
/* ------------------------------------------------------------------ */

export interface ResourceTypeInfo {
  slug: string; // used in the URL (?type=ct)
  value: string; // value stored in the `resource_type` column
  label: string; // plural, for tabs and headings
  singular: string;
  plural: string; // for running text: "12 CT papers"
  blurb: string;
  Icon: IconType;
}

export const RESOURCE_TYPES: ResourceTypeInfo[] = [
  {
    slug: "ct",
    value: "CT Paper",
    label: "CT Papers",
    singular: "CT paper",
    plural: "CT papers",
    blurb: "Cycle Test question papers",
    Icon: BsJournalText,
  },
  {
    slug: "sem",
    value: "Sem Paper",
    label: "Sem Papers",
    singular: "Sem paper",
    plural: "Sem papers",
    blurb: "End-semester question papers",
    Icon: BsJournalBookmark,
  },
  {
    slug: "notes",
    value: "Study Material",
    label: "Study Materials",
    singular: "Study material",
    plural: "study materials",
    blurb: "Notes, slides and guides",
    Icon: BsBook,
  },
];

export const DEFAULT_TYPE = RESOURCE_TYPES[0];

export const typeBySlug = (slug: string | null | undefined): ResourceTypeInfo =>
  RESOURCE_TYPES.find((t) => t.slug === slug) ?? DEFAULT_TYPE;

/** Accepts both the DB value ("Sem Paper") and loose legacy values ("Study Materials"). */
export const typeByValue = (value: string | null | undefined): ResourceTypeInfo | undefined => {
  if (!value) return undefined;
  const v = value.toLowerCase().replace(/s$/, "");
  return RESOURCE_TYPES.find((t) => t.value.toLowerCase() === v || t.label.toLowerCase().replace(/s$/, "") === v);
};

/** URL for the search page, pre-filtered. */
export const searchUrl = (params: { type?: string; year?: string; subject?: string } = {}) => {
  const sp = new URLSearchParams();
  if (params.type) sp.set("type", params.type);
  if (params.year) sp.set("year", params.year);
  if (params.subject) sp.set("subject", params.subject);
  const qs = sp.toString();
  return `/resources${qs ? `?${qs}` : ""}`;
};

/* ------------------------------------------------------------------ */
/* Years                                                               */
/* ------------------------------------------------------------------ */

export interface YearInfo {
  slug: string;
  value: string; // value in the `year` column
  label: string;
  available: boolean;
}

export const YEARS: YearInfo[] = [
  { slug: "1", value: "1st Year", label: "1st Year", available: true },
  { slug: "2", value: "2nd Year", label: "2nd Year", available: false },
  { slug: "3", value: "3rd Year", label: "3rd Year", available: false },
];

export const DEFAULT_YEAR = YEARS[0];

export const yearBySlug = (slug: string | null | undefined): YearInfo => {
  const y = YEARS.find((x) => x.slug === slug);
  return y && y.available ? y : DEFAULT_YEAR;
};

/** First year is common to every branch, so branch / specialisation only matter later on. */
export const needsBranch = (year: YearInfo) => year.value !== "1st Year";

/* ------------------------------------------------------------------ */
/* Branches & specialisations (2nd / 3rd year)                         */
/* ------------------------------------------------------------------ */

export const BRANCHES: Record<string, string[]> = {
  "Computer Science": [
    "Core",
    "Data Science",
    "Information Technology",
    "Artificial Intelligence",
    "Cloud Computing",
    "Cyber Security",
    "Computer Networking",
    "Gaming Technology",
    "Artificial Intelligence and Machine Learning",
    "Business Systems",
    "Big Data Analytics",
    "Block Chain Technology",
    "Software Engineering",
    "Internet of Things",
  ],
  Biotechnology: [
    "Biotechnology Core",
    "Biotechnology (Computational Biology)",
    "Biotechnology W/S in Food Technology",
    "Biotechnology W/S in Genetic Engineering",
    "Biotechnology W/S in Regenerative Medicine",
  ],
  Electrical: ["Electrical & Electronics Engineering", "Electric Vehicle Technology"],
  ECE: [
    "Electronics & Communication Engineering",
    "Cyber Physical Systems",
    "Data Sciences",
    "Electronics and Computer Engineering",
    "VLSI Design and Technology",
  ],
  Mechanical: [
    "Core",
    "Automation and Robotics",
    "AIML",
    "Mechatronics Engineering Core",
    "Autonomous Driving Technology",
    "Immersive Technologies",
    "Industrial IoT",
    "Robotics",
  ],
  Civil: ["Civil Engineering Core", "Civil Engineering with Computer Applications"],
  Automobile: ["Core", "Automotive Electronics", "Vehicle Testing"],
};

export const BRANCH_NAMES = Object.keys(BRANCHES);

/* ------------------------------------------------------------------ */
/* Subjects & languages                                                */
/* ------------------------------------------------------------------ */

export const FIRST_YEAR_SUBJECTS = [
  "Communicative English",
  "Calculus and Linear Algebra",
  "Electrical and Electronics Engineering",
  "Semiconductor Physics and Computational Methods",
  "Programming for Problem Solving",
  "Advanced Calculus and Complex Analysis",
  "Chemistry",
  "Introduction to Computational Biology",
  "Object Oriented Design and Programming",
  "Philosophy of Engineering",
  "Cell Biology",
  "Biochemistry",
];

export const LANGUAGES = ["French", "Spanish", "German", "Japanese", "Korean", "Chinese"];

const PLACEHOLDERS = new Set(["", "none", "null", "na", "n/a", "-", "nil", "not applicable"]);

const clean = (v: string | null | undefined) => {
  const s = (v ?? "").trim();
  return PLACEHOLDERS.has(s.toLowerCase()) ? "" : s;
};

const isLanguage = (v: string) => LANGUAGES.some((l) => l.toLowerCase() === v.toLowerCase());

export interface Topic {
  name: string;
  kind: "subject" | "language";
}

/**
 * Every resource belongs to exactly one "topic": either a subject or a
 * language elective. Rows store them in two columns, so work out which one
 * this row is really about.
 */
export const topicOf = (r: Resource): Topic => {
  const subject = clean(r.subject);
  const elective = clean(r.elective);
  if (elective && isLanguage(elective) && !FIRST_YEAR_SUBJECTS.includes(subject)) {
    return { name: elective, kind: "language" };
  }
  if (subject) return { name: subject, kind: isLanguage(subject) ? "language" : "subject" };
  if (elective) return { name: elective, kind: isLanguage(elective) ? "language" : "subject" };
  return { name: "Other", kind: "subject" };
};

/** Short, friendly names for long subject titles (used on small chips). */
const SHORT_NAMES: Record<string, string> = {
  "Semiconductor Physics and Computational Methods": "Semiconductor Physics",
  "Advanced Calculus and Complex Analysis": "Advanced Calculus",
  "Object Oriented Design and Programming": "OODP",
  "Programming for Problem Solving": "PPS",
  "Electrical and Electronics Engineering": "BEEE",
  "Introduction to Computational Biology": "Computational Biology",
  "Calculus and Linear Algebra": "Calculus & Linear Algebra",
};

export const shortName = (subject: string) => SHORT_NAMES[subject] ?? subject;

/* ------------------------------------------------------------------ */
/* Search helpers                                                      */
/* ------------------------------------------------------------------ */

export const normalise = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

export const haystackOf = (r: Resource) =>
  normalise(
    [
      r.title,
      r.subject,
      r.elective,
      SHORT_NAMES[r.subject ?? ""],
      r.description,
      ...(r.tags ?? []),
    ]
      .filter(Boolean)
      .join(" "),
  );

/** Every word typed must appear somewhere in the resource. */
export const matchesQuery = (haystack: string, query: string) => {
  const words = normalise(query).split(" ").filter(Boolean);
  return words.every((w) => haystack.includes(w));
};

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
export const compareTitles = (a: Resource, b: Resource) => collator.compare(a.title ?? "", b.title ?? "");

/* ------------------------------------------------------------------ */
/* Files                                                               */
/* ------------------------------------------------------------------ */

export const isPdf = (url: string | undefined) => !!url && /\.pdf($|[?#])/i.test(url);
