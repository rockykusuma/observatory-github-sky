import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { searchTopRepos, formatStars } from "../api";
import { fetchLookBack } from "../archive";
import { almanacDate, almanacYears } from "../catalog";

export default function Almanac() {
  const [entry, setEntry] = useState(null);

  useEffect(() => {
    const now = new Date();
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()];

    const lookUp = async (year, saved) => {
      if (saved && year in saved) return { year, repo: saved[year] };
      const date = almanacDate(year, today[1], today[2]);
      const items = await searchTopRepos({
        from: date,
        to: date,
        perPage: 1,
        ttlMs: Infinity, // the past never changes
      });
      return { year, repo: items[0] };
    };

    fetchLookBack(...today).then((lookBack) =>
      Promise.allSettled(almanacYears(...today).map((y) => lookUp(y, lookBack?.almanac)))
    ).then((results) => {
      const ok = results
        .filter((r) => r.status === "fulfilled" && r.value.repo)
        .map((r) => r.value);
      if (!ok.length) return;
      ok.sort((a, b) => b.repo.stars - a.repo.stars);
      setEntry(ok[0]);
    });
  }, []);

  if (!entry) return null;
  const { year, repo } = entry;

  return (
    <motion.section
      className="almanac"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.8 }}
    >
      <span className="almanac-label">From the logbook · on this night in {year}</span>
      <p className="almanac-text">
        a star named{" "}
        <a href={repo.url} target="_blank" rel="noreferrer" className="almanac-repo">
          {repo.name}
        </a>{" "}
        first ignited in the <em>{repo.owner}</em> system. Tonight it shines at{" "}
        <span className="almanac-stars">★ {formatStars(repo.stars)}</span>.
      </p>
    </motion.section>
  );
}
