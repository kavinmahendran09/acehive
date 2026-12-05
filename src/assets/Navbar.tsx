import React from "react";
import { Link, useLocation } from "react-router-dom";
import { RESOURCE_TYPES, searchUrl } from "./resources/catalog";

const Navbar: React.FC = () => {
  const location = useLocation();


  const isHomeActive = location.pathname === "/";
  const isAboutActive = location.pathname === "/about";
  const isRankingActive = location.pathname === "/ranking-matrix";


  const isResourcesActive =
    location.pathname === "/resources" ||
    location.pathname === "/ct-home" ||
    location.pathname === "/resource-view" ||
    location.pathname === "/sem-papers" ||
    location.pathname === "/study-materials";



  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark">
      <div className="container-fluid">
        <Link className="navbar-brand" to="/">
          Acehive
        </Link>
        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navbarNavDropdown"
          aria-controls="navbarNavDropdown"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon"></span>
        </button>
        <div className="collapse navbar-collapse" id="navbarNavDropdown">
          <ul className="navbar-nav">
            {/* Home Link */}
            <li className="nav-item">
              <Link
                className={`nav-link ${isHomeActive ? "active" : ""}`}
                aria-current="page"
                to="/"
              >
                Home
              </Link>
            </li>

            {/* About Link */}
            <li className="nav-item">
              <Link
                className={`nav-link ${isAboutActive ? "active" : ""}`}
                to="/about"
              >
                About
              </Link>
            </li>

            {/* Resources Dropdown */}
            <li className="nav-item dropdown">
              <button
                className={`nav-link dropdown-toggle ${
                  isResourcesActive ? "active" : ""
                }`}
                type="button"
                data-bs-toggle="dropdown"
                aria-expanded={isResourcesActive ? "true" : "false"}
              >
                Resources
              </button>
              <ul className="dropdown-menu">
                {RESOURCE_TYPES.map((t) => (
                  <li key={t.slug}>
                    <Link className="dropdown-item" to={searchUrl({ type: t.slug })}>
                      <t.Icon className="me-2" aria-hidden="true" />
                      {t.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>

            <li className="nav-item">
              <Link
                className={`nav-link d-flex align-items-center ${
                  isRankingActive ? "active" : ""
                }`}
                to="/ranking-matrix"
              >
                Ranking Matrix
                <span className="badge bg-danger ms-2">New</span>
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
