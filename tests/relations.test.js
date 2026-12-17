"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { analyze, closure, closureSteps, compose, factors, pairs, preset } = require("../relations.js");

// Каждая из девяти позиций 3 × 3 соответствует одному биту числа 0…511.
const matrices = Array.from({ length: 512 }, (_, mask) =>
  Array.from({ length: 3 }, (_, i) =>
    Array.from({ length: 3 }, (_, j) => (mask >> (3 * i + j)) & 1)
  )
);

// Независимая проверка по определениям, без вызова функций приложения.
function properties(m) {
  const all = [0, 1, 2];
  return {
    reflexive: all.every(i => m[i][i] === 1),
    irreflexive: all.every(i => m[i][i] === 0),
    symmetric: all.every(i => all.every(j => m[i][j] === m[j][i])),
    antisymmetric: all.every(i => all.every(j => i === j || !m[i][j] || !m[j][i])),
    transitive: all.every(i => all.every(j => all.every(k =>
      !m[i][j] || !m[j][k] || m[i][k] === 1
    ))),
  };
}

const expected = matrices.map(properties);

test("все 512 отношений на трёх элементах — свойства, контрпримеры и типы", () => {
  for (const [mask, m] of matrices.entries()) {
    const { violations, types, classes } = analyze(m);
    const validExample = {
      reflexive: i => m[i][i] === 0,
      irreflexive: i => m[i][i] === 1,
      symmetric: (i, j) => m[i][j] === 1 && m[j][i] === 0,
      antisymmetric: (i, j) => i !== j && m[i][j] === 1 && m[j][i] === 1,
      transitive: (i, j, k) => m[i][j] === 1 && m[j][k] === 1 && m[i][k] === 0,
    };
    for (const [name, holds] of Object.entries(expected[mask])) {
      if (holds) assert.equal(violations[name], null, name);
      else assert.ok(validExample[name](...violations[name]), name);
    }
    const p = expected[mask];
    const equivalence = p.reflexive && p.symmetric && p.transitive;
    assert.equal(types.includes("Эквивалентность"), equivalence);
    assert.equal(types.includes("Частичный порядок"), p.reflexive && p.antisymmetric && p.transitive);
    assert.equal(types.includes("Толерантность"), p.reflexive && p.symmetric);
    if (equivalence) {
      assert.deepEqual(classes.flat().sort(), [0, 1, 2]);
      for (const group of classes) {
        for (const i of group) assert.deepEqual(group, [0, 1, 2].filter(j => m[i][j]));
      }
    } else assert.deepEqual(classes, []);
  }
});

test("каждое из 1536 замыканий равно пересечению всех подходящих надотношений", () => {
  for (const [mask, m] of matrices.entries()) {
    const original = m.map(row => row.slice());
    for (const kind of ["reflexive", "symmetric", "transitive"]) {
      // Сначала берём все пары. Битовое И вычисляет пересечение множеств пар.
      let intersection = 511;
      for (let other = 0; other < matrices.length; other++) {
        if ((other & mask) === mask && expected[other][kind]) intersection &= other;
      }
      assert.deepEqual(closure(m, kind), matrices[intersection], kind);
      assert.deepEqual(m, original);
    }
  }
});

test("булева композиция учитывает порядок и даёт 1 даже при двух совпадениях", () => {
  const a = [[0, 1, 1], [0, 0, 0], [0, 0, 0]];
  const b = [[0, 0, 0], [0, 0, 1], [0, 0, 1]];
  assert.deepEqual(pairs(compose(a, b)), [[0, 2]]);
  assert.deepEqual(pairs(compose(b, a)), []);
});

test("шаги отделяют степень от накопленного объединения и новых пар", () => {
  const m = preset(4, "chain");
  const steps = closureSteps(m, "transitive");
  assert.deepEqual(steps.map(step => step.power), [2, 3, 4]);
  assert.deepEqual(steps.map(step => step.added), [[[0, 2], [1, 3]], [[0, 3]], []]);
  assert.deepEqual(steps.map(step => pairs(step.matrix).length), [5, 6, 6]);
  assert.deepEqual(pairs(steps[2].term), []);
  assert.deepEqual(factors(m, 3, 0, 3), [0, 1, 2, 3]);

  const [reflexive] = closureSteps(m, "reflexive");
  const [symmetric] = closureSteps(m, "symmetric");
  assert.equal(reflexive.power, null);
  assert.equal(symmetric.power, null);
  assert.deepEqual(reflexive.term, preset(4, "identity"));
  assert.deepEqual(pairs(symmetric.term), [[1, 0], [2, 1], [3, 2]]);
});

test("для каждой пары в степени есть разложение на нужное число исходных пар", () => {
  for (const m of matrices) {
    const terms = [m, ...closureSteps(m, "transitive").map(step => step.term)];
    for (const [index, term] of terms.entries()) {
      const power = index + 1;
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          const elements = factors(m, power, i, j);
          if (!term[i][j]) {
            assert.equal(elements, null);
            continue;
          }
          assert.equal(elements.length, power + 1);
          assert.equal(elements[0], i);
          assert.equal(elements[power], j);
          for (let t = 0; t < power; t++) {
            assert.equal(m[elements[t]][elements[t + 1]], 1);
          }
        }
      }
    }
  }
});

test("все размеры от 3 до 8 — примеры и случай, где необходима степень n", () => {
  for (let n = 3; n <= 8; n++) {
    const eq = analyze(preset(n, "equivalence"));
    assert.deepEqual(eq.types, ["Эквивалентность", "Толерантность"]);
    assert.deepEqual(eq.classes.flat(), Array.from({ length: n }, (_, i) => i));
    assert.deepEqual(analyze(preset(n, "order")).types, ["Частичный порядок"]);
    assert.deepEqual(analyze(preset(n, "tolerance")).types, ["Толерантность"]);
    assert.deepEqual(analyze(preset(n, "chain")).types, []);
    const identity = preset(n, "identity");
    assert.deepEqual(analyze(identity).types, ["Эквивалентность", "Частичный порядок", "Толерантность"]);

    // i R j означает j = (i + 1) mod n. Ровно в Rⁿ впервые появляются (i, i).
    const successor = preset(n, "chain");
    successor[n - 1][0] = 1;
    const steps = closureSteps(successor, "transitive");
    assert.equal(steps.length, n - 1);
    const last = steps.at(-1);
    assert.deepEqual(last.term, identity);
    assert.deepEqual(last.added, pairs(identity));
    assert.equal(pairs(last.matrix).length, n * n);
    assert.deepEqual(factors(successor, n, 0, 0), Array.from({ length: n + 1 }, (_, i) => i % n));
  }
});
