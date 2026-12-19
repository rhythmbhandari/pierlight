import { createScene } from "pierlight";
import { greenLight } from "pierlight/presets";

// Same seed and time, same picture: render an exact moment at a fixed size and save it,
// for posters, wallpapers or link-preview images.
const frame = document.querySelector<HTMLDivElement>("#frame")!;
const time = document.querySelector<HTMLInputElement>("#time")!;
const seed = document.querySelector<HTMLInputElement>("#seed")!;
const save = document.querySelector<HTMLButtonElement>("#save")!;

let scene = make();
function make() {
  const s = createScene(frame, {
    ...greenLight(),
    seed: Number(seed.value),
    motion: "reduced",
    maxPixelRatio: 2,
  });
  void s.ready.then(() => s.renderAt(Number(time.value)));
  return s;
}

time.addEventListener("input", () => scene.renderAt(Number(time.value)));
seed.addEventListener("change", () => {
  scene.destroy();
  scene = make();
});
save.addEventListener("click", () => {
  scene.renderAt(Number(time.value)); // draw and read in the same task: WebGL keeps the picture until then
  scene.canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `pierlight-${seed.value}-${time.value}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
});
