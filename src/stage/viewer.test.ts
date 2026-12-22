import { afterEach, expect, it } from "vitest";
import { setDictionary } from "@/i18n";
import { viewer } from "./viewer";

const frames = ["data:image/webp;base64,bG9jYWw="];
afterEach(() => setDictionary("en", {}));

it("takes nothing but embedded pictures", () => {
  expect(() => viewer([])).toThrow();
  expect(() => viewer(["</script>"])).toThrow();
  expect(() => viewer(["https://example.com/a.png"])).toThrow();
  expect(viewer(frames)).toContain("Drag to rotate");
});

it("holds every picture once, also where the paper runs on", () => {
  const html = viewer(frames, { paper: "#BFD9DB", ink: "#0E2A33", endless: true });
  expect(html).toContain("border-image");
  expect(html.split(frames[0])).toHaveLength(2);
  expect(viewer(frames)).not.toContain("border-image");
});

it("speaks the language of the visitor", () => {
  setDictionary("ar", { "Product turntable": "عرض المنتج بزاوية 360°", Play: "تشغيل", Pause: "إيقاف مؤقت", Rotation: "الدوران", "Drag to rotate": "اسحب للتدوير" });
  const html = viewer(frames);
  expect(html).toContain('<html lang="ar" dir="rtl">');
  expect(html).toContain("<title>عرض المنتج بزاوية 360°</title>");
  expect(html).toContain('data-pause="إيقاف مؤقت">تشغيل</button>');
  expect(html).toContain('aria-label="الدوران"');
  expect(html).toContain("اسحب للتدوير");
});

it("escapes titles and labels, and refuses colours that are none", () => {
  setDictionary("fr", { "Product turntable": "Vue </title><script> & modèle", Pause: 'Pause "auto"' });
  expect(viewer(frames)).toContain("Vue &lt;/title&gt;&lt;script&gt; &amp; modèle");
  expect(viewer(frames)).toContain('data-pause="Pause &quot;auto&quot;"');
  expect(viewer(frames, { paper: "red;}</style>", ink: "#102030" }, "<b>")).toContain("--paper:#808080;--ink:#102030");
  expect(viewer(frames, undefined, "<b>")).toContain("<title>&lt;b&gt;</title>");
});
