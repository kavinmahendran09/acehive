import React, { useState } from "react";
import { Link } from "react-router-dom";
import { BsFileEarmarkPdf, BsFileEarmarkText, BsFiles } from "react-icons/bs";
import { isPdf, shortName, topicOf, typeByValue, type Resource } from "./catalog";

interface Props {
  resource: Resource;
  /** Where "Back to results" on the detail page should return to. */
  from?: string;
  showTopic?: boolean;
}

const Thumb: React.FC<{ resource: Resource }> = ({ resource }) => {
  const [failed, setFailed] = useState(false);
  const first = resource.file_urls?.[0];
  const type = typeByValue(resource.resource_type);
  const number = resource.title?.match(/\d+/)?.[0];

  if (!first || failed || isPdf(first)) {
    return (
      <div className="ah-thumb ah-thumb--doc" aria-hidden="true">
        {isPdf(first) ? <BsFileEarmarkPdf /> : type ? <type.Icon /> : <BsFileEarmarkText />}
        {number && <span className="ah-thumb__num">{number}</span>}
      </div>
    );
  }

  return (
    <div className="ah-thumb">
      <img src={first} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
    </div>
  );
};

const ResourceCard: React.FC<Props> = ({ resource, from, showTopic = true }) => {
  const topic = topicOf(resource);
  const files = resource.file_urls?.length ?? 0;
  const tags = (resource.tags ?? []).filter(Boolean);

  return (
    <article className="ah-card">
      <Link
        to={`/resource-view?id=${encodeURIComponent(String(resource.id))}`}
        state={{ resource, from }}
        className="ah-card__link"
        aria-label={`Open ${resource.title}`}
      >
        <Thumb resource={resource} />
        <div className="ah-card__body">
          {showTopic && (
            <span className={`ah-card__topic ${topic.kind === "language" ? "is-lang" : ""}`} title={topic.name}>
              {shortName(topic.name)}
            </span>
          )}
          <h3 className="ah-card__title">{resource.title}</h3>
          {resource.description && <p className="ah-card__desc">{resource.description}</p>}
          <div className="ah-card__meta">
            {tags.slice(0, 3).map((t) => (
              <span key={t} className="ah-tag">
                {t}
              </span>
            ))}
            {tags.length > 3 && <span className="ah-tag ah-tag--more">+{tags.length - 3}</span>}
            {files > 1 && (
              <span className="ah-card__files" title={`${files} files`}>
                <BsFiles aria-hidden="true" /> {files}
              </span>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
};

export const ResourceCardSkeleton: React.FC = () => (
  <div className="ah-card ah-card--skeleton" aria-hidden="true">
    <div className="ah-thumb ah-shimmer" />
    <div className="ah-card__body">
      <div className="ah-shimmer ah-line" style={{ width: "40%" }} />
      <div className="ah-shimmer ah-line ah-line--lg" style={{ width: "85%" }} />
      <div className="ah-shimmer ah-line" style={{ width: "70%" }} />
    </div>
  </div>
);

export default ResourceCard;
