/* Mounts each Hairline figure into its slot on the page: [data-hairline-slot="<name>"].
   The page drives the figures (see stage.js and contact.js): each one keeps its
   projection and its own lap in window.hairlineFigures, so the page can point
   at a part of the drawing and play its story, and says which part it is
   answering with a 'hairline:read' event. */
(() => {
  window.hairlineFigures = {};
  window.hairline = (figure) => {
    if (!window.HL) return;
    HL.inject(document);
    const stage = document.querySelector(`[data-hairline-slot="${figure.name}"]`);
    if (!stage) return;
    stage.setAttribute("data-hairline", figure.name);
    stage.setAttribute("role", "img");
    stage.setAttribute("aria-label", figure.means);
    const svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, stage);
    let text = "rest";
    const read = {
      get textContent() { return text; },
      set textContent(value) {
        text = String(value ?? "");
        stage.dispatchEvent(new CustomEvent("hairline:read", { detail: text }));
      },
    };
    const handle = figure.mount({ stage, svg, read }, figure.range[1]);
    window.hairlineFigures[figure.name] = { stage, at: handle.at, tour: figure.tour, go: handle.go };
    document.dispatchEvent(new CustomEvent("hairline:ready", { detail: figure.name }));
  };
})();
