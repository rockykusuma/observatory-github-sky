import { useState } from "react";
import { getParam, setParam } from "./urlstate.js";
import Starfield from "./components/Starfield.jsx";
import Hero from "./components/Hero.jsx";
import Almanac from "./components/Almanac.jsx";
import AskTheSky from "./components/AskTheSky.jsx";
import SkyChart from "./components/SkyChart.jsx";
import AINebula from "./components/AINebula.jsx";
import Leaderboard from "./components/Leaderboard.jsx";
import SkyReplay from "./components/SkyReplay.jsx";
import TimeMachine from "./components/TimeMachine.jsx";
import EclipseWatch from "./components/EclipseWatch.jsx";
import SupernovaWatch from "./components/SupernovaWatch.jsx";
import DeepField from "./components/DeepField.jsx";
import NightHistory from "./components/NightHistory.jsx";
import Spectrograph from "./components/Spectrograph.jsx";
import YourSky from "./components/YourSky.jsx";
import ObserversLog from "./components/ObserversLog.jsx";
import SkyAtlas from "./components/SkyAtlas.jsx";
import Settings from "./components/Settings.jsx";
import Planetarium from "./components/Planetarium.jsx";
import SkyReport from "./components/SkyReport.jsx";
import FieldNotes from "./components/FieldNotes.jsx";

export default function App() {
  const [planetarium, setPlanetarium] = useState(false);
  // Deep link: ?notes=open lands straight in the Field Notes.
  const [notes, setNotesState] = useState(() => getParam("notes") === "open");
  const setNotes = (open) => {
    setNotesState(open);
    setParam("notes", open ? "open" : null);
  };
  // Deep link: ?report=YYYY-MM-DD opens that week's report.
  const [report, setReportState] = useState(() => getParam("report") !== null);
  const setReport = (open) => {
    setReportState(open);
    setParam("report", open ? "latest" : null);
  };

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <>
      <Starfield />
      <div className="page">
        <header className="masthead">
          <div className="masthead-brand">
            <span className="masthead-title">🔭 The Observatory</span>
            <span className="masthead-sub">github, charted nightly</span>
          </div>
          <div className="masthead-right">
            <span className="masthead-date">{today}</span>
            <button className="btn-planetarium" onClick={() => setNotes(true)}>
              ✎ Field Notes
            </button>
            <Settings />
            <button className="btn-planetarium" onClick={() => setPlanetarium(true)}>
              ✦ Planetarium
            </button>
          </div>
        </header>

        <SkyAtlas />

        <Hero />
        <Almanac />

        {/* tonight's sky, broad → faint */}
        <SkyChart />
        <SupernovaWatch />
        <AINebula />
        <Leaderboard />
        <DeepField />

        {/* through time */}
        <SkyReplay onOpenReport={() => setReport(true)} />
        <TimeMachine />
        <NightHistory />

        {/* instruments: one star → two → yours → any */}
        <Spectrograph />
        <EclipseWatch />
        <YourSky />
        <AskTheSky />

        {/* closing entry */}
        <ObserversLog />

        <footer className="colophon">
          <span>
            Rankings blend GitHub's official trending signal (stars gained per day)
            with archival queries over repositories born in each window.
          </span>
          <span>
            data: <a href="https://docs.github.com/en/rest/search" target="_blank" rel="noreferrer">GitHub Search API</a>
            {" + "}
            <a href="https://github.com/trending" target="_blank" rel="noreferrer">github.com/trending</a>
            {" · "}
            <button className="colophon-link" onClick={() => setNotes(true)}>
              how the instrument works
            </button>
            {" · "}
            <button className="colophon-link" onClick={() => setReport(true)}>
              weekly sky report
            </button>
            {" · "}
            <a href="/feed.xml">RSS</a>
            {" · "}built under clear skies
          </span>
        </footer>
      </div>

      {planetarium && <Planetarium onClose={() => setPlanetarium(false)} />}
      {report && <SkyReport onClose={() => setReport(false)} />}
      {notes && <FieldNotes onClose={() => setNotes(false)} />}
    </>
  );
}
