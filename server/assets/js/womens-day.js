/* Generated from frontend/static-scripts/site/womens-day.ts; edit the source. */
// The slider uncovers the coloured picture on /weltfrauentag/.
(() => {
    const picture = document.querySelector(".womens-day__picture");
    const slider = picture?.querySelector("input");
    if (!picture || !slider)
        return;
    const update = () => picture.style.setProperty("--reveal", `${slider.value}%`);
    slider.addEventListener("input", update);
    // The browser may restore the old position after going back.
    update();
})();
