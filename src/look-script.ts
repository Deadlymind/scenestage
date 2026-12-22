import { lookIds } from "@/stage/set";

/** Where the chosen look is kept on this device. */
export const lookKey = "scenestage-look";
/** Runs before anything is painted, so that the page never shows the wrong colours. */
export const lookScript = `try{var l=localStorage.getItem("${lookKey}");if(${JSON.stringify(lookIds)}.includes(l))document.documentElement.dataset.look=l}catch(e){}`;
