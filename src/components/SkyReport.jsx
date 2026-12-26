import { useEffect, useState } from "react";
import { formatStars, LANGUAGE_COLORS } from "../api";
import { fetchReport, fetchReportWeeks } from "../archive";
import { formatRatio, spikeClass } from "../supernova";
import { getParam, setParam } from "../urlstate";

// Archive dates are UTC days.
const formatDay = (date, opts = { month: "long", day: "numeric" }) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });

const repoLink = (fullName) => (
  <a className="report-repo" href={`https://github.com/${fullName}`} target="_blank" rel="noreferrer">
    {fullName}
  </a>
);

/** The weekly sky report, opened with ?report=latest or ?report=YYYY-MM-DD (the Sunday it ends on). */
export default function SkyReport({ onClose }) {
  const [weeks, setWeeks] = useState(null);
  const [week, setWeek] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  useEffect(() => {
    fetchReportWeeks()
      .then((list) => {
        const linked = getParam("report");
        setWeeks(list);
        setWeek(list.includes(linked) ? linked : list.at(-1) ?? null);
      })
      .catch(() => setError(true));
  }, []);

  useEffect(() => {
    if (!week) return;
    let dead = false;
    setError(false);
    fetchReport(week)
      .then((r) => !dead && setReport(r))
      .catch(() => !dead && setError(true));
    return () => { dead = true; };
  }, [week]);

  const choose = (w) => {
    setWeek(w);
    setParam("report", w);
  };

  return (
    <div className="fieldnotes" role="dialog" aria-label="Weekly sky report">
      <div className="plan-head">
        <span className="plan-title">☄ Weekly sky report</span>
        <button className="plan-close" onClick={onClose}>✕ close</button>
      </div>

      <div className="fn-scroll">
        <div className="fn-inner">
          {error && (
            <div className="state"><span className="big">☁</span>The report is out of reach right now. Try again in a minute.</div>
          )}
          {!error && weeks?.length === 0 && (
            <div className="state">
              <span className="big">🌘</span>
              The first report comes out once a full week closes, on Monday (UTC).
            </div>
          )}
          {!error && (!weeks || (week && !report)) && (
            <div className="state pulse"><span className="big">✦</span>Collecting the week's observations…</div>
          )}

          {!error && report && (
            <>
              <div className="replay-controls report-head">
                <h2 className="section-title">Week ending {formatDay(report.week)}</h2>
                {weeks.length > 1 && (
                  <select className="select" value={week} onChange={(e) => choose(e.target.value)} aria-label="Week">
                    {[...weeks].reverse().map((w) => (
                      <option key={w} value={w}>{formatDay(w, { month: "short", day: "numeric", year: "numeric" })}</option>
                    ))}
                  </select>
                )}
              </div>
              <p className="fn-intro">
                {report.repos} repositories reached GitHub's trending chart and gathered{" "}
                {formatStars(report.gained)} stars between them.
                {report.nights.length < 7 && ` Recorded on ${report.nights.length} of 7 nights.`}
              </p>

              <h3 className="fn-title">Brightest of the week</h3>
              <ol className="report-list">
                {report.brightest.map((r) => (
                  <li key={r.fullName}>
                    <span className="report-value">+{formatStars(r.gained)}</span>
                    <span>
                      {repoLink(r.fullName)}
                      {r.description && <span className="report-desc">{r.description}</span>}
                      <span className="lang-name">
                        best rank #{r.bestRank} · {r.nights} {r.nights === 1 ? "night" : "nights"} on the chart
                      </span>
                    </span>
                  </li>
                ))}
              </ol>

              <h3 className="fn-title">New supernovae</h3>
              {report.supernovae.length === 0 && <p className="fn-body">A calm week. Nothing new detonated.</p>}
              <ol className="report-list">
                {report.supernovae.map((s) => (
                  <li key={s.fullName}>
                    <span className="report-value">×{formatRatio(s.ratio)}</span>
                    <span>
                      {repoLink(s.fullName)}
                      {s.description && <span className="report-desc">{s.description}</span>}
                      <span className="lang-name">{s.name} · {spikeClass(s.ratio).label} · +{formatStars(s.gained)} that day</span>
                    </span>
                  </li>
                ))}
              </ol>

              <h3 className="fn-title">Written in</h3>
              <p className="report-languages">
                {report.languages.map((l) => (
                  <span key={l.name}>
                    <span className="lang-dot" style={{ background: LANGUAGE_COLORS[l.name] ?? "#8b949e" }} />
                    {l.name} {l.count}
                  </span>
                ))}
              </p>
              <p className="fn-outro">
                Published every Monday. <a className="note-link" href="/feed.xml">Follow by RSS</a> to get it with the week's supernovae.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
