import { describe, expect, it } from "vitest";
import {
  ID_PHOTO_BACKGROUNDS,
  ID_PHOTO_SIZES,
  computeIdPhotoCropRect,
  dataUrlToPdfImageBuffer,
  estimateBorderBackgroundColor,
  recolorPhotoBackgroundRgba,
} from "./photo";

function makeSyntheticPortrait(
  width: number,
  height: number,
  bg: [number, number, number],
  fg: [number, number, number]
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const inHead =
        x >= Math.floor(width * 0.3) &&
        x <= Math.floor(width * 0.7) &&
        y >= Math.floor(height * 0.25) &&
        y <= Math.floor(height * 0.85);
      const color = inHead ? fg : bg;
      data[idx] = color[0];
      data[idx + 1] = color[1];
      data[idx + 2] = color[2];
      data[idx + 3] = 255;
    }
  }
  return data;
}

describe("ID photo presets and pure crop/recolor algorithms", () => {
  it("exposes standard 1-inch, 2-inch, 1:1 sizes and 5 background colors", () => {
    expect(ID_PHOTO_SIZES["one-inch"]).toMatchObject({ width: 295, height: 413 });
    expect(ID_PHOTO_SIZES["two-inch"]).toMatchObject({ width: 413, height: 579 });
    expect(ID_PHOTO_SIZES.square.width).toBe(ID_PHOTO_SIZES.square.height);

    expect(ID_PHOTO_BACKGROUNDS.original.hex).toBeNull();
    expect(ID_PHOTO_BACKGROUNDS.white.hex).toBe("#FFFFFF");
    expect(ID_PHOTO_BACKGROUNDS.blue.hex).toBe("#438EDB");
    expect(ID_PHOTO_BACKGROUNDS.red.hex).toBe("#D93025");
    expect(ID_PHOTO_BACKGROUNDS["light-gray"].hex).toBe("#F1F5F9");
  });

  it("computes bounded cover crop rectangles with zoom and pan", () => {
    const rect = computeIdPhotoCropRect(1000, 1000, 295, 413);
    expect(rect.sh).toBe(1000);
    expect(Math.abs(rect.sw / rect.sh - 295 / 413)).toBeLessThan(0.01);
    expect(rect.sx).toBeGreaterThan(0);

    const zoomed = computeIdPhotoCropRect(1000, 1000, 400, 400, {
      zoom: 2,
      offsetX: 1,
      offsetY: -1,
    });
    expect(zoomed).toEqual({ sx: 500, sy: 0, sw: 500, sh: 500 });
  });

  it("replaces edge-connected background while preserving interior subject pixels and feathering edges", () => {
    const w = 24;
    const h = 32;
    const rgba = makeSyntheticPortrait(w, h, [245, 245, 245], [40, 35, 30]);
    // 人物内部加一块浅色亮点（模拟白衬衫领口/反光），验证边缘泛洪不会误抠内部
    const innerPos = (16 * w + 12) * 4;
    rgba[innerPos] = 245;
    rgba[innerPos + 1] = 245;
    rgba[innerPos + 2] = 245;

    const estimated = estimateBorderBackgroundColor(rgba, w, h);
    expect(estimated).toEqual([245, 245, 245]);

    const blue = recolorPhotoBackgroundRgba(rgba, w, h, ID_PHOTO_BACKGROUNDS.blue.hex, {
      tolerance: 40,
      featherRadius: 1,
    });

    // 左上角背景应变为 #438EDB (67, 142, 219)
    expect([blue[0], blue[1], blue[2], blue[3]]).toEqual([67, 142, 219, 255]);
    // 人物主体深色区域保持不变
    const fgIdx = (14 * w + 11) * 4;
    expect([blue[fgIdx], blue[fgIdx + 1], blue[fgIdx + 2]]).toEqual([40, 35, 30]);
    // 人物内部未与边缘连通的浅色亮点保持原样（不被泛洪抠穿）
    expect([blue[innerPos], blue[innerPos + 1], blue[innerPos + 2]]).toEqual([245, 245, 245]);
  });

  it("returns original pixels unchanged when targetHex is null", () => {
    const rgba = makeSyntheticPortrait(8, 8, [200, 210, 220], [50, 60, 70]);
    const same = recolorPhotoBackgroundRgba(rgba, 8, 8, null);
    expect(Array.from(same)).toEqual(Array.from(rgba));
  });

  it("decodes PNG/JPEG dataURLs directly into binary Uint8Array without network fetch", () => {
    const pngDataUrl = "data:image/png;base64,iVBORw0KGgo=";
    const decoded = dataUrlToPdfImageBuffer(pngDataUrl);
    expect(decoded).not.toBeNull();
    expect(decoded!.format).toBe("png");
    expect(decoded!.data.slice(0, 4)).toEqual(new Uint8Array([0x89, 0x50, 0x4e, 0x47]));

    expect(dataUrlToPdfImageBuffer("https://example.com/a.png")).toBeNull();
    expect(dataUrlToPdfImageBuffer("data:image/webp;base64,AAAA")).toBeNull();
  });
});
