/* Mounts each Hairline figure into its slot on the page: [data-hairline-slot="<name>"].
   The page drives the figures (see stage.js): each one keeps its projection in
   window.hairlineFigures so a callout can point at a part of the drawing. */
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
    const handle = figure.mount({ stage, svg, read: { textContent: "rest" } }, figure.range[1]);
    window.hairlineFigures[figure.name] = { stage, at: handle.at };
    document.dispatchEvent(new CustomEvent("hairline:ready", { detail: figure.name }));
  };
})();
