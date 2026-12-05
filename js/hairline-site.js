/* Mounts a Hairline figure into its slot on the page: [data-hairline-slot="<name>"].
   The figure rests until it is seen, walks its tour once, then answers the pointer. */
(() => {
  window.hairline = (figure) => {
    const stage = document.querySelector(`[data-hairline-slot="${figure.name}"]`);
    if (!stage || !window.HL) return;
    HL.inject(document);
    stage.setAttribute("data-hairline", figure.name);
    stage.setAttribute("role", "img");
    stage.setAttribute("aria-label", figure.means);
    const svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, stage);
    const read = { textContent: "rest" };
    figure.mount({ stage, svg, read }, figure.range[1]);

    if (!figure.tour || !("IntersectionObserver" in window)) return;
    const last = figure.tour.length - 1;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      const lap = HL.tour(stage, figure.tour, (i) => { if (i === last) lap.stop(); });
    }, { threshold: 0.75 });
    io.observe(stage);
  };
})();
