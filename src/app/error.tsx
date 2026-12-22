"use client";
import { Pinned } from "@/parts/Pinned";
import "./text.css";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="lost">
      <div>
        <h1>A lamp has gone out</h1>
        <p>Something on this page stopped working. Your last set is still kept in this browser.</p>
        <button className="btn btn-main" type="button" onClick={reset}>
          Try again
        </button>
      </div>
      <Pinned still="step-table-dark" width={480} height={720} alt="A bottle in a dark room" />
    </section>
  );
}
