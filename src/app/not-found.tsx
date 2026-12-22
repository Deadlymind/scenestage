import Link from "next/link";
import { StudioLink } from "@/parts/StudioLink";
import "./text.css";

export const metadata = { title: { absolute: "Page not found · SceneStage" }, description: "There is no page at this address.", robots: { index: false } };

export default function NotFound() {
  return (
    <section className="text-page lost">
      <h1>Nothing on this set</h1>
      <p>There is no page at this address. The lights are on next door.</p>
      <div className="row">
        <StudioLink className="btn btn-main">Open the studio</StudioLink>
        <Link href="/" className="btn">
          Home
        </Link>
      </div>
    </section>
  );
}
