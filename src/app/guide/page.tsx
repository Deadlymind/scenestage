import { Lesson } from "@/guide/Lesson";
import { lessons } from "@/guide/lessons";
import { Steps } from "@/guide/Steps";
import { StudioLink } from "@/parts/StudioLink";
import { about } from "../about";
import "@/guide/guide.css";

export const metadata = about("/guide/", "How it works", "Five steps from an empty table to a product photo, and three lamps to try: a soft one, a low one and two from behind.");

export default function Page() {
  return (
    <>
      <article className="course" data-look="arctic">
        <header>
          <h1>From an empty table to the picture</h1>
          <StudioLink className="btn btn-main">Open the studio</StudioLink>
        </header>
        <Steps />
      </article>
      {lessons.map(({ id }, at) => (
        <Lesson key={id} at={at} />
      ))}
    </>
  );
}
