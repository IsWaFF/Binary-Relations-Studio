"use strict";

const $ = id => document.getElementById(id);
const alphabet = Array.from("ABCDEFGH");
const superscript = "⁰¹²³⁴⁵⁶⁷⁸";
const kinds = {
  transitive: { name: "Транзитивное", symbol: "R⁺" },
  reflexive: { name: "Рефлексивное", symbol: "R ∪ Δ" },
  symmetric: { name: "Симметричное", symbol: "R ∪ R⁻¹" },
};
const properties = {
  reflexive: ["Рефлексивность", "Δ ⊆ R", "Каждая пара (x, x) входит в R."],
  irreflexive: ["Антирефлексивность", "Δ ∩ R = ∅", "В R нет ни одной пары (x, x)."],
  symmetric: ["Симметричность", "R⁻¹ = R", "Для каждой пары (x, y) в R есть и (y, x)."],
  antisymmetric: ["Антисимметричность", "R ∩ R⁻¹ ⊆ Δ", "Если (x, y) и (y, x) входят в R, то x = y."],
  transitive: ["Транзитивность", "R² ⊆ R", "Если (x, y) и (y, z) входят в R, то (x, z) тоже входит в R."],
};

let labels = alphabet.slice(0, 4);
let matrix = Relations.preset(labels.length, "chain");
let kind = "transitive";
let steps;
const past = [];
const future = [];

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

const pair = (i, j) => `(${labels[i]}, ${labels[j]})`;
const set = items => items.length ? `{${items.join(", ")}}` : "∅";
const pairsText = values => set(Relations.pairs(values).map(([i, j]) => pair(i, j)));
const powerName = k => k === 1 ? "R" : "R" + superscript[k];

function pairCount(n) {
  if (n % 100 >= 11 && n % 100 <= 14) return n + " пар";
  const digit = n % 10;
  return n + (digit === 1 ? " пара" : digit >= 2 && digit <= 4 ? " пары" : " пар");
}

// Все изменения заменяют матрицу целиком, поэтому снимки не влияют друг на друга.
function change(next, names = labels) {
  if (names === labels && next.every((row, i) => row.every((x, j) => x === matrix[i][j]))) return;
  past.push({ matrix, labels });
  if (past.length > 100) past.shift();
  future.length = 0;
  matrix = next;
  labels = names;
  render();
}

function restore(from, to) {
  if (!from.length) return;
  to.push({ matrix, labels });
  ({ matrix, labels } = from.pop());
  render();
}

function edit(i, j, value) {
  const next = matrix.map(row => row.slice());
  next[i][j] = value;
  change(next);
}

function editKey(event, i, j) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "0" || event.key === "1") {
    edit(i, j, Number(event.key));
    return;
  }
  const offsets = { ArrowLeft: [0,-1], ArrowRight: [0,1], ArrowUp: [-1,0], ArrowDown: [1,0] };
  const offset = offsets[event.key];
  if (!offset) return;
  event.preventDefault();
  $(`cell-${i + offset[0]}-${j + offset[1]}`)?.focus();
}

// При переходе с клавиатуры не прячем ячейку под закреплённым заголовком строки.
for (const box of document.querySelectorAll(".matrix-scroll")) {
  box.addEventListener("focusin", ({ target }) => {
    if (!target.matches(".bit:focus-visible") || box.scrollWidth <= box.clientWidth) return;
    const header = target.closest("tr").querySelector("th").getBoundingClientRect();
    const cell = target.getBoundingClientRect();
    const right = box.getBoundingClientRect().right;
    const margin = 5; // Рамка фокуса и отступ.
    if (cell.left < header.right + margin) box.scrollLeft += cell.left - header.right - margin;
    else if (cell.right > right - margin) box.scrollLeft += cell.right - right + margin;
  });
}

function matrixTable(values, editable) {
  const table = element("table", undefined, "matrix");
  table.setAttribute("aria-label", editable ? "Исходная матрица" : kinds[kind].name + " замыкание");
  const header = table.createTHead().insertRow();
  header.append(element("td"));
  for (const label of labels) {
    const cell = element("th", label);
    cell.scope = "col";
    header.append(cell);
  }
  const body = table.createTBody();
  for (const [i, row] of values.entries()) {
    const line = body.insertRow();
    const rowLabel = element("th", labels[i]);
    rowLabel.scope = "row";
    line.append(rowLabel);
    for (const [j, value] of row.entries()) {
      const added = !editable && !matrix[i][j] && value;
      const bit = element(editable || added ? "button" : "span", value, "bit");
      bit.classList.toggle("one", Boolean(value));
      if (editable) {
        bit.id = `cell-${i}-${j}`;
        bit.setAttribute("aria-label", "Пара " + pair(i, j) + ", " + value);
        bit.setAttribute("aria-pressed", Boolean(value));
        bit.title = pair(i, j);
        bit.onclick = () => edit(i, j, 1 - value);
        bit.onkeydown = event => editKey(event, i, j);
      } else if (added) {
        bit.classList.add("added");
        bit.title = "Почему добавлена пара " + pair(i, j) + "?";
        bit.setAttribute("aria-label", "1. " + bit.title);
        bit.setAttribute("aria-haspopup", "dialog");
        bit.onclick = () => showProof(i, j);
      }
      line.insertCell().append(bit);
    }
  }
  return table;
}

function counterexample(key, [i, j, k]) {
  switch (key) {
    case "reflexive": return `Нет пары ${pair(i, i)}.`;
    case "irreflexive": return `Есть пара ${pair(i, i)}.`;
    case "symmetric": return `Есть ${pair(i, j)}, нет ${pair(j, i)}.`;
    case "antisymmetric": return `Есть ${pair(i, j)} и ${pair(j, i)}.`;
    case "transitive": return `Есть ${pair(i, j)} и ${pair(j, k)}, нет ${pair(i, k)}.`;
  }
}

function renderAnalysis() {
  const { violations, types, classes } = Relations.analyze(matrix);
  for (const [key, [title, formula, definition]] of Object.entries(properties)) {
    const violation = violations[key];
    let row = $(key);
    if (!row) {
      row = element("details");
      row.id = key;
      const summary = element("summary");
      summary.append(element("span", title), element("span"), element("small"));
      row.append(summary, element("p", definition), element("p", formula, "math"));
      $("properties").append(row);
    }
    const [, status, hint] = row.querySelector("summary").children;
    status.className = violation ? "fail" : "pass";
    status.textContent = violation ? "Нет" : "Да";
    row.lastElementChild.hidden = !violation;
    hint.textContent = violation ? counterexample(key, violation) : formula;
  }

  const matched = types.length ? types : ["Произвольное отношение"];
  $("types").replaceChildren(...matched.map(name => element("span", name)));
  $("classes-block").hidden = !classes.length;
  $("classes").textContent = set(classes.map(group => set(group.map(i => labels[i]))));
}

// Пара в замыкании обосновывается первым слагаемым, где она появилась.
function showProof(i, j) {
  const { power } = steps.find(step => step.added.some(([a, b]) => a === i && b === j));
  $("proof-title").textContent = "Откуда взялась пара " + pair(i, j) + "?";
  if (kind === "transitive") {
    const indices = Relations.factors(matrix, power, i, j);
    const factors = indices.slice(1).map((next, pos) => pair(indices[pos], next));
    $("proof-rule").textContent = `Впервые эта пара появляется в ${powerName(power)}. Второй элемент каждой исходной пары совпадает с первым элементом следующей.`;
    $("proof-detail").textContent = factors.join(" ∈ R, ") + " ∈ R  ⇒  " + pair(i, j) + " ∈ " + powerName(power);
  } else if (kind === "symmetric") {
    $("proof-rule").textContent = "В исходном отношении есть обратная пара. При объединении с обратным отношением добавляется недостающая пара.";
    $("proof-detail").textContent = pair(j, i) + " ∈ R  ⇒  " + pair(i, j) + " ∈ R⁻¹";
  } else {
    $("proof-rule").textContent = "Для рефлексивности каждый элемент должен состоять в отношении с самим собой.";
    $("proof-detail").textContent = labels[i] + " ∈ X  ⇒  " + pair(i, i) + " ∈ Δ";
  }
  $("proof").showModal();
}

function renderSteps() {
  const transitive = kind === "transitive";
  $("steps-title").textContent = transitive ? "По степеням" : "Построение замыкания";
  $("formula").textContent = transitive
    ? "R⁺ = R" + steps.map(step => " ∪ " + powerName(step.power)).join("")
    : kinds[kind].symbol;
  const rows = steps.map(({ power, term, added }) => {
    const name = transitive ? powerName(power) : kind === "reflexive" ? "Δ" : "R⁻¹";
    const line = element("div", undefined, "term");
    const expression = transitive ? name + " = " + powerName(power - 1) + " ∘ R" : name;
    line.append(element("span", expression, "math"));
    const additions = element("div", undefined, "pairs");
    additions.textContent = added.length ? "+" + pairCount(added.length) : "Новых пар нет";
    for (const [i, j] of added) {
      const button = element("button", pair(i, j));
      button.setAttribute("aria-haspopup", "dialog");
      button.title = "Объяснить добавление " + pair(i, j);
      button.onclick = () => showProof(i, j);
      additions.append(button);
    }
    const full = element("details");
    full.append(element("summary", "Все пары " + name), element("p", name + " = " + pairsText(term), "math"));
    line.append(additions, full);
    return line;
  });
  $("steps").replaceChildren(...rows);
}

function renderClosure() {
  steps = Relations.closureSteps(matrix, kind);
  const added = steps.reduce((sum, step) => sum + step.added.length, 0);
  $("result").replaceChildren(matrixTable(steps.at(-1).matrix, false));
  $("result-title").textContent = kinds[kind].symbol;
  $("added-count").textContent = added ? "+" + pairCount(added) : "Без изменений";
  $("apply").disabled = !added;
  $("closure-status").textContent = added
    ? "Нажмите на 1 со знаком «+» для разбора."
    : "Свойство уже выполняется.";
  document.querySelectorAll("[data-kind]").forEach(button => {
    button.setAttribute("aria-pressed", button.dataset.kind === kind);
  });
  $("mobile-kind").value = kind;
  renderSteps();
}

function render() {
  const focus = document.activeElement.id;
  const scroll = $("source").scrollLeft;
  $("size").value = labels.length;
  $("set").textContent = "X = " + set(labels);
  $("rename").setAttribute("aria-label", "Изменить обозначения. " + $("set").textContent);
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
  $("clear").disabled = !matrix.some(row => row.includes(1));
  $("pair-count").textContent = pairCount(Relations.pairs(matrix).length);
  $("relation").textContent = "R = " + pairsText(matrix);
  document.querySelector(".comparison").dataset.size = labels.length;
  $("source").replaceChildren(matrixTable(matrix, true));
  $("source").scrollLeft = scroll;
  $(focus)?.focus({ preventScroll: true });
  renderAnalysis();
  renderClosure();
}

$("size").onchange = () => {
  const size = Number($("size").value);
  const names = [...new Set([...labels, ...alphabet])].slice(0, size);
  const resized = Relations.preset(size, "empty").map((row, i) =>
    row.map((_, j) => matrix[i]?.[j] ?? 0)
  );
  change(resized, names);
};
$("load").onclick = () => change(Relations.preset(labels.length, $("example").value));
$("clear").onclick = () => change(Relations.preset(labels.length, "empty"));
$("apply").onclick = () => change(steps.at(-1).matrix);
$("mobile-kind").onchange = () => {
  kind = $("mobile-kind").value;
  renderClosure();
};
$("undo").onclick = () => restore(past, future);
$("redo").onclick = () => restore(future, past);
document.querySelectorAll("[data-kind]").forEach(button => {
  button.onclick = () => {
    kind = button.dataset.kind;
    renderClosure();
  };
});

function clearLabelError() {
  $("label-error").hidden = true;
  $("labels").removeAttribute("aria-invalid");
}

$("rename").onclick = () => {
  $("labels").value = labels.join(", ");
  $("label-hint").textContent = `Введите обозначения через запятую. Нужно ровно ${labels.length}, каждое длиной от 1 до 8 символов.`;
  clearLabelError();
  $("names").showModal();
  $("labels").select();
};
$("labels").oninput = clearLabelError;
$("labels-form").onsubmit = event => {
  event.preventDefault();
  const names = $("labels").value.split(",").map(label => label.trim().normalize());
  let error;
  if (names.length !== labels.length || names.includes("")) error = "Укажите все элементы множества.";
  else if (new Set(names).size !== names.length) error = "Обозначения должны быть разными.";
  else if (names.some(name => Array.from(name).length > 8)) error = "Сократите обозначения до 8 символов.";
  if (error) {
    $("label-error").textContent = error;
    $("label-error").hidden = false;
    $("labels").setAttribute("aria-invalid", "true");
    $("labels").focus();
    return;
  }
  $("names").close();
  if (names.some((name, i) => name !== labels[i])) change(matrix, names);
};

$("help").onclick = () => $("manual").showModal();
$("print").onclick = () => window.print();
document.querySelectorAll("[data-close]").forEach(button => {
  button.onclick = () => button.closest("dialog").close();
});
document.addEventListener("keydown", event => {
  if (document.querySelector("dialog[open]") || !(event.ctrlKey || event.metaKey)) return;
  if (event.code === "KeyZ" || event.code === "KeyY") {
    event.preventDefault();
    $(event.shiftKey || event.code === "KeyY" ? "redo" : "undo").click();
  }
});

render();
