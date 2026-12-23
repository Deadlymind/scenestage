import { afterEach, expect, it } from "vitest";
import { setDictionary } from "../i18n";
import { filename, showcase, viewerFilename } from "./scene";

const frames = ["data:image/webp;base64,bG9jYWw="];

afterEach(() => setDictionary("en", {}));

it("uses the current language for each standalone viewer", () => {
  setDictionary("ar", {
    "Product turntable": "عرض المنتج بزاوية 360°",
    Play: "تشغيل",
    Pause: "إيقاف مؤقت",
    Rotation: "الدوران",
    "Drag to rotate": "اسحب للتدوير",
  });
  const html = showcase(frames);
  expect(html).toContain('<html lang="ar" dir="rtl">');
  expect(html).toContain("<title>عرض المنتج بزاوية 360°</title>");
  expect(html).toContain('data-pause="إيقاف مؤقت">تشغيل</button>');
  expect(html).toContain('aria-label="الدوران"');
  expect(html).toContain("اسحب للتدوير");

  setDictionary("en", {});
  expect(showcase(frames)).toContain("Drag to rotate");
});

it("escapes viewer labels before embedding them in HTML", () => {
  setDictionary("fr", {
    "Product turntable": "Vue </title><script> & modèle",
    Pause: 'Pause "auto"',
  });
  const html = showcase(frames);
  expect(html).toContain("Vue &lt;/title&gt;&lt;script&gt; &amp; modèle");
  expect(html).toContain('data-pause="Pause &quot;auto&quot;"');
});

it("keeps user filenames and combining marks intact in localized downloads", () => {
  setDictionary("hi", { Headset: "हेडफ़ोन", turntable: "घूमता दृश्य" });
  expect(viewerFilename("Headset.glb")).toBe("Headset-घूमता-दृश्य.html");
  expect(filename("हेडफ़ोन", "800x800.png")).toBe("हेडफ़ोन-800x800.png");
});
