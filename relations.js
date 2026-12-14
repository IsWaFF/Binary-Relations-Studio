"use strict";

const Relations = (() => {
  function transitivityViolation(matrix) {
    for (let i = 0; i < matrix.length; i++) {
      for (let j = 0; j < matrix.length; j++) {
        if (!matrix[i][j]) continue;
        for (let k = 0; k < matrix.length; k++) {
          if (matrix[j][k] && !matrix[i][k]) return [i, j, k];
        }
      }
    }
    return null;
  }

  function analyze(matrix) {
    const indices = matrix.map((_, i) => i);
    const missingLoop = indices.find(i => !matrix[i][i]);
    const presentLoop = indices.find(i => matrix[i][i]);
    let symmetry = null;
    let antisymmetry = null;
    for (const i of indices) {
      for (let j = i + 1; j < matrix.length; j++) {
        const forward = matrix[i][j];
        const reverse = matrix[j][i];
        if (!symmetry && forward !== reverse) symmetry = forward ? [i, j] : [j, i];
        if (!antisymmetry && forward && reverse) antisymmetry = [i, j];
      }
    }

    const violations = {
      reflexive: missingLoop === undefined ? null : [missingLoop],
      irreflexive: presentLoop === undefined ? null : [presentLoop],
      symmetric: symmetry,
      antisymmetric: antisymmetry,
      transitive: transitivityViolation(matrix),
    };
    const types = [];
    let classes = [];
    if (!violations.reflexive) {
      if (!violations.symmetric && !violations.transitive) {
        types.push("Эквивалентность");
        const seen = new Set();
        for (const i of indices) {
          if (seen.has(i)) continue;
          const members = indices.filter(j => matrix[i][j]);
          members.forEach(j => seen.add(j));
          classes.push(members);
        }
      }
      if (!violations.antisymmetric && !violations.transitive) {
        types.push("Частичный порядок");
      }
      if (!violations.symmetric) types.push("Толерантность");
    }
    return { violations, types, classes };
  }

  function closure(matrix, kind) {
    const result = matrix.map(row => row.slice());
    const n = result.length;
    switch (kind) {
      case "reflexive":
        for (let i = 0; i < n; i++) result[i][i] = 1;
        break;
      case "symmetric":
        for (let i = 0; i < n; i++) {
          for (let j = i + 1; j < n; j++) {
            result[i][j] = result[j][i] = result[i][j] | result[j][i];
          }
        }
        break;
      case "transitive":
        for (let k = 0; k < n; k++) {
          for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
              if (result[i][k] && result[k][j]) result[i][j] = 1;
            }
          }
        }
        break;
      default:
        throw new RangeError("Неизвестный вид замыкания");
    }
    return result;
  }

  function preset(size, kind) {
    const pair = {
      empty: () => false,
      chain: (i, j) => j === i + 1,
      equivalence: (i, j) => Math.floor(i / 2) === Math.floor(j / 2),
      order: (i, j) => i === j || (i === 0 && j > 0),
      tolerance: (i, j) => Math.abs(i - j) <= 1,
      random: () => Math.random() < 0.4,
    }[kind];
    return Array.from({ length: size }, (_, i) =>
      Array.from({ length: size }, (_, j) => Number(pair(i, j)))
    );
  }

  return { analyze, closure, preset };
})();

if (typeof module !== "undefined") module.exports = Relations;
