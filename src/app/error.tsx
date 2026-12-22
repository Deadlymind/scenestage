"use client";
import "./text.css";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="text-page lost">
      <h1>A lamp has gone out</h1>
      <p>Something on this page stopped working. Your last set is still kept in this browser.</p>
      <button className="btn btn-main" type="button" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
