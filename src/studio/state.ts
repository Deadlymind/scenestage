/** The four things one can work on. */
export const tabs = ["products", "light", "paper", "camera"] as const;
export type Tab = (typeof tabs)[number];
export const tabNames: Record<Tab, string> = { products: "Products", light: "Light", paper: "Paper", camera: "Camera" };
/** The dialog that is open, if there is one. */
export type Dialogs = "film" | "page" | "list" | null;
