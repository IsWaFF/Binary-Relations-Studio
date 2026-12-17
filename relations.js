"use strict";

const Relations = (() => {
  // Упорядоченные пары (i, j), для которых M[i][j] = 1.
  function pairs(matrix) {
    const result = [];
    matrix.forEach((row, i) => {
      row.forEach((value, j) => {
        if (value) result.push([i, j]);
      });
    });
    return result;
  }

  // Сначала берём пару (i, j) из left, затем (j, k) из right.
  // В булевом произведении вместо суммы стоит ИЛИ, вместо умножения — И.
  function compose(left, right) {
    return left.map(row => row.map((_, k) =>
      Number(row.some((value, j) => value && right[j][k]))
    ));
  }

  // Индекс совпадает со степенью. Нулевая степень в R⁺ не входит.
  function powers(matrix, n) {
    const terms = [null, matrix];
    for (let k = 2; k <= n; k++) {
      terms[k] = compose(terms[k - 1], matrix);
    }
    return terms;
  }

  // Разложение (i, j) ∈ Rᵖ на p пар исходного отношения.
  function factors(matrix, power, i, j) {
    if (!Number.isInteger(power) || power < 1) return null;
    const terms = powers(matrix, power);
    if (!terms[power][i][j]) return null;
    const elements = [i];
    for (let p = power; p > 1; p--) {
      // Rᵖ = R ∘ Rᵖ⁻¹. Выбираем первую подходящую пару.
      i = matrix[i].findIndex((value, k) => value && terms[p - 1][k][j]);
      elements.push(i);
    }
    elements.push(j);
    return elements;
  }

  function transitivityViolation(matrix) {
    // R транзитивно тогда и только тогда, когда R² ⊆ R.
    const square = compose(matrix, matrix);
    for (const [i, k] of pairs(square)) {
      if (!matrix[i][k]) {
        const j = matrix[i].findIndex((value, t) => value && matrix[t][k]);
        return [i, j, k];
      }
    }
    return null;
  }

  function analyze(matrix) {
    const indices = matrix.map((_, i) => i);
    const missingDiagonal = indices.find(i => !matrix[i][i]);
    const presentDiagonal = indices.find(i => matrix[i][i]);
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
      reflexive: missingDiagonal === undefined ? null : [missingDiagonal],
      irreflexive: presentDiagonal === undefined ? null : [presentDiagonal],
      symmetric: symmetry,
      antisymmetric: antisymmetry,
      transitive: transitivityViolation(matrix),
    };
    const types = [];
    const classes = [];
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

  // Объединение с очередным слагаемым, не меняющее предыдущий шаг.
  function includeTerm(current, term, power = null) {
    const added = pairs(term).filter(([i, j]) => !current[i][j]);
    const matrix = current.map(row => row.slice());
    for (const [i, j] of added) matrix[i][j] = 1;
    return { power, term, added, matrix };
  }

  function closureSteps(matrix, kind) {
    switch (kind) {
      case "reflexive":
        return [includeTerm(matrix, preset(matrix.length, "identity"))];
      case "symmetric": {
        const inverse = matrix.map((row, i) => row.map((_, j) => matrix[j][i]));
        return [includeTerm(matrix, inverse)];
      }
      case "transitive": {
        const n = matrix.length;
        const terms = powers(matrix, n);
        const steps = [];
        let union = matrix;
        for (let k = 2; k <= n; k++) {
          const step = includeTerm(union, terms[k], k);
          steps.push(step);
          union = step.matrix;
        }
        return steps;
      }
      default:
        throw new RangeError("Неизвестный вид замыкания");
    }
  }

  function closure(matrix, kind) {
    const steps = closureSteps(matrix, kind);
    return steps.length ? steps[steps.length - 1].matrix : matrix.map(row => row.slice());
  }

  function preset(size, kind) {
    const pair = {
      empty: () => false,
      identity: (i, j) => i === j,
      chain: (i, j) => j === i + 1,
      equivalence: (i, j) => Math.floor(i / 2) === Math.floor(j / 2),
      order: (i, j) => i === j || i === 0,
      tolerance: (i, j) => Math.abs(i - j) <= 1,
      random: () => Math.random() < 0.4,
    }[kind];
    return Array.from({ length: size }, (_, i) =>
      Array.from({ length: size }, (_, j) => Number(pair(i, j)))
    );
  }

  return { analyze, closure, closureSteps, compose, factors, pairs, preset };
})();

if (typeof module !== "undefined") module.exports = Relations;
