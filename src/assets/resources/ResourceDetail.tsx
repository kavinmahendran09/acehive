import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  BsArrowLeft,
  BsArrowRight,
  BsCheck2,
  BsChevronLeft,
  BsChevronRight,
  BsDownload,
  BsFileEarmarkX,
  BsLink45Deg,
  BsWifiOff,
} from "react-icons/bs";
import Navbar from "../Navbar";
import Footer from "../Footer";
import ResourceCard from "./ResourceCard";
import { loadResourceById, loadResources } from "./api";
import { compareTitles, isPdf, searchUrl, topicOf, typeByValue, YEARS, type Resource } from "./catalog";
import "./resources.css";

interface NavState {
  resource?: Resource;
  from?: string;
}

const ResourceDetail: React.FC = () => {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const navState = (location.state ?? {}) as NavState & Partial<Resource>;

  // Old links passed the whole resource as router state with no id in the URL.
  const fromState: Resource | undefined =
    navState.resource ?? (navState.title && navState.file_urls ? (navState as Resource) : undefined);
  const id = params.get("id") ?? (fromState ? String(fromState.id) : null);

  const [resource, setResource] = useState<Resource | null>(fromState && String(fromState.id) === id ? fromState : null);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">(resource ? "ready" : "loading");
  const [related, setRelated] = useState<Resource[]>([]);
  const [copied, setCopied] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    setActive(0);
    if (fromState && String(fromState.id) === id) {
      setResource(fromState);
      setStatus("ready");
      return;
    }
    if (!id) {
      setStatus("missing");
      return;
    }
    let cancelled = false;
    setStatus("loading");
    loadResourceById(id)
      .then((r) => {
        if (cancelled) return;
        setResource(r);
        setStatus(r ? "ready" : "missing");
      })
      .catch(() => !cancelled && setStatus("error"));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Keep the id in the URL so the page can be refreshed and shared.
  useEffect(() => {
    if (resource && !params.get("id")) {
      navigate(`/resource-view?id=${encodeURIComponent(String(resource.id))}`, {
        replace: true,
        state: { resource, from: navState.from },
      });
    }
  }, [resource, params, navigate, navState.from]);

  const type = typeByValue(resource?.resource_type);
  const topic = resource ? topicOf(resource) : null;
  const yearSlug = YEARS.find((y) => y.value === resource?.year)?.slug;
  const backTo =
    navState.from ?? searchUrl({ type: type?.slug, year: yearSlug === "1" ? undefined : yearSlug, subject: topic?.name });

  // More papers from the same subject.
  useEffect(() => {
    if (!resource?.resource_type || !resource.year) return;
    let cancelled = false;
    loadResources({
      type: resource.resource_type,
      year: resource.year,
      degree: resource.year === "1st Year" ? null : resource.degree,
      specialisation: resource.year === "1st Year" ? null : resource.specialisation,
    })
      .then((all) => {
        if (cancelled) return;
        const mine = topicOf(resource).name;
        setRelated(
          all
            .filter((r) => r.id !== resource.id && topicOf(r).name === mine)
            .sort(compareTitles)
            .slice(0, 6),
        );
      })
      .catch(() => !cancelled && setRelated([]));
    return () => {
      cancelled = true;
    };
  }, [resource]);

  useEffect(() => {
    if (resource) document.title = `${resource.title} | Acehive`;
    return () => {
      document.title = "Acehive";
    };
  }, [resource]);

  const files = useMemo(() => resource?.file_urls?.filter(Boolean) ?? [], [resource]);
  const current = files[Math.min(active, files.length - 1)];

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share && window.innerWidth < 768) {
        await navigator.share({ title: resource?.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* user cancelled */
    }
  };

  const goBack = () => navigate(backTo);

  /* ---------------- states ---------------- */
  if (status !== "ready" || !resource) {
    return (
      <div className="ah-page">
        <Navbar />
        <main className="container ah-main">
          {status === "loading" ? (
            <div className="ah-detail-skeleton">
              <div className="ah-shimmer ah-line" style={{ width: "30%" }} />
              <div className="ah-shimmer ah-line ah-line--xl" style={{ width: "60%" }} />
              <div className="ah-shimmer ah-viewer-skeleton" />
            </div>
          ) : (
            <div className="ah-empty">
              <div className="ah-empty__icon">
                {status === "error" ? <BsWifiOff /> : <BsFileEarmarkX />}
              </div>
              <h2 className="ah-empty__title">
                {status === "error" ? "We couldn't load this resource" : "This resource isn't available"}
              </h2>
              <p className="ah-empty__text">
                {status === "error"
                  ? "Check your connection and try again."
                  : "It may have been moved or removed. Try searching for it instead."}
              </p>
              <div className="d-flex gap-2 justify-content-center">
                {status === "error" && (
                  <button className="btn btn-dark" onClick={() => window.location.reload()}>
                    Try again
                  </button>
                )}
                <Link to="/resources" className="btn btn-outline-dark">
                  Browse resources
                </Link>
              </div>
            </div>
          )}
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="ah-page">
      <Navbar />

      <main className="container ah-main ah-detail">
        <nav className="ah-crumbs" aria-label="Breadcrumb">
          <button type="button" className="ah-back" onClick={goBack}>
            <BsArrowLeft /> Back to results
          </button>
          <ol>
            <li>
              <Link to="/resources">Resources</Link>
            </li>
            {type && (
              <li>
                <Link to={searchUrl({ type: type.slug })}>{type.label}</Link>
              </li>
            )}
            {topic && type && (
              <li>
                <Link to={searchUrl({ type: type.slug, subject: topic.name })}>{topic.name}</Link>
              </li>
            )}
          </ol>
        </nav>

        <header className="ah-detail__head">
          <div>
            <div className="ah-detail__badges">
              {type && (
                <span className="ah-badge">
                  <type.Icon /> {type.singular}
                </span>
              )}
              {resource.year && <span className="ah-badge ah-badge--muted">{resource.year}</span>}
              {topic && <span className="ah-badge ah-badge--muted">{topic.name}</span>}
            </div>
            <h1 className="ah-detail__title">{resource.title}</h1>
            {resource.description && <p className="ah-detail__desc">{resource.description}</p>}
            {(resource.tags?.length ?? 0) > 0 && (
              <div className="ah-detail__tags">
                {resource.tags!.map((t) => (
                  <span key={t} className="ah-tag">
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="ah-detail__actions">
            {current && (
              <a className="btn btn-dark" href={current} target="_blank" rel="noopener noreferrer" download>
                <BsDownload className="me-2" />
                {files.length > 1 ? `Open ${isPdf(current) ? "PDF" : "page"} ${active + 1}` : "Open / Download"}
              </a>
            )}
            <button type="button" className="btn btn-outline-dark" onClick={share}>
              {copied ? <BsCheck2 className="me-2" /> : <BsLink45Deg className="me-2" />}
              {copied ? "Link copied" : "Share"}
            </button>
          </div>
        </header>

        {(resource.bullet_points?.length ?? 0) > 0 && (
          <section className="ah-detail__points">
            <h2 className="ah-section-title">What's inside</h2>
            <ul>
              {resource.bullet_points!.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="ah-viewer" aria-label="Preview">
          {files.length > 1 && (
            <div className="ah-viewer__tabs" role="tablist">
              {files.map((_, i) => (
                <button
                  key={i}
                  role="tab"
                  aria-selected={i === active}
                  className={`ah-chip ${i === active ? "is-active" : ""}`}
                  onClick={() => setActive(i)}
                >
                  {isPdf(files[i]) ? "PDF" : "Page"} {i + 1}
                </button>
              ))}
            </div>
          )}

          {files.length === 0 ? (
            <p className="text-muted m-0 p-4 text-center">No preview available for this resource.</p>
          ) : isPdf(current) ? (
            <>
              <iframe className="ah-viewer__pdf" src={current} title={resource.title} />
              <p className="ah-viewer__hint d-md-none">
                Preview not loading? <a href={current} target="_blank" rel="noopener noreferrer">Open the PDF</a>
              </p>
            </>
          ) : (
            <a href={current} target="_blank" rel="noopener noreferrer" className="ah-viewer__img">
              <img src={current} alt={`${resource.title} — page ${active + 1}`} />
            </a>
          )}

          {files.length > 1 && (
            <div className="ah-viewer__pager">
              <button
                className="btn btn-outline-dark btn-sm"
                disabled={active === 0}
                onClick={() => setActive((a) => a - 1)}
              >
                <BsChevronLeft /> Previous
              </button>
              <span>
                {active + 1} / {files.length}
              </span>
              <button
                className="btn btn-outline-dark btn-sm"
                disabled={active === files.length - 1}
                onClick={() => setActive((a) => a + 1)}
              >
                Next <BsChevronRight />
              </button>
            </div>
          )}
        </section>

        {related.length > 0 && topic && (
          <section className="ah-related">
            <div className="ah-group__head">
              <h2 className="ah-group__title">More {topic.name}</h2>
              {type && (
                <Link className="ah-link-btn" to={searchUrl({ type: type.slug, subject: topic.name })}>
                  See all <BsArrowRight />
                </Link>
              )}
            </div>
            <div className="ah-grid">
              {related.map((r) => (
                <ResourceCard key={r.id} resource={r} from={navState.from} showTopic={false} />
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default ResourceDetail;
