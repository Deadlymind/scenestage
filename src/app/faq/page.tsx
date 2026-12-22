import { ChevronDown } from "lucide-react";
import { Pinned } from "@/parts/Pinned";
import { StudioLink } from "@/parts/StudioLink";
import { about } from "../about";
import { questions } from "./questions";
import "../text.css";

export const metadata = about("/faq/", "FAQ", "Which files SceneStage opens, how it makes its light, what it can save and what it keeps in your browser.");

const facts = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: questions.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
};

export default function Page() {
  return (
    <article className="text-page">
      <script type="application/ld+json">{JSON.stringify(facts)}</script>
      <header>
        <h1>Good questions</h1>
        <StudioLink className="btn btn-main">Open the studio</StudioLink>
        <Pinned still="turntable-arctic" width={960} height={768} alt="A book called The long wait and a mug that says Later, on pink paper" />
      </header>
      <div className="answers">
        {questions.map(([question, answer], index) => (
          <details key={question} open={index === 0}>
            <summary>
              <h2>{question}</h2>
              <ChevronDown size={22} aria-hidden="true" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </article>
  );
}
