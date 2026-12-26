import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { formatStars, LANGUAGE_COLORS } from "../api";
import { fetchNight, fetchNights, rankChanges } from "../archive";
import { getParam, setParam, revealSection } from "../urlstate";

const REPLAY_NIGHTS = 7;
const FRAME_MS = 1800;
const SHOWN = 10;

// Archive dates are UTC days; format them as such so they never slip a day.
const formatNight = (date, opts = { month: "short", day: "numeric" }) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });

function Move({ change, since }) {
  if (change === null) return <span className="rank-mag">·</span>;
  if (change === "new") return <span className="rank-mag move-new">new</span>;
  if (change === 0) return <span className="rank-mag" aria-label={`unchanged since ${since}`}>—</span>;
  const up = change > 0;
  return (
    <span
      className={`rank-mag ${up ? "move-up" : "move-down"}`}
      aria-label={`${up ? "up" : "down"} ${Math.abs(change)} since ${since}`}
    >
      {up ? "▲" : "▼"}{Math.abs(change)}
    </span>
  );
}

export default function SkyReplay({ onOpenReport }) {
  const [nights, setNights] = useState(null);
  const [index, setIndex] = useState(0);
  const [chart, setChart] = useState(null); // { date, previousDate, repos, changes }
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);

  // Deep link: ?night=YYYY-MM-DD opens the archive on that night.
  useEffect(() => {
    const linked = getParam("night");
    fetchNights()
      .then((days) => {
        const at = days.indexOf(linked);
        setNights(days);
        setIndex(at >= 0 ? at : Math.max(0, days.length - 1));
      })
      .catch(() => setError(true));
    if (linked) revealSection("replay");
  }, []);

  const date = nights?.[index];
  const previousDate = nights?.[index - 1];

  useEffect(() => {
    if (!date) return;
    let dead = false;
    setError(false);
    Promise.all([fetchNight(date), previousDate ? fetchNight(previousDate) : null])
      .then(([repos, previous]) => {
        if (dead) return;
        setChart({ date, previousDate, repos: repos.slice(0, SHOWN), changes: rankChanges(repos, previous) });
      })
      .catch(() => {
        if (dead) return;
        setPlaying(false);
        setError(true);
      });
    return () => { dead = true; };
  }, [date, previousDate]);

  // Advance only once the current night is on screen, so a slow connection
  // slows the replay down instead of skipping nights.
  const shown = chart?.date === date;
  useEffect(() => {
    if (!playing || !shown) return;
    if (index >= nights.length - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setIndex(index + 1), FRAME_MS);
    return () => clearTimeout(t);
  }, [playing, shown, index, nights]);

  const goTo = (i) => {
    setPlaying(false);
    setIndex(i);
    setParam("night", nights[i]);
  };

  const togglePlay = () => {
    if (playing) return setPlaying(false);
    setParam("night", null);
    setIndex(Math.max(0, nights.length - REPLAY_NIGHTS));
    setPlaying(true);
  };

  const replayLength = Math.min(REPLAY_NIGHTS, nights?.length ?? 0);

  return (
    <section className="section" id="replay">
      <div className="section-head">
        <h2 className="section-title">Sky Replay</h2>
        <span className="section-note">
          {nights?.length
            ? `${nights.length} ${nights.length === 1 ? "night" : "nights"} on record · since ${formatNight(nights[0], { month: "short", day: "numeric", year: "numeric" })}`
            : "our own archive"}
        </span>
      </div>
      <p className="section-lede">
        GitHub's trending page forgets every night. The Observatory doesn't: each
        chart is recorded as it stood, so you can go back and watch repositories
        climb, fade, and vanish. Short on time? Read the{" "}
        <button className="colophon-link" onClick={onOpenReport}>weekly sky report</button>.
      </p>

      <div className="telescope">
        {error && (
          <div className="state">
            <span className="big">☁</span>
            The archive is out of reach right now. Try again in a minute.
          </div>
        )}
        {!error && nights?.length === 0 && (
          <div className="state">
            <span className="big">🌘</span>
            The recorder has just been switched on. The first night will appear here soon.
          </div>
        )}
        {!error && (!nights || (nights.length > 0 && !chart)) && (
          <div className="state pulse">
            <span className="big">🎞</span>
            Developing the plates…
          </div>
        )}

        {!error && chart && (
          <>
            <div className="replay-controls">
              {nights.length > 1 && (
                <button className="btn-planetarium" onClick={togglePlay}>
                  {playing ? "❚❚ pause" : `▶ replay ${replayLength} nights`}
                </button>
              )}
              <span className="replay-date">
                {formatNight(chart.date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
              </span>
            </div>
            {nights.length > 1 && (
              <input
                className="replay-scrubber"
                type="range"
                min={0}
                max={nights.length - 1}
                value={index}
                onChange={(e) => goTo(+e.target.value)}
                aria-label="Night"
                aria-valuetext={formatNight(date, { month: "long", day: "numeric", year: "numeric" })}
              />
            )}
            <p className="lightyears">
              {chart.previousDate
                ? `movement since ${formatNight(chart.previousDate)}`
                : "the first night on record, so nothing to compare it with yet"}
            </p>

            <div className="constellation">
              <AnimatePresence mode="popLayout" initial={false}>
                {chart.repos.map((r, i) => (
                  <motion.a
                    key={r.fullName}
                    layout="position"
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`repo-row rank-${i + 1}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <span className="rank-orb">
                      <span className="rank-num">{i + 1}</span>
                      <Move change={chart.changes[i]} since={chart.previousDate && formatNight(chart.previousDate)} />
                    </span>
                    <img className="repo-avatar" src={r.avatar} alt="" loading="lazy" />
                    <span className="repo-main">
                      <span className="repo-name">
                        <span className="owner">{r.owner} / </span>
                        {r.name}
                      </span>
                      {r.description && <span className="repo-desc">{r.description}</span>}
                      <span className="repo-meta">
                        {r.language && (
                          <>
                            <span
                              className="lang-dot"
                              style={{ background: LANGUAGE_COLORS[r.language] ?? "#8b949e" }}
                            />
                            <span className="lang-name">{r.language}</span>
                          </>
                        )}
                        <span className="lang-name">· ★ {formatStars(r.stars)}</span>
                      </span>
                    </span>
                    <span className="repo-stars">
                      <span className="count">{r.gained != null ? `+${formatStars(r.gained)}` : "·"}</span>
                      <span className="unit">that day</span>
                    </span>
                  </motion.a>
                ))}
              </AnimatePresence>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
