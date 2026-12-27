"use client";

import { useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import s from "./home.module.css";

const tasks = [
  "Check your items against the accepted examples.",
  "Separate materials by category.",
  "Empty containers and rinse off food residue.",
  "Keep paper and cardboard dry.",
  "Flatten empty boxes to save space.",
  "Have everything ready at the agreed pickup spot.",
];

export function Preparation() {
  const [done, setDone] = useState<string[]>([]);
  return (
    <section className={s.split} aria-labelledby="prepare-title">
      <div>
        <p className={s.eyebrow}>Pickup checklist</p>
        <h2 id="prepare-title">Get ready for pickup</h2>
        <p className={s.copy}>
          Tick off each task as you pack. Your checklist stays on this page and
          resets when you reload.
        </p>
        <div className={s.controls}>
          <span role="status">
            {done.length === tasks.length
              ? "Ready for pickup!"
              : done.length + " of " + tasks.length + " done"}
          </span>
          <button
            type="button"
            onClick={() => setDone([])}
            disabled={!done.length}
          >
            <RotateCcw size={15} aria-hidden /> Reset
          </button>
        </div>
        <progress
          className={s.progress}
          aria-label="Pickup preparation"
          value={done.length}
          max={tasks.length}
        />
      </div>
      <ul className={s.tasks}>
        {tasks.map((task) => (
          <li key={task}>
            <label>
              <input
                type="checkbox"
                checked={done.includes(task)}
                onChange={(event) => {
                  const checked = event.currentTarget.checked;
                  setDone((previous) =>
                    checked
                      ? [...previous, task]
                      : previous.filter((t) => t !== task),
                  );
                }}
              />
              <span aria-hidden>
                <Check size={16} strokeWidth={3} />
              </span>
              {task}
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
