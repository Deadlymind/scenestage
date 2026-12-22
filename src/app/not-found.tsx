import Link from "next/link";
import { Pinned } from "@/parts/Pinned";
import { StudioLink } from "@/parts/StudioLink";
import "./text.css";

export const metadata = { title: { absolute: "Page not found · SceneStage" }, description: "There is no page at this address.", robots: { index: false } };

export default function NotFound() {
  return (
    <section className="lost">
      <div>
        <h1>Nothing on the label</h1>
        <p>There is no page at this address. The studio is next door, and the lamps are on.</p>
        <div className="row">
          <StudioLink className="btn btn-main">Open the studio</StudioLink>
          <Link href="/" className="btn">
            Home
          </Link>
        </div>
      </div>
      <Pinned still="step-table" width={480} height={720} alt="A white bottle without a label" />
    </section>
  );
}
