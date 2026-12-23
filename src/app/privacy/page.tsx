import { DesignNote } from "@/design/DesignSwitch";
import { ClearWork } from "@/parts/ClearWork";
import { Pinned } from "@/parts/Pinned";
import { about, source } from "../about";
import "../text.css";

export const metadata = about("/privacy/", "Privacy", "Your pictures and models stay in this browser. What SceneStage keeps on your device, and how to clear it.");

export default function Page() {
  return (
    <article className="text-page">
      <header>
        <h1>What happens on this set stays on this set</h1>
        <Pinned still="studio-midnight-dark" width={1120} height={752} alt="A box, a bottle and a can in a dark room" />
      </header>
      <div className="clauses">
        <section>
          <h2>Files stay on your device</h2>
          <p>Pictures and models that you open are read, lit and photographed by your own browser. They are never uploaded, because there is no server that could take them.</p>
        </section>
        <section>
          <h2>Browser storage</h2>
          <p>This browser keeps your last set and the files you opened for it, so that you can close the tab and carry on later. It also remembers the look of the site, your language and your theme, and a copy of the site itself, so that it opens without a connection. Other websites cannot read any of this.</p>
          <ClearWork />
        </section>
        <section>
          <h2>Downloads</h2>
          <p>A saved picture holds the picture and nothing else: no name, no place and no date. A 360° page holds pictures of your model, never the model itself. A lighting plan lists your lamps and nothing about you.</p>
        </section>
        <section>
          <h2>No counting, no advertising</h2>
          <p>The pages contain no trackers and no advertising, and no cookies that serve either. The whole source code is public, so you do not have to take our word for it.</p>
          <DesignNote />
          <a href={source}>View source</a>
        </section>
      </div>
    </article>
  );
}
