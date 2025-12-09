// Вставка левого сайдбара и основная инициализация
(function injectSidebar() {
    if (document.getElementById("binom-helper-sidebar")) return;

    // Firefox совместимость: используем browser, если он есть
    var ext = typeof browser !== "undefined" ? browser : chrome;

    // Для отладки: отметим, что контент-скрипт загрузился
    try {
        console.info("Binom Helper: content script loaded");
    } catch (e) {}

    var sb = document.createElement("div");
    sb.id = "binom-helper-sidebar";

    sb.innerHTML =
        '<div id="binom-helper-toggle" title="Показать/скрыть панель">BH</div>' +
        '<h3>Binom Helper</h3>' +
        '<textarea id="binom-helper-task" placeholder="GEO отдельной строкой. Пример: 32315 | текст | 15"></textarea>' +
        '<button id="binom-helper-apply">Применить</button>' +
        '<div id="binom-helper-rules"></div>' +
        '<div id="binom-helper-missing"></div>' +
        '<div id="binom-helper-debug"></div>';

    document.body.appendChild(sb);

    // Тоггл панели
    var toggle = document.getElementById("binom-helper-toggle");
    toggle.addEventListener("click", function () {
        sb.classList.toggle("bh-collapsed");
        updateLayoutShift(sb);
    });

    // Стартовый сдвиг макета
    updateLayoutShift(sb);

    // Обработка клика по кнопке
    document.getElementById("binom-helper-apply").addEventListener("click", function () {
        var text = document.getElementById("binom-helper-task").value || "";
        var parsed = parseTask(text);
        ext.storage.local.set({ binomTask: parsed }, function () {
            renderRuleButtons(parsed);
            updateStatus("Применено. Выберите правило слева.");
        });
    });

    // При загрузке страницы — подхватываем сохранённый таск
    ext.storage.local.get("binomTask", function (data) {
        if (data && data.binomTask) {
            try {
                renderRuleButtons(data.binomTask);
                if (data.binomTask.rawText) {
                    document.getElementById("binom-helper-task").value = data.binomTask.rawText;
                }
            } catch (e) {
                console.warn("Binom Helper applyHighlight error:", e);
            }
        }
    });
})();

// Текущее активное правило (для повторного клика)
var bhActiveRule = null;

// Разбор текста таска
function parseTask(text) {
    var lines = String(text)
        .split("\n")
        .map(function (x) {
            return x.trim();
        })
        .filter(function (x) {
            return x.length > 0;
        });

    var geo = null;
    var offers = {};

    for (var i = 0; i < lines.length; i++) {
        var ln = lines[i];

        // GEO (две буквы, допускаем хвост из цифр, берём первые две буквы)
        if (/^[A-Z]{2}\d*$/.test(ln)) {
            geo = ln.slice(0, 2).toUpperCase();
            continue;
        }

        // Строки вида: 32315 | ... 15  (первая группа — id, последняя — вес)
        var m = ln.match(/(\d+).*?(\d+)\s*$/);
        if (m) {
            var id = m[1];
            var weight = parseInt(m[2], 10);
            if (!isNaN(weight)) {
                offers[id] = weight;
            }
        }
    }

    var parsed = {
        rawText: text,
        geo: geo,
        offers: offers
    };

    // Покажем краткое резюме парсинга в панели
    var dbg = document.getElementById("binom-helper-debug");
    if (dbg) {
        dbg.innerHTML =
            "<b>GEO:</b> " + (geo || "—") + "<br>" +
            "<b>Офферов:</b> " + Object.keys(offers).length;
    }

    try {
        console.info("Binom Helper parsed task:", parsed);
    } catch (e) {}

    return parsed;
}

// Рендер списка правил (кнопок) по GEO
function renderRuleButtons(task) {
    var container = document.getElementById("binom-helper-rules");
    if (!container) return;
    container.innerHTML = "";

    if (!task || !task.geo) {
        container.innerHTML = "<i>Укажи GEO в таске, чтобы найти правила</i>";
        return;
    }

    var normalizedGeo = task.geo.toUpperCase();
    var rules = Array.prototype.slice.call(document.querySelectorAll("._rule-entry"));
    var matches = [];

    rules.forEach(function (rule, idx) {
        var name = getRuleName(rule);
        if (!name) return;
        var upper = name.toUpperCase();
        if (upper.indexOf(normalizedGeo) !== -1) {
            matches.push({ idx: idx, name: name, ref: rule });
        }
    });

    if (matches.length === 0) {
        container.innerHTML = "<i>Правила с GEO " + normalizedGeo + " не найдены</i>";
        return;
    }

    matches.forEach(function (m) {
        var btn = document.createElement("button");
        btn.className = "bh-rule-btn";
        btn.textContent = m.name;
        btn.dataset.ruleIndex = m.idx;
        btn.addEventListener("click", function () {
            applyHighlightToRule(m.ref, task);
        });
        container.appendChild(btn);
    });
}

// Получить название правила
function getRuleName(rule) {
    if (!rule) return "";
    var caption = rule.querySelector("._path._active ._caption-block span, ._caption-block._caption span, ._caption span");
    if (caption && caption.innerText) return caption.innerText.trim();
    return (rule.innerText || "").split("\n")[0].trim();
}

// Подсветка только выбранного правила
function applyHighlightToRule(rule, task) {
    if (!rule || !task) return;
    var geo = task.geo ? task.geo.toUpperCase() : null;
    var offers = task.offers || {};
    var normalizedGeo = geo;

    // Повторный клик по тому же правилу — свернуть и очистить подсветку
    if (bhActiveRule === rule) {
        var coll = rule.querySelector("._list-collapser, [data-s='minimize-button']");
        if (coll) {
            try { coll.click(); } catch (e) {}
        }
        clearOldHighlights();
        bhActiveRule = null;
        updateStatus("Правило свернуто");
        return;
    }

    // Смена активного правила
    bhActiveRule = rule;

    // Автоскролл к правилу
    try {
        rule.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (e) {
        rule.scrollIntoView(true);
    }

    clearOldHighlights();

    // раскрыть правило
    var collapser = rule.querySelector("._list-collapser, [data-s='minimize-button']");
    if (collapser && collapser.classList.contains("_closed-collapser")) {
        try { collapser.click(); } catch (e) {}
    }

    var foundOffers = {};
    var scrollTargets = [];
    var rowsScanned = 0;
    var matchedCount = 0;
    var zeroCount = 0;
    var wrongCount = 0;

    var rows = rule.querySelectorAll("._of._row, [data-offer-id], tr, .smart-rot-offer-row, .offer-row, .bnm-offer-row, .bnm-rot-offer, .table tbody tr");
    rows.forEach(function (row) {
        var txt = (row.innerText || "").trim();
        if (!txt) return;
        rowsScanned += 1;

        var idAttr = row.getAttribute("data-offer-id");
        var idMatch = idAttr ? [idAttr] : (txt.match(/\b\d{4,7}\b/) || txt.match(/\b\d{3,7}\b/));
        if (!idMatch) return;

        var id = idMatch[0];
        var desired = offers[id];

        var weightEl = row.querySelector("._weight-amount") || row.querySelector("._weight-wrapper");
        var currentWeight = null;
        if (weightEl) {
            var num = String(weightEl.textContent || "").match(/-?\d+/);
            currentWeight = num ? parseInt(num[0], 10) : null;
        }

        if (Object.prototype.hasOwnProperty.call(offers, id)) {
            foundOffers[id] = true;

            if (currentWeight !== null && currentWeight !== desired) {
                row.classList.add("bh-highlight-wrong");
                wrongCount += 1;
            } else {
                row.classList.add("bh-highlight-weight");
            }

            var weightSpan = document.createElement("span");
            weightSpan.className = "bh-badge bh-badge-weight";
            weightSpan.textContent = "→ " + desired;
            row.appendChild(weightSpan);

            scrollTargets.push(row);
            matchedCount += 1;
        } else {
            row.classList.add("bh-highlight-zero");

            var zeroSpan = document.createElement("span");
            zeroSpan.className = "bh-badge bh-badge-zero";
            zeroSpan.textContent = "→ 0";
            row.appendChild(zeroSpan);
            zeroCount += 1;
        }
    });

    var missingIds = Object.keys(offers).filter(function (id) {
        return !foundOffers[id];
    });

    var missingBox = document.getElementById("binom-helper-missing");
    if (missingBox) {
        if (missingIds.length > 0) {
            missingBox.innerHTML =
                "<b>Добавить офферы:</b><br>" +
                missingIds.map(function (id) {
                    return id + " → " + offers[id];
                }).join("<br>");
        } else {
            missingBox.innerHTML = "<i>Все офферы найдены в выбранном правиле</i>";
        }
    }

    var dbg = document.getElementById("binom-helper-debug");
    if (dbg) {
        dbg.innerHTML =
            "<b>Правило:</b> " + (getRuleName(rule) || "—") + "<br>" +
            "<b>GEO:</b> " + (normalizedGeo || "—") + "<br>" +
            "<b>Строк просмотрено:</b> " + rowsScanned + "<br>" +
            "<b>Офферы из таска найдены:</b> " + matchedCount + "<br>" +
            "<b>Подсвечено под 0:</b> " + zeroCount + "<br>" +
            "<b>Добавить (нет на странице):</b> " + missingIds.length + "<br>" +
            "<b>Неверный вес:</b> " + wrongCount;
    }

    if (scrollTargets.length > 0) {
        setTimeout(function () {
            scrollTargets.forEach(function (el, index) {
                setTimeout(function () {
                    try {
                        el.scrollIntoView({
                            behavior: "smooth",
                            block: "center"
                        });
                    } catch (e) {
                        el.scrollIntoView(true);
                    }
                }, index * 300);
            });
        }, 300);
    }
}

// Сброс предыдущих подсветок (если таск меняется)
function clearOldHighlights() {
    var weightRows = document.querySelectorAll(".bh-highlight-weight");
    weightRows.forEach(function (row) {
        row.classList.remove("bh-highlight-weight");
    });

    var zeroRows = document.querySelectorAll(".bh-highlight-zero");
    zeroRows.forEach(function (row) {
        row.classList.remove("bh-highlight-zero");
    });

    var wrongRows = document.querySelectorAll(".bh-highlight-wrong");
    wrongRows.forEach(function (row) {
        row.classList.remove("bh-highlight-wrong");
    });

    var badges = document.querySelectorAll(".bh-badge-weight, .bh-badge-zero, .bh-badge");
    badges.forEach(function (b) {
        if (b && b.parentNode) {
            b.parentNode.removeChild(b);
        }
    });

    // Сброс отображения скрытых блоков правил
    var ruleBlocks = document.querySelectorAll(
        ".smart-rotation-table, " +
        ".table-offer, " +
        ".bnm-path-item, " +
        ".path-offer, " +
        ".bnm-rules-table, " +
        ".bnm-rules-block"
    );
    ruleBlocks.forEach(function (rb) {
        rb.style.display = "";
    });
}

// Сдвиг макета, чтобы панель не перекрывала контент
function updateLayoutShift(sb) {
    var isCollapsed = sb.classList.contains("bh-collapsed");
    if (!isCollapsed) {
        document.body.classList.add("bh-with-sidebar");
    } else {
        document.body.classList.remove("bh-with-sidebar");
    }
}

// Сообщение в статус
function updateStatus(msg) {
    var missingBox = document.getElementById("binom-helper-missing");
    if (missingBox) {
        missingBox.innerHTML = "<b>" + msg + "</b>";
        setTimeout(function () {
            if (missingBox.innerHTML === "<b>" + msg + "</b>") {
                missingBox.innerHTML = "";
            }
        }, 1500);
    }
}

