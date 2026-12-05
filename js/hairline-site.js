/* Mounts each Hairline figure into its slots on the page: [data-hairline-slot="<name>"].
   A figure rests until its card asks it to play (the 'hairline:play' event); it then
   walks its tour once and goes back to rest, answering the pointer throughout. */
(() => {
  window.hairline = (figure) => {
    if (!window.HL) return;
    HL.inject(document);
    document.querySelectorAll(`[data-hairline-slot="${figure.name}"]`).forEach((stage) => {
      stage.setAttribute("data-hairline", figure.name);
      stage.setAttribute("role", "img");
      stage.setAttribute("aria-label", figure.means);
      const svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, stage);
      figure.mount({ stage, svg, read: { textContent: "rest" } }, figure.range[1]);
      let played = false;
      stage.addEventListener("hairline:play", () => {
        if (played || !figure.tour) return;
        played = true;
        const last = figure.tour.length - 1;
        const lap = HL.tour(stage, figure.tour, (i) => { if (i === last) lap.stop(); });
      });
    });
  };
})();
