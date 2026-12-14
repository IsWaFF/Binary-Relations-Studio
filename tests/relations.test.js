"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { analyze, closure, preset } = require("../relations.js");

function reachable(matrix, start) {
  const seen = new Set();
  const queue = matrix[start].flatMap((value, j) => value ? [j] : []);
  for (const vertex of queue) {
    if (seen.has(vertex)) continue;
    seen.add(vertex);
    matrix[vertex].forEach((value, j) => {
      if (value && !seen.has(j)) queue.push(j);
    });
  }
  return matrix.map((_, j) => Number(seen.has(j)));
}

test("all 512 three-element relations: properties and minimal closures", () => {
  for (let mask = 0; mask < 512; mask++) {
    const matrix = Array.from({ length: 3 }, (_, i) =>
      Array.from({ length: 3 }, (_, j) => (mask >> (3 * i + j)) & 1)
    );
    const copy = matrix.map(row => row.slice());
    const reachability = matrix.map((_, i) => reachable(matrix, i));
    const { violations } = analyze(matrix);
    assert.equal(!violations.reflexive, matrix.every((row, i) => row[i] === 1));
    assert.equal(!violations.irreflexive, matrix.every((row, i) => row[i] === 0));
    assert.equal(!violations.symmetric, matrix.every((row, i) =>
      row.every((value, j) => value === matrix[j][i])
    ));
    assert.equal(!violations.antisymmetric, matrix.every((row, i) =>
      row.every((value, j) => i === j || value + matrix[j][i] <= 1)
    ));
    assert.equal(!violations.transitive, reachability.every((row, i) =>
      row.every((value, j) => value === matrix[i][j])
    ));
    assert.deepEqual(closure(matrix, "transitive"), reachability);
    assert.deepEqual(closure(matrix, "reflexive"),
      matrix.map((row, i) => row.map((value, j) => i === j ? 1 : value)));
    assert.deepEqual(closure(matrix, "symmetric"),
      matrix.map((row, i) => row.map((value, j) => Math.max(value, matrix[j][i]))));
    assert.deepEqual(matrix, copy);
  }
});

test("types can overlap and the equivalence classes cover the whole set", () => {
  for (let size = 3; size <= 8; size++) {
    const eq = analyze(preset(size, "equivalence"));
    assert.deepEqual(eq.types, ["Эквивалентность", "Толерантность"]);
    assert.deepEqual(eq.classes.flat(), Array.from({ length: size }, (_, i) => i));
    assert.deepEqual(analyze(preset(size, "order")).types, ["Частичный порядок"]);
    assert.deepEqual(analyze(preset(size, "tolerance")).types, ["Толерантность"]);

    const equality = closure(preset(size, "empty"), "reflexive");
    assert.deepEqual(analyze(equality).types, ["Эквивалентность", "Частичный порядок", "Толерантность"]);
  }
});

test("a cycle adds loops only at reachable vertices", () => {
  const matrix = [[0, 1, 0], [1, 0, 0], [0, 0, 0]];
  assert.deepEqual(closure(matrix, "transitive"), [[1, 1, 0], [1, 1, 0], [0, 0, 0]]);
});
