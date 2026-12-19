import { createScene, type Scene, type ScenePatch } from "pierlight";
import { greenLight } from "pierlight/presets";

interface Control {
  readonly path: string; // "rain.density"
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

const GROUPS: Record<string, Control[]> = {
  Rain: [
    { path: "rain.density", min: 0, max: 2, step: 0.05 },
    { path: "rain.wind", min: -0.6, max: 0.6, step: 0.01 },
    { path: "rain.speed", min: 0, max: 3, step: 0.05 },
    { path: "rain.length", min: 0.2, max: 3, step: 0.05 },
    { path: "rain.opacity", min: 0, max: 3, step: 0.05 },
  ],
  Fog: [
    { path: "fog.opacity", min: 0, max: 0.6, step: 0.01 },
    { path: "fog.speed", min: -60, max: 60, step: 1 },
    { path: "fog.scale", min: 0.3, max: 3, step: 0.05 },
    { path: "lowFog.opacity", min: 0, max: 0.6, step: 0.01 },
  ],
  Light: [
    { path: "light.x", min: 0, max: 1, step: 0.005 },
    { path: "light.y", min: 0, max: 1, step: 0.005 },
    { path: "light.size", min: 4, max: 80, step: 1 },
    { path: "light.intensity", min: 0, max: 2, step: 0.05 },
    { path: "light.period", min: 1000, max: 15000, step: 100 },
    { path: "light.halo.opacity", min: 0, max: 1, step: 0.01 },
    { path: "light.reflection.opacity", min: 0, max: 0.6, step: 0.01 },
    { path: "light.reflection.wobble", min: 0, max: 1, step: 0.01 },
  ],
  Ripples: [
    { path: "ripples.density", min: 0, max: 2, step: 0.05 },
    { path: "ripples.size", min: 0.2, max: 4, step: 0.05 },
    { path: "ripples.speed", min: 0, max: 3, step: 0.05 },
  ],
  Scene: [
    { path: "fps", min: 5, max: 120, step: 1 },
    { path: "quality", min: 0, max: 4, step: 1 },
  ],
};

const COLORS = ["rain.color", "fog.color", "light.color", "light.halo.color"];

const stage = document.querySelector<HTMLDivElement>("#stage")!;
const panel = document.querySelector<HTMLFormElement>("#controls")!;
const code = document.querySelector<HTMLElement>("#code")!;
const renderer =
  new URLSearchParams(location.search).get("renderer") === "canvas2d" ? "canvas2d" : "auto";
const scene: Scene = createScene(stage, { ...greenLight(), renderer, avoid: ["#controls"] });
const changed = new Map<string, number | string>();

function read(path: string): unknown {
  const [head, ...rest] = path.split(".");
  if (!rest.length) return head === "quality" ? 0 : head === "fps" ? 30 : undefined;
  let value: unknown = scene.effect(head!)?.options;
  for (const key of rest) value = (value as Record<string, unknown>)?.[key];
  return value;
}

function patch(path: string, value: number | string): ScenePatch {
  const keys = path.split(".");
  let out: unknown = value;
  for (let i = keys.length - 1; i >= 0; i--) out = { [keys[i]!]: out };
  return out as ScenePatch;
}

function nest(): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  for (const [path, value] of changed) {
    const keys = path.split(".");
    let at = root;
    keys.slice(0, -1).forEach((k) => (at = (at[k] ??= {}) as Record<string, unknown>));
    at[keys.at(-1)!] = value;
  }
  return root;
}

function show(): void {
  const body = JSON.stringify(nest(), null, 2).replace(/"(\w+)":/g, "$1:");
  code.textContent = `import { createScene } from "pierlight";\nimport { greenLight } from "pierlight/presets";\n\ncreateScene("#sky", greenLight(${changed.size ? body : ""}));`;
}

function toHex(color: string): string {
  const m = /rgba?\(([^)]+)\)/.exec(color);
  if (!m) return color;
  return (
    "#" +
    m[1]!
      .split(/[\s,]+/)
      .slice(0, 3)
      .map((n) => Math.round(Number(n)).toString(16).padStart(2, "0"))
      .join("")
  );
}

void scene.ready.then(() => {
  for (const [group, controls] of Object.entries(GROUPS)) {
    const set = document.createElement("fieldset");
    set.innerHTML = `<legend>${group}</legend>`;
    for (const c of controls) {
      const label = document.createElement("label");
      const input = Object.assign(document.createElement("input"), {
        type: "range",
        min: String(c.min),
        max: String(c.max),
        step: String(c.step),
        value: String(read(c.path)),
      });
      const out = document.createElement("output");
      out.value = input.value;
      const [effect, ...rest] = c.path.split(".");
      const name =
        group === "Scene"
          ? c.path
          : effect === group.toLowerCase()
            ? rest.join(" ")
            : `${effect} ${rest.join(" ")}`;
      label.append(name, input, out);
      input.addEventListener("input", () => {
        const v = Number(input.value);
        out.value = input.value;
        scene.set(patch(c.path, v), { duration: 250 });
        changed.set(c.path, v);
        show();
      });
      set.append(label);
    }
    if (group !== "Scene") {
      for (const path of COLORS.filter((p) => p.startsWith(group.toLowerCase()))) {
        const label = document.createElement("label");
        const input = Object.assign(document.createElement("input"), {
          type: "color",
          value: toHex(String(read(path))),
        });
        label.append(path.split(".").slice(1).join(" "), input);
        input.addEventListener("input", () => {
          scene.set(patch(path, input.value), { duration: 400 });
          changed.set(path, input.value);
          show();
        });
        set.append(label);
      }
    }
    panel.append(set);
  }
  show();
});

document
  .querySelector("#copy")
  ?.addEventListener("click", () => void navigator.clipboard.writeText(code.textContent ?? ""));
