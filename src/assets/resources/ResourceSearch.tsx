import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import type { IconType } from "react-icons";
import { BsArrowClockwise, BsArrowRight, BsInbox, BsSearch, BsSignpostSplit, BsWifiOff, BsXLg } from "react-icons/bs";
import Navbar from "../Navbar";
import Footer from "../Footer";
import ResourceCard, { ResourceCardSkeleton } from "./ResourceCard";
import { loadResources, peekResources, type ResourceQuery } from "./api";
import {
  BRANCHES,
  BRANCH_NAMES,
  RESOURCE_TYPES,
  YEARS,
  compareTitles,
  haystackOf,
  matchesQuery,
  needsBranch,
  shortName,
  topicOf,
  typeBySlug,
  typeByValue,
  yearBySlug,
  type Resource,
  type Topic,
} from "./catalog";
import "./resources.css";

type Status = "idle" | "loading" | "ready" | "error";
type Sort = "az" | "za";

interface Item {
  resource: Resource;
  topic: Topic;
  haystack: string;
}

const GROUP_PREVIEW = 6;

const ResourceSearch: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const location = useLocation();

  /* ---------------- URL-backed state ---------------- */
  const type = typeBySlug(params.get("type"));
  const year = yearBySlug(params.get("year"));
  const branch = needsBranch(year) ? params.get("branch") : null;
  const spec = needsBranch(year) ? params.get("spec") : null;
  const subject = params.get("subject");
  const sort: Sort = params.get("sort") === "za" ? "za" : "az";
  const urlQuery = params.get("q") ?? "";

  const update = useCallback(
    (changes: Record<string, string | null>, replace = false) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(changes)) {
            if (v === null || v === "") next.delete(k);
            else next.set(k, v);
          }
          return next;
        },
        { replace, state: null },
      );
    },
    [setParams],
  );

  // Old links (navbar / footer / home cards) passed the type in router state.
  useEffect(() => {
    const legacy = typeByValue((location.state as { resourceType?: string } | null)?.resourceType);
    if (legacy && !params.get("type")) update({ type: legacy.slug }, true);
  }, [location.state, params, update]);

  /* ---------------- search box (debounced into the URL) ---------------- */
  const [query, setQuery] = useState(urlQuery);
  const inputRef = useRef<HTMLInputElement>(null);

  const pushedQuery = useRef(urlQuery);

  // Follow the URL when it changes from outside (back button, "Clear filters").
  useEffect(() => {
    if (urlQuery !== pushedQuery.current) {
      pushedQuery.current = urlQuery;
      setQuery(urlQuery);
    }
  }, [urlQuery]);

  useEffect(() => {
    const value = query.trim() ? query : "";
    if (value === pushedQuery.current) return;
    const t = window.setTimeout(() => {
      pushedQuery.current = value;
      update({ q: value || null }, true);
    }, 250);
    return () => window.clearTimeout(t);
  }, [query, update]);

  // Press "/" anywhere to jump to the search box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = target.closest("input, textarea, select, [contenteditable=true]");
      if (e.key === "/" && !typing) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ---------------- data ---------------- */
  const ready = !needsBranch(year) || (!!branch && !!spec);
  const dataQuery: ResourceQuery | null = useMemo(
    () => (ready ? { type: type.value, year: year.value, degree: branch, specialisation: spec } : null),
    [ready, type.value, year.value, branch, spec],
  );

  const [resources, setResources] = useState<Resource[]>(() => (dataQuery && peekResources(dataQuery)) || []);
  const [status, setStatus] = useState<Status>(() => (dataQuery && peekResources(dataQuery) ? "ready" : "idle"));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!dataQuery) {
      setResources([]);
      setStatus("idle");
      return;
    }
    let cancelled = false;
    const cached = peekResources(dataQuery);
    if (cached) {
      setResources(cached);
      setStatus("ready");
      return;
    }
    setResources([]);
    setStatus("loading");
    loadResources(dataQuery)
      .then((data) => {
        if (cancelled) return;
        setResources(data);
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setResources([]);
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [dataQuery, attempt]);

  /* ---------------- derived lists ---------------- */
  const items: Item[] = useMemo(
    () => resources.map((resource) => ({ resource, topic: topicOf(resource), haystack: haystackOf(resource) })),
    [resources],
  );

  const queryMatches = useMemo(
    () => (urlQuery.trim() ? items.filter((i) => matchesQuery(i.haystack, urlQuery)) : items),
    [items, urlQuery],
  );

  const topics = useMemo(() => {
    const counts = new Map<string, { topic: Topic; count: number }>();
    for (const i of items) {
      if (!counts.has(i.topic.name)) counts.set(i.topic.name, { topic: i.topic, count: 0 });
    }
    for (const i of queryMatches) counts.get(i.topic.name)!.count++;
    const all = [...counts.values()].sort((a, b) => shortName(a.topic.name).localeCompare(shortName(b.topic.name)));
    return {
      subjects: all.filter((t) => t.topic.kind === "subject"),
      languages: all.filter((t) => t.topic.kind === "language"),
    };
  }, [items, queryMatches]);

  const results = useMemo(() => {
    const list = subject ? queryMatches.filter((i) => i.topic.name === subject) : [...queryMatches];
    list.sort((a, b) => compareTitles(a.resource, b.resource));
    if (sort === "za") list.reverse();
    return list;
  }, [queryMatches, subject, sort]);

  const grouped = !subject && !urlQuery.trim();
  const groups = useMemo(() => {
    if (!grouped) return [];
    const map = new Map<string, Item[]>();
    for (const i of results) {
      if (!map.has(i.topic.name)) map.set(i.topic.name, []);
      map.get(i.topic.name)!.push(i);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [grouped, results]);

  /* ---------------- misc ---------------- */
  useEffect(() => {
    document.title = `${subject ? `${subject} · ` : ""}${type.label} | Acehive`;
    return () => {
      document.title = "Acehive";
    };
  }, [type.label, subject]);

  const from = `${location.pathname}${location.search}`;
  const resultsRef = useRef<HTMLDivElement>(null);

  const pickSubject = (name: string | null) => {
    update({ subject: name === subject ? null : name });
    // On phones the chips sit above the fold; bring results into view.
    if (name && window.innerWidth < 768) {
      window.setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    }
  };

  const clearAll = () => {
    setQuery("");
    pushedQuery.current = "";
    update({ subject: null, q: null, sort: null });
  };

  const hasFilters = !!subject || !!urlQuery.trim();

  /* ---------------- render ---------------- */
  return (
    <div className="ah-page">
      <Navbar />

      {/* Hero: what are you looking for? */}
      <header className="ah-hero">
        <div className="container">
          <h1 className="ah-hero__title">Find your papers in seconds</h1>
          <p className="ah-hero__sub">Pick a type, tap a subject — or just search.</p>

          <form className="ah-search" role="search" onSubmit={(e) => e.preventDefault()}>
            <BsSearch className="ah-search__icon" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              className="ah-search__input"
              placeholder={`Search ${type.plural} — e.g. "Chemistry", "OODP", "2023"`}
              aria-label={`Search ${type.label}`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setQuery("");
                if (e.key === "Enter") resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              autoComplete="off"
              enterKeyHint="search"
            />
            {query ? (
              <button type="button" className="ah-search__clear" onClick={() => setQuery("")} aria-label="Clear search">
                <BsXLg />
              </button>
            ) : (
              <kbd className="ah-search__kbd d-none d-md-inline">/</kbd>
            )}
          </form>

          <nav className="ah-types" aria-label="Resource type">
            {RESOURCE_TYPES.map((t) => (
              <button
                key={t.slug}
                type="button"
                className={`ah-type ${t.slug === type.slug ? "is-active" : ""}`}
                aria-pressed={t.slug === type.slug}
                onClick={() => update({ type: t.slug === RESOURCE_TYPES[0].slug ? null : t.slug, subject: null })}
              >
                <t.Icon aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="container ah-main">
        {/* Filters */}
        <section className="ah-filters" aria-label="Filters">
          <div className="ah-filter-row">
            <span className="ah-filter-label">Year</span>
            <div className="ah-chips">
              {YEARS.map((y) => (
                <button
                  key={y.slug}
                  type="button"
                  className={`ah-chip ${y.slug === year.slug ? "is-active" : ""}`}
                  aria-pressed={y.slug === year.slug}
                  disabled={!y.available}
                  title={y.available ? undefined : "Coming soon"}
                  onClick={() =>
                    update({ year: y.slug === YEARS[0].slug ? null : y.slug, subject: null, branch: null, spec: null })
                  }
                >
                  {y.label}
                  {!y.available && <span className="ah-chip__soon">Soon</span>}
                </button>
              ))}
            </div>
          </div>

          {needsBranch(year) && (
            <div className="ah-filter-row">
              <span className="ah-filter-label">Branch</span>
              <div className="ah-selects">
                <select
                  className="form-select"
                  value={branch ?? ""}
                  onChange={(e) => update({ branch: e.target.value, spec: null, subject: null })}
                  aria-label="Branch"
                >
                  <option value="" disabled>
                    Choose your branch
                  </option>
                  {BRANCH_NAMES.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
                <select
                  className="form-select"
                  value={spec ?? ""}
                  onChange={(e) => update({ spec: e.target.value, subject: null })}
                  disabled={!branch}
                  aria-label="Specialisation"
                >
                  <option value="" disabled>
                    Choose specialisation
                  </option>
                  {(branch ? BRANCHES[branch] ?? [] : []).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {ready && (
            <div className="ah-filter-row ah-filter-row--subjects">
              <span className="ah-filter-label">Subject</span>
              <div className="ah-chips ah-chips--scroll">
                {status === "loading" && resources.length === 0 ? (
                  Array.from({ length: 6 }, (_, i) => <span key={i} className="ah-chip ah-chip--ghost ah-shimmer" />)
                ) : (
                  <>
                    <button
                      type="button"
                      className={`ah-chip ${!subject ? "is-active" : ""}`}
                      aria-pressed={!subject}
                      onClick={() => pickSubject(null)}
                    >
                      All <span className="ah-chip__count">{queryMatches.length}</span>
                    </button>
                    {topics.subjects.map(({ topic, count }) => (
                      <button
                        key={topic.name}
                        type="button"
                        className={`ah-chip ${subject === topic.name ? "is-active" : ""}`}
                        aria-pressed={subject === topic.name}
                        disabled={count === 0 && subject !== topic.name}
                        title={topic.name}
                        onClick={() => pickSubject(topic.name)}
                      >
                        {shortName(topic.name)} <span className="ah-chip__count">{count}</span>
                      </button>
                    ))}
                    {topics.languages.length > 0 && <span className="ah-chips__divider">Languages</span>}
                    {topics.languages.map(({ topic, count }) => (
                      <button
                        key={topic.name}
                        type="button"
                        className={`ah-chip ah-chip--lang ${subject === topic.name ? "is-active" : ""}`}
                        aria-pressed={subject === topic.name}
                        disabled={count === 0 && subject !== topic.name}
                        onClick={() => pickSubject(topic.name)}
                      >
                        {topic.name} <span className="ah-chip__count">{count}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Results */}
        <section className="ah-results" ref={resultsRef} aria-live="polite" aria-busy={status === "loading"}>
          {!ready ? (
            <EmptyState
              icon={BsSignpostSplit}
              title="Choose your branch and specialisation"
              text="Papers for later years are organised by branch. Pick yours above to see them."
            />
          ) : status === "error" ? (
            <EmptyState
              icon={BsWifiOff}
              title="We couldn't load the papers"
              text="Check your connection and try again."
              action={
                <button className="btn btn-dark" onClick={() => setAttempt((a) => a + 1)}>
                  <BsArrowClockwise className="me-2" />
                  Try again
                </button>
              }
            />
          ) : status === "loading" && resources.length === 0 ? (
            <div className="ah-grid">
              {Array.from({ length: 6 }, (_, i) => (
                <ResourceCardSkeleton key={i} />
              ))}
            </div>
          ) : status === "ready" && items.length === 0 ? (
            <EmptyState
              icon={BsInbox}
              title={`No ${type.plural} for ${year.label} yet`}
              text="We're adding more all the time. Meanwhile, try another resource type."
              action={
                <div className="d-flex flex-wrap gap-2 justify-content-center">
                  {RESOURCE_TYPES.filter((t) => t.slug !== type.slug).map((t) => (
                    <button key={t.slug} className="btn btn-outline-dark" onClick={() => update({ type: t.slug })}>
                      <t.Icon className="me-2" />
                      {t.label}
                    </button>
                  ))}
                  <Link to="/#feedback" className="btn btn-dark">
                    Request a paper
                  </Link>
                </div>
              }
            />
          ) : (
            <>
              <div className="ah-results__bar">
                <p className="ah-results__count">
                  <strong>{results.length}</strong>{" "}
                  {results.length === 1 ? type.singular : type.plural}
                  {subject && (
                    <>
                      {" "}
                      in <strong>{subject}</strong>
                    </>
                  )}
                  {urlQuery.trim() && (
                    <>
                      {" "}
                      matching <strong>“{urlQuery.trim()}”</strong>
                    </>
                  )}
                </p>
                <div className="ah-results__tools">
                  {hasFilters && (
                    <button type="button" className="ah-link-btn" onClick={clearAll}>
                      Clear filters
                    </button>
                  )}
                  <label className="ah-sort">
                    <span className="visually-hidden">Sort</span>
                    <select
                      className="form-select form-select-sm"
                      value={sort}
                      onChange={(e) => update({ sort: e.target.value === "za" ? "za" : null }, true)}
                    >
                      <option value="az">Title A → Z</option>
                      <option value="za">Title Z → A</option>
                    </select>
                  </label>
                </div>
              </div>

              {results.length === 0 ? (
                <EmptyState
                  icon={BsSearch}
                  title="No matches"
                  text={
                    subject
                      ? `Nothing in ${subject} matches “${urlQuery.trim()}”.`
                      : `Nothing matches “${urlQuery.trim()}”. Try a shorter word or a subject name.`
                  }
                  action={
                    <div className="d-flex flex-wrap gap-2 justify-content-center">
                      <button className="btn btn-dark" onClick={clearAll}>
                        Clear search
                      </button>
                      <Link to="/#feedback" className="btn btn-outline-dark">
                        Request a paper
                      </Link>
                    </div>
                  }
                />
              ) : grouped ? (
                groups.map(([name, list]) => (
                  <div key={name} className="ah-group">
                    <div className="ah-group__head">
                      <h2 className="ah-group__title">
                        {name} <span className="ah-group__count">{list.length}</span>
                      </h2>
                      {list.length > GROUP_PREVIEW && (
                        <button type="button" className="ah-link-btn" onClick={() => pickSubject(name)}>
                          See all {list.length} <BsArrowRight />
                        </button>
                      )}
                    </div>
                    <div className="ah-grid">
                      {list.slice(0, GROUP_PREVIEW).map((i) => (
                        <ResourceCard key={i.resource.id} resource={i.resource} from={from} showTopic={false} />
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="ah-grid">
                  {results.map((i) => (
                    <ResourceCard key={i.resource.id} resource={i.resource} from={from} showTopic={!subject} />
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
};

const EmptyState: React.FC<{ icon: IconType; title: string; text: string; action?: React.ReactNode }> = ({
  icon: Icon,
  title,
  text,
  action,
}) => (
  <div className="ah-empty">
    <div className="ah-empty__icon">
      <Icon aria-hidden="true" />
    </div>
    <h2 className="ah-empty__title">{title}</h2>
    <p className="ah-empty__text">{text}</p>
    {action}
  </div>
);

export default ResourceSearch;
