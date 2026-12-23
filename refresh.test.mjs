import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { manifest, toMetas, writeSite } from "./refresh.mjs";

const edge = (rank, imdbId, title = `Show ${rank}`) => ({
  streamingChartInfo: { rank },
  node: { content: { title, originalReleaseYear: 2020, posterUrl: `/poster/${rank}/s332/x.jpg`, externalIds: { imdbId } } },
});

test("keeps chart order, drops duplicates and titles without an IMDb id", () => {
  const { metas, skipped } = toMetas([edge(3, "tt3"), edge(1, "tt1"), edge(2, null), edge(4, "tt1")]);
  assert.deepEqual(metas.map((m) => m.id), ["tt1", "tt3"]);
  assert.deepEqual(skipped, ["#2 Show 2"]);
  assert.equal(metas[0].poster, "https://images.justwatch.com/poster/1/s332/x.jpg");
});

test("writes the catalogue at the path the manifest promises", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "addon-"));
  const { metas } = toMetas(Array.from({ length: 25 }, (_, i) => edge(i + 1, `tt${i + 1}`)));
  writeSite(dir, metas);
  const { type, id } = manifest.catalogs[0];
  const saved = JSON.parse(fs.readFileSync(path.join(dir, "catalog", type, `${id}.json`)));
  assert.equal(saved.metas.length, 25);
  assert.throws(() => writeSite(dir, []), /existing chart was kept/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "catalog", type, `${id}.json`))).metas.length, 25);
});
