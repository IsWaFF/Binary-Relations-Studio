"use strict";

const $ = id => document.getElementById(id);
const alphabet = ["A", "B", "C", "D", "E", "F", "G", "H"];
const names = {
  reflexive: "Рефлексивность",
  irreflexive: "Антирефлексивность",
  symmetric: "Симметричность",
  antisymmetric: "Антисимметричность",
  transitive: "Транзитивность",
};
const closureNames = {
  reflexive: "Рефлексивное замыкание",
  symmetric: "Симметричное замыкание",
  transitive: "Транзитивное замыкание",
};

let labels = alphabet.slice(0, 4);
let matrix = Relations.preset(labels.length, "chain");
let selectedClosure = null;
const closureButtons = document.querySelectorAll("[data-kind]");

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function matrixTable(values, editable) {
  const table = element("table", undefined, "matrix");
  table.setAttribute("aria-label", editable ? "Исходная матрица" : closureNames[selectedClosure]);
  const header = table.createTHead().insertRow();
  header.append(element("td", "→", "corner"));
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
      const cell = line.insertCell();
      const added = !editable && value !== matrix[i][j];
      const className = "bit" + (value ? " one" : "") + (added ? " added" : "");
      if (!editable) {
        cell.append(element("span", value, className));
        continue;
      }
      const button = element("button", value, className);
      button.type = "button";
      button.setAttribute("aria-label", `Пара (${labels[i]}, ${labels[j]})`);
      button.setAttribute("aria-pressed", Boolean(value));
      button.addEventListener("click", () => {
        matrix[i][j] = 1 - matrix[i][j];
        button.textContent = matrix[i][j];
        button.classList.toggle("one", Boolean(matrix[i][j]));
        button.setAttribute("aria-pressed", Boolean(matrix[i][j]));
        renderAnalysis();
        renderClosure();
      });
      cell.append(button);
    }
  }
  return table;
}

function explanation(key, [i, j, k]) {
  const pair = (first, second) => `(${labels[first]}, ${labels[second]})`;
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
  const count = matrix.flat().filter(Boolean).length;
  $("pair-count").textContent = `${labels.length} × ${labels.length} · Пар в R: ${count}`;
  const properties = Object.entries(names).map(([key, name]) => {
    const violation = violations[key];
    const row = element("div", undefined, "property");
    const detail = element("div");
    detail.append(element("strong", name));
    if (violation) detail.append(element("p", explanation(key, violation)));
    row.append(detail, element("span", violation ? "× Нет" : "✓ Да", violation ? "status fail" : "status pass"));
    return row;
  });
  $("properties").replaceChildren(...properties);

  const typeNames = types.length ? types : ["Произвольное отношение"];
  $("types").replaceChildren(...typeNames.map(type => element("span", type, "type")));
  $("classes-block").hidden = !classes.length;
  $("classes").textContent = classes.length
    ? `{${classes.map(group => `{${group.map(i => labels[i]).join(", ")}}`).join(", ")}}`
    : "";
}

function renderClosure() {
  if (!selectedClosure) return;
  const result = Relations.closure(matrix, selectedClosure);
  let additions = 0;
  result.forEach((row, i) => row.forEach((value, j) => {
    additions += value - matrix[i][j];
  }));
  $("result").replaceChildren(matrixTable(result, false));
  const summary = additions
    ? `Новых пар: ${additions}. Они выделены цветом.`
    : "Новых пар нет. Свойство уже выполняется.";
  $("closure-status").textContent = `${closureNames[selectedClosure]}. ${summary}`;
}

function render() {
  $("source").replaceChildren(matrixTable(matrix, true));
  renderAnalysis();
  renderClosure();
}

function clearLabelError() {
  $("label-error").hidden = true;
  $("labels").removeAttribute("aria-invalid");
}

$("size").addEventListener("change", () => {
  const size = Number($("size").value);
  const used = new Set(labels.slice(0, size));
  labels = [...used, ...alphabet.filter(label => !used.has(label))].slice(0, size);
  $("labels").value = labels.join(", ");
  clearLabelError();
  matrix = Relations.preset(size, "empty");
  render();
});

$("labels").addEventListener("input", clearLabelError);
$("labels-form").addEventListener("submit", event => {
  event.preventDefault();
  const next = $("labels").value.split(",").map(label => label.trim());
  if (next.length !== labels.length || next.some(label => !label || Array.from(label).length > 8)
      || new Set(next).size !== next.length) {
    $("labels").setAttribute("aria-invalid", "true");
    $("label-error").textContent = `Введите ${labels.length} разных обозначений длиной от 1 до 8 символов.`;
    $("label-error").hidden = false;
    return;
  }
  clearLabelError();
  labels = next;
  render();
});

$("load").addEventListener("click", () => {
  matrix = Relations.preset(labels.length, $("example").value);
  render();
});
$("clear").addEventListener("click", () => {
  matrix = Relations.preset(labels.length, "empty");
  render();
});
closureButtons.forEach(button => button.addEventListener("click", () => {
  selectedClosure = button.dataset.kind;
  closureButtons.forEach(other => other.setAttribute("aria-pressed", other === button));
  renderClosure();
}));

render();
