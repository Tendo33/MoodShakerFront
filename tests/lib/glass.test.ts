import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { glassLayers, glassShape, pouredMl, shortName } from "@/lib/glass";

const item = (name: string, amount: string, unit: string | null = null) => ({ name, amount, unit });

describe("glassShape", () => {
  it("draws every glass the bartender may name, in both languages", () => {
    const pairs = [
      ["高球杯", "Highball glass", "highball"], ["古典杯", "Rocks glass", "rocks"], ["碟形杯", "Coupe", "coupe"],
      ["笛形杯", "Flute", "flute"], ["马天尼杯", "Martini glass", "martini"], ["葡萄酒杯", "Wine glass", "wine"],
      ["马克杯", "Mug", "mug"], ["爱尔兰咖啡杯", "Irish coffee glass", "irish"], ["铜杯", "Copper mug", "mug"],
    ];
    for (const [cn, en, kind] of pairs) assert.deepEqual([glassShape(cn).kind, glassShape(en).kind], [kind, kind], en);
  });
});

describe("glassLayers", () => {
  const highball = glassShape("高球杯");

  it("draws measured pours in proportion to each other, whenever they arrive", () => {
    const first = glassLayers(highball, [item("金酒", "30", "ml")]);
    const later = glassLayers(highball, [item("金酒", "30", "ml"), item("柠檬汁", "15", "ml"), item("柠檬片", "1", "片")]);
    assert.equal(later.length, 2, "a garnish is not a layer");
    assert.equal(later[0].height, first[0].height, "a layer does not shrink when the next one is poured");
    assert.ok(Math.abs(later[0].height / later[1].height - 2) < 1e-9);
  });

  it("gives a top-up no amount: only the space that is left", () => {
    const layers = glassLayers(highball, [item("Gin", "30", "ml"), item("Tonic water", "to top")]);
    const top = layers[1];
    assert.equal(top.ml, null);
    assert.ok(Math.abs(top.y - highball.top) < 1e-9);
    assert.ok(Math.abs(top.y + top.height - layers[0].y) < 1e-9);
  });

  it("never pours past the brim", () => {
    const layers = glassLayers(glassShape("Rocks glass"), [item("A", "200", "ml"), item("B", "200", "ml"), item("C", "to top")]);
    assert.ok(layers.every((layer) => layer.y >= glassShape("Rocks glass").top - 1e-9 && layer.height > 0));
  });

  it("keeps names apart when the layers are thin", () => {
    const layers = glassLayers(highball, ["a", "b", "c", "d"].map((name) => item(name, "5", "ml")));
    for (let i = 1; i < layers.length; i += 1) assert.ok(layers[i - 1].labelY - layers[i].labelY >= 24 - 1e-9);
  });
});

it("reads spoons as millilitres and leaves counted things alone", () => {
  assert.equal(pouredMl(item("糖浆", "2", "茶匙")), 10);
  assert.equal(pouredMl(item("Bitters", "2", "dash")), null);
  assert.equal(shortName("鲜榨柠檬汁（过滤）"), "柠檬汁");
  assert.equal(shortName("Fresh lime juice"), "Lime juice");
});
