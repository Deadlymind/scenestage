export const questions: readonly (readonly [question: string, answer: string])[] = [
  ["Do I need a 3D model?", "No. A bottle, can, box, phone, book or mug is built from its measurements in the studio, and your picture goes around it as the label."],
  [
    "Which 3D files can I open?",
    "GLB files, the binary form of glTF 2.0, up to 60 MB and 2 million triangles, with the textures inside. Files that are compressed with Draco, meshopt or KTX2 have to be exported again without compression.",
  ],
  [
    "How real are the light and the shadows?",
    "Each finished picture is the average of up to 72 exposures. Between them the lamps move across their own surface, the light of the room comes from another side and the opening of the lens shifts. That makes soft shadows and depth of field the way a large lamp and a real lens do. Reflections show the lamps, the paper and the neighbouring products as simple shapes, not every detail.",
  ],
  ["What does the HTML file contain?", "The viewer uses a sequence of rendered frames. It does not include the source model."],
  ["Why can I not save a film?", "Films are written with a part of the browser that Safari and some older browsers do not have for the WebM format. Use a current Chrome, Edge or Firefox, or save the 360° page instead: it works everywhere."],
  ["Where are my files processed?", "Your files are processed in this tab."],
  ["What does this browser remember?", "Your last set with the files it uses, the look of the site, the sizes you chose, your language and your theme. The privacy page has a button that clears the set, its files and your choices. Language and theme are changed in the header."],
  ["May I use the pictures for my shop?", "Yes. The pictures are yours, there is no watermark, and nobody has to be named."],
];
