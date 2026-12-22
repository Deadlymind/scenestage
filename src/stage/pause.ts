/**
 * Lets the page do other things in between. Browsers slow timers down to one
 * second in a tab that is out of sight. Messages stay quick, so a film goes on
 * while its maker looks at something else.
 */
export const pause = (time = 0) =>
  new Promise<void>((resolve) => {
    if (!document.hidden) {
      setTimeout(resolve, time);
      return;
    }
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });
