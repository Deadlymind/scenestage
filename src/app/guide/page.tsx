import { StudioLink } from "@/parts/StudioLink";
import { about } from "../about";
import "../text.css";

export const metadata = about("/guide/", "How it works", "From an empty table to a finished product photo.");

export default function Page() {
  return (
    <article className="text-page">
      <header>
        <h1>How it works</h1>
        <StudioLink className="btn btn-main">Open the studio</StudioLink>
      </header>
    </article>
  );
}
