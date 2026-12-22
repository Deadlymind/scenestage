import { lookIds } from "@/stage/set";

/** Where the chosen look is kept on this device. */
export const lookKey = "scenestage-look";
/** Is there while the studio keeps a set of the visitor's own. Then it does not begin with the picture of the sample. */
export const ownKey = "scenestage-own";
/** Runs before anything is painted, so that the page never shows the wrong colours. */
export const lookScript = `try{var l=localStorage.getItem("${lookKey}");if(${JSON.stringify(lookIds)}.includes(l))document.documentElement.dataset.look=l;if(localStorage.getItem("${ownKey}"))document.documentElement.dataset.own=""}catch(e){}`;
