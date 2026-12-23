export const guide = {
  kind: "Product photography",
  input: "GLB",
  output: "PNG, JPEG, WebP, HTML",
  steps: [
    "Load a self-contained GLB model or pick an object from the studio.",
    "Orbit the camera and adjust the backdrop, light and shadows.",
    "Save a high-resolution still or a draggable 360° view.",
  ],
  question: "What does the HTML file contain?",
  answer:
    "The viewer uses a sequence of rendered frames. It does not include the source model.",
} as const;
