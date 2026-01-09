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

    // Кнопка-кружок в левом-низу для открытия/закрытия
    var floater = document.createElement("div");
    floater.id = "bh-sidebar-floater";
    floater.style.position = "fixed";
    floater.style.left = "18px";
    floater.style.bottom = "32px";
    floater.style.zIndex = "9999999";
    floater.style.width = "54px";
    floater.style.height = "54px";
    floater.style.display = "flex";
    floater.style.justifyContent = "center";
    floater.style.alignItems = "center";
    floater.style.background = "#3caf4c";
    floater.style.borderRadius = "50%";
    floater.style.boxShadow = "0 2px 18px #2c94384a";
    floater.style.cursor = "pointer";
    floater.style.transition = "background 0.19s";
    // Стрелка как SVG
    var arrow = document.createElement("span");
    arrow.id = "bh-sidebar-arrow";
    arrow.style.width = "30px";
    arrow.style.height = "30px";
    arrow.style.display = "flex";
    arrow.style.justifyContent = "center";
    arrow.style.alignItems = "center";
    arrow.style.color = "#fff";
    arrow.style.fontSize = "32px";
    arrow.style.userSelect = "none";
    floater.appendChild(arrow);
    document.body.appendChild(floater);
    // Default состояние: панель скрыта
    var minimized = true;

    function setArrowDir(opened) {
        // SVG стрелка
        // Влево
        if (opened) {
            arrow.innerHTML = '<svg width="30" height="30" viewBox="0 0 30 30" fill="none"><circle cx="15" cy="15" r="15" fill="none"/><path d="M18 5L10 15L18 25" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
            floater.title = "Скрыть расширение";
        } else {
            arrow.innerHTML = '<svg width="30" height="30" viewBox="0 0 30 30" fill="none"><circle cx="15" cy="15" r="15" fill="none"/><path d="M12 5L20 15L12 25" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
            floater.title = "Открыть расширение";
        }
    }

    function updateSidebarMinimized() {
        if (minimized) {
            sb.style.display = "none";
            document.body.classList.remove("bh-with-sidebar");
        } else {
            sb.style.display = "block";
            updateLayoutShift(sb);
        }
        setArrowDir(!minimized);
    }

    // Клик по плавающей кнопке
    floater.onclick = function () {
        minimized = !minimized;
        updateSidebarMinimized();
    }

    // В самом начале панели — меню управления
    sb.innerHTML =
        '<div id="bh-ext-controls" style="display:flex;gap:9px;justify-content:center;margin-bottom:10px;">' +
        '<button id="bh-ext-hide" style="padding:7px 18px;background:#3caf4c;color:#fff;font-size:16px;border:none;border-radius:8px;cursor:pointer;">Скрыть</button>' +
        '<button id="bh-ext-unhide" style="padding:7px 18px;background:#399b43;color:#fff;font-size:16px;border:none;border-radius:8px;cursor:pointer;display:none;">Развернуть</button>' +
        '</div>'+
        '<h3>Binom Helper</h3>' +
        '<div id="bh-split-mode" style="display:flex;gap:8px;margin-bottom:10px;justify-content:center;">' +
        '<button id="bh-mode-equal" class="bh-mode-btn bh-mode-active" title="Равный сплит - офферы без веса получат 100">=</button>' +
        '<button id="bh-mode-weight" class="bh-mode-btn" title="С весами - искать веса в таске">⚖</button>' +
        '</div>' +
        '<textarea id="binom-helper-task" placeholder="GEO отдельной строкой. Пример: 32315 | текст | 15"></textarea>' +
        '<button id="binom-helper-apply">Применить</button>' +
        '<button id="binom-helper-check">Проверить 👁</button>' +
        '<div id="binom-helper-rules"></div>' +
        '<div id="binom-helper-missing"></div>' +
        '<div id="binom-helper-debug"></div>';
    document.body.appendChild(sb);
    // Привязки меню управления внутри панели
    sb.querySelector('#bh-ext-hide').onclick = function(){
        minimized = true;
        updateSidebarMinimized();
        sb.querySelector('#bh-ext-hide').style.display = 'none';
        sb.querySelector('#bh-ext-unhide').style.display = 'inline-block';
    };
    sb.querySelector('#bh-ext-unhide').onclick = function(){
        minimized = false;
        updateSidebarMinimized();
        sb.querySelector('#bh-ext-hide').style.display = 'inline-block';
        sb.querySelector('#bh-ext-unhide').style.display = 'none';
    };
    updateSidebarMinimized();
    // Make sure textarea placeholder color is visible
    setTimeout(function(){
        var ta = document.getElementById('binom-helper-task');
        if(ta) ta.style.setProperty('color', '#fff', 'important');
    },200);

    // Режим сплита: 'equal' (равный сплит) или 'weight' (с весами)
    window.bhSplitMode = window.bhSplitMode || 'equal';
    
    // Обработчики кнопок режима
    var btnEqual = document.getElementById('bh-mode-equal');
    var btnWeight = document.getElementById('bh-mode-weight');
    if (btnEqual && btnWeight) {
        function setMode(mode) {
            window.bhSplitMode = mode;
            if (mode === 'equal') {
                btnEqual.classList.add('bh-mode-active');
                btnWeight.classList.remove('bh-mode-active');
            } else {
                btnWeight.classList.add('bh-mode-active');
                btnEqual.classList.remove('bh-mode-active');
            }
        }
        btnEqual.onclick = function() { setMode('equal'); };
        btnWeight.onclick = function() { setMode('weight'); };
        // Установить начальное состояние
        setMode(window.bhSplitMode);
    }

    // Data: активированные/раскрытые правила (глобальная переменная)
    window.bhActivatedRules = window.bhActivatedRules || new Set();

    // Тоггл панели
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

    // Проверка правил по кнопке
    var checkBtn = document.getElementById("binom-helper-check");
    if (checkBtn) {
        checkBtn.onclick = function () {
            var task = parseTask(document.getElementById("binom-helper-task").value||"");
            if (!task || !task.geo) {
                alert("Сначала введите таск и нажмите 'Применить'");
                return;
            }
            var normalizedGeo = task.geo ? task.geo.toUpperCase() : null;
            var rules = Array.prototype.slice.call(document.querySelectorAll("._rule-entry"));
            var checkResults = [];
            var firstScrollRow = null;
            // снова ищем совпадающие правила (проверяем все, которые были активированы)
            var matches = [];
            rules.forEach(function (rule, idx) {
                var name = getRuleName(rule);
                if (!name) return;
                if (ruleMatchesGeo(name, normalizedGeo)) {
                    // Проверяем, было ли правило активировано или просто проверяем все найденные
                    if (!window.bhActivatedRules || window.bhActivatedRules.has(name)) {
                        matches.push({ idx: idx, name: name, ref: rule });
                    }
                }
            });
            
            if (matches.length === 0) {
                alert("Нет активированных правил для проверки. Сначала откройте правило, кликнув на него.");
                return;
            }
            matches.forEach(function (m) {
                clearOldHighlights();
                var foundOffers = {};
                var rows = m.ref.querySelectorAll("._of._row, [data-offer-id], tr, .smart-rot-offer-row, .offer-row, .bnm-offer-row, .bnm-rot-offer, .table tbody tr");
                var taskOffers = task.offers || {};
                var errors = 0, missing = 0, wrong = 0;
                var missingList = [];
                var firstProblemRow = null;

                // Берём нижние дубли: сохраняем последнее вхождение оффера
                var mapLast = {};
                rows.forEach(function(row, idx){
                    var txt = (row.innerText || "").trim();
                    if (!txt) return;
                    var idAttr = row.getAttribute("data-offer-id");
                    var explicitId = txt.match(/-\s*(\d{3,9})\s*\|/);
                    var idMatch = explicitId ? [explicitId[1]] : (idAttr ? [idAttr] : (txt.match(/\b\d{4,7}\b/) || txt.match(/\b\d{3,7}\b/)));
                    if (!idMatch) return;
                    var id = idMatch[0];
                    var weightEl = row.querySelector("._weight-amount") || row.querySelector("._weight-wrapper");
                    var currentWeight = null;
                    if (weightEl) {
                        var num = String(weightEl.textContent || "").replace(/→|\s+/g, "").match(/-?\d+/);
                        currentWeight = num ? parseInt(num[0], 10) : null;
                    }
                    mapLast[id] = { row: row, currentWeight: currentWeight, idx: idx };
                });

                Object.keys(mapLast).forEach(function(id){
                    var info = mapLast[id];
                    var currentWeight = info.currentWeight;
                    var desired = taskOffers[id];
                    if (Object.prototype.hasOwnProperty.call(taskOffers, id)) {
                        foundOffers[id] = true;
                        if (currentWeight !== desired) {
                            wrong++;
                            if (!firstProblemRow || info.idx < firstProblemRow.__idx) {
                                firstProblemRow = info.row;
                                firstProblemRow.__idx = info.idx;
                            }
                        }
                    } else {
                        if (currentWeight && currentWeight !== 0) {
                            errors++;
                            if (!firstProblemRow || info.idx < firstProblemRow.__idx) {
                                firstProblemRow = info.row;
                                firstProblemRow.__idx = info.idx;
                            }
                        }
                    }
                });

                // Вывести отчет о недостающих на странице офферах
                missingList = Object.keys(taskOffers).filter(function (id) { return !foundOffers[id]; })
                    .map(function (id) { return id + " → " + taskOffers[id]; });
                missing = missingList.length;
                // autoscroll к первой ошибочной строке для этого правила
                if (!firstScrollRow && firstProblemRow) { setTimeout(()=>firstProblemRow.scrollIntoView({behavior:"smooth",block:"center"}), 150); firstScrollRow = true; }
                checkResults.push({
                    name: m.name,
                    ok: errors + wrong + missing === 0,
                    missingList,
                    errors: errors + wrong + missing,
                    ref: m.ref
                });
            });
            // update кнопок
            matches.forEach(function(m, idx){
                var btn = document.getElementById('bh-rule-btn-' + m.idx);
                var cr = checkResults[idx];
                if (btn && cr) {
                    if (cr.ok) { btn.classList.remove("bh-rule-btn-red"); btn.classList.add("bh-rule-btn-green"); }
                    else { btn.classList.remove("bh-rule-btn-green"); btn.classList.add("bh-rule-btn-red"); }
                }
            });
            // Формируем текст отчета
            var repDiv = document.getElementById('bh-check-report');
            var dbg = document.getElementById("binom-helper-debug");
            var missingBox = document.getElementById("binom-helper-missing");
            
            // Очищаем все блоки при проверке
            if (dbg) dbg.innerHTML = "";
            if (missingBox) missingBox.innerHTML = "";
            
            if (repDiv) {
                repDiv.innerHTML = checkResults.map(function(cr){
                    if (cr.ok) return `<div style="color:#38b14b;font-size:18px;margin-bottom:6px;font-weight:bold;">${cr.name} <span style='font-size:15px;font-weight:400;'>(Верно)</span></div>`;
                    let s = `<div style='color:#fa3535;font-size:18px;font-weight:bold;margin-bottom:2px;'>${cr.name}</div>`;
                    if (cr.missingList.length > 0) s += `<div style='color:#fff;font-size:16px;margin-bottom:7px;'>Не стоит:<br>` + cr.missingList.map(v=>`<div style='margin-left:18px'>${v}</div>`).join('') + "</div>";
                    else s += `<div style='color:#fff;font-size:16px;margin-bottom:7px;font-weight:500;'>Ошибки в весах или лишние офферы</div>`;
                    return s;
                }).join('');
            }
        };
    }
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
    var geoCandidates = {}; // Для подсчета GEO из строк офферов

    for (var i = 0; i < lines.length; i++) {
        var ln = lines[i];

        // GEO (две буквы, допускаем хвост из цифр) - сохраняем полностью, чтобы различать NO vs NO7
        if (/^[A-Z]{2}\d*$/.test(ln)) {
            geo = ln.toUpperCase();
            continue;
        }

        // Ищем GEO в строке оффера (паттерн: пробел/дефис + две заглавные буквы + пробел/конец/дефис/вертикальная черта)
        var geoMatch = ln.match(/(?:^|\s|-)([A-Z]{2})(?:\s|$|-|\|)/);
        if (geoMatch) {
            var foundGeo = geoMatch[1].toUpperCase();
            geoCandidates[foundGeo] = (geoCandidates[foundGeo] || 0) + 1;
        }

        // В режиме "равный сплит" не ищем вес, только ID оффера
        if (window.bhSplitMode === 'equal') {
            // Ищем ID оффера: "34457 |" или " - 34457 |" или "30649 |"
            var idOnlyMatch = ln.match(/(?:^|-\s*)(\d{4,6})(?:\s*\||\s|$)/);
            if (idOnlyMatch) {
                var idOnly = idOnlyMatch[1];
                // Проверяем, что это действительно ID оффера (не цена, не часть другого числа)
                // Если строка содержит "|" после ID или ID в начале строки - это оффер
                if (ln.indexOf(idOnly + ' |') !== -1 || ln.indexOf(' - ' + idOnly) !== -1 || /^\d{4,6}\s*\|/.test(ln)) {
                    // Проверяем, что это не цена (€80, $100 и т.д.) - цена идет ПОСЛЕ ID
                    var priceMatch = ln.match(/[€$]\s*\d+/);
                    if (!priceMatch || ln.indexOf(idOnly) < ln.indexOf(priceMatch[0])) {
                        offers[idOnly] = 100; // Равный сплит = 100
                    }
                }
            }
        } else {
            // Режим "с весами": ищем офферы с явным весом: 32315 | ... 15  (первая группа — id, последняя — вес)
            var m = ln.match(/(\d+).*?(\d+)\s*$/);
            if (m) {
                var id = m[1];
                var weight = parseInt(m[2], 10);
                if (!isNaN(weight)) {
                    offers[id] = weight;
                }
            }
        }
    }

    // Если GEO не найдено в отдельной строке, берем самое частое из строк офферов
    if (!geo && Object.keys(geoCandidates).length > 0) {
        var maxCount = 0;
        var mostCommonGeo = null;
        for (var g in geoCandidates) {
            if (geoCandidates[g] > maxCount) {
                maxCount = geoCandidates[g];
                mostCommonGeo = g;
            }
        }
        geo = mostCommonGeo;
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
        if (ruleMatchesGeo(name, normalizedGeo)) {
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
            if (!window.bhActivatedRules) window.bhActivatedRules = new Set();
            window.bhActivatedRules.add(m.name);
        });
        btn.id = 'bh-rule-btn-' + m.idx;
        container.appendChild(btn);
    });

    // Блок для отчёта проверки
    var checkReport = document.createElement('div');
    checkReport.id = 'bh-check-report';
    checkReport.style.marginTop = '12px';
    checkReport.style.fontSize = '16px';
    container.appendChild(checkReport);
}

// Получить название правила
function getRuleName(rule) {
    if (!rule) return "";
    var caption = rule.querySelector("._path._active ._caption-block span, ._caption-block._caption span, ._caption span");
    if (caption && caption.innerText) return caption.innerText.trim();
    return (rule.innerText || "").split("\n")[0].trim();
}

// Продвинутый матчинг правила по GEO с суффиксом/вариантами
function ruleMatchesGeo(name, geo) {
    if (!name || !geo) return false;
    var upperName = String(name).toUpperCase();
    var upperGeo = String(geo).toUpperCase();

    // Синонимы GB/UK
    if (upperGeo === "GB" || upperGeo === "UK") {
        return /\b(GB|UK)\b/.test(upperName);
    }

    // GEO с цифрой (например NO7)
    var geoParts = upperGeo.match(/^([A-Z]{2})(\d+)$/);
    if (geoParts) {
        var letters = geoParts[1];
        var digits = geoParts[2];
        var re = new RegExp("\\b" + letters + "\\s*" + digits + "\\b");
        return re.test(upperName);
    }

    // Обычный GEO без цифр
    var reSimple = new RegExp("\\b" + upperGeo + "\\b");
    return reSimple.test(upperName);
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
    var rowsScanned = 0;
    var matchedCount = 0;
    var zeroCount = 0;
    var wrongCount = 0;
    var firstWrong = null, firstRow = null;

    var rows = rule.querySelectorAll("._of._row, [data-offer-id], tr, .smart-rot-offer-row, .offer-row, .bnm-offer-row, .bnm-rot-offer, .table tbody tr");

    // Сохраняем последнее (нижнее) вхождение каждого оффера
    var mapLast = {};
    rows.forEach(function (row, idx) {
        var txt = (row.innerText || "").trim();
        if (!txt) return;
        rowsScanned += 1;
        if (!firstRow) firstRow = row;

        var idAttr = row.getAttribute("data-offer-id");
        var explicitId = txt.match(/-\s*(\d{3,9})\s*\|/);
        var idMatch = explicitId ? [explicitId[1]] : (idAttr ? [idAttr] : (txt.match(/\b\d{4,7}\b/) || txt.match(/\b\d{3,7}\b/)));
        if (!idMatch) return;

        var id = idMatch[0];
        var weightEl = row.querySelector("._weight-amount") || row.querySelector("._weight-wrapper");
        var currentWeight = null;
        if (weightEl) {
            var num = String(weightEl.textContent || "").replace(/→|\s+/g, "").match(/-?\d+/);
            currentWeight = num ? parseInt(num[0], 10) : null;
        }
        mapLast[id] = { row: row, currentWeight: currentWeight, idx: idx };
    });

    Object.keys(mapLast).forEach(function (id) {
        var info = mapLast[id];
        var row = info.row;
        var currentWeight = info.currentWeight;
        var desired = offers[id];

        if (Object.prototype.hasOwnProperty.call(offers, id)) {
            foundOffers[id] = true;
            if (currentWeight === desired) {
                row.classList.add("bh-highlight-ok");
            } else {
                row.classList.add("bh-highlight-wrong");
                var badge = document.createElement("span");
                badge.className = "bh-badge bh-badge-weight bh-badge-right";
                badge.textContent = String(desired);
                row.appendChild(badge);
                wrongCount += 1;
                if (!firstWrong || info.idx < firstWrong.__idx) {
                    firstWrong = row;
                    firstWrong.__idx = info.idx;
                }
            }
            matchedCount += 1;
        } else {
            if (currentWeight && currentWeight !== 0) {
                row.classList.add("bh-highlight-not-needed");
                var badgeZ = document.createElement("span");
                badgeZ.className = "bh-badge bh-badge-zero bh-badge-right";
                badgeZ.textContent = "0";
                row.appendChild(badgeZ);
                zeroCount += 1;
                if (!firstWrong || info.idx < firstWrong.__idx) {
                    firstWrong = row;
                    firstWrong.__idx = info.idx;
                }
            }
        }
    });

    var missingIds = Object.keys(offers).filter(function (id) {
        return !foundOffers[id];
    });

    var missingBox = document.getElementById("binom-helper-missing");
    if (missingBox) {
        if (missingIds.length > 0) {
            missingBox.innerHTML = '<div class="bh-missing-important">Отсутствуют на странице (добавить):<br>' +
                missingIds.map(function (id) {
                    return id + " → " + offers[id];
                }).join("<br>") + '</div>';
        } else {
            missingBox.innerHTML = "";
        }
    }

    var dbg = document.getElementById("binom-helper-debug");
    if (dbg) {
        dbg.innerHTML =
            "<b>Правило:</b> " + (getRuleName(rule) || "—") + "<br>" +
            "<b>GEO:</b> " + (normalizedGeo || "—") + "<br>" +
            "<b>Добавить (нет на странице):</b> " + missingIds.length + "<br>" +
            "<b>Неверный вес:</b> " + wrongCount;
    }

    setTimeout(function(){
        if (firstWrong) firstWrong.scrollIntoView({behavior:"smooth",block:"center"});
        else if (firstRow) firstRow.scrollIntoView({behavior:"smooth",block:"center"});
    },180);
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

// Проверочный хелпер
function checkRuleAccuracy(rule, task) {
    // Аналог applyHighlightToRule, но счётчик — не меняет DOM!
    if (!rule || !task) return { errors: 1, missing: 1, ok: 0 };
    var geo = task.geo ? task.geo.toUpperCase() : null;
    var offers = task.offers || {};
    var normalizedGeo = geo;
    var foundOffers = {};
    var rows = rule.querySelectorAll("._of._row, [data-offer-id], tr, .smart-rot-offer-row, .offer-row, .bnm-offer-row, .bnm-rot-offer, .table tbody tr");
    var wrongCount = 0;
    var zeroCount = 0;
    rows.forEach(function(row){
        var txt = (row.innerText || "").trim();
        if (!txt) return;
        var idAttr = row.getAttribute("data-offer-id");
        var explicitId = txt.match(/-\s*(\d{3,9})\s*\|/);
        var idMatch = explicitId ? [explicitId[1]] : (idAttr ? [idAttr] : (txt.match(/\b\d{4,7}\b/) || txt.match(/\b\d{3,7}\b/)));
        if (!idMatch) return;
        var id = idMatch[0];
        // Пропускаем дубликаты одного и того же оффера (учитываем только первое вхождение)
        if (seenOffers.has(id)) {
            return;
        }
        seenOffers.add(id);
        var desired = offers[id];
        var weightEl = row.querySelector("._weight-amount") || row.querySelector("._weight-wrapper");
        var currentWeight = null;
        if (weightEl) {
            var num = String(weightEl.textContent || "").replace(/→|\s+/g, "").match(/-?\d+/);
            currentWeight = num ? parseInt(num[0], 10) : null;
        }
        if (Object.prototype.hasOwnProperty.call(offers, id)) {
            foundOffers[id] = true;
            if (currentWeight !== desired) wrongCount++;
        } else {
            if (currentWeight && currentWeight !== 0) zeroCount++;
        }
    });
    var missing = Object.keys(offers).filter(function (id) { return !foundOffers[id]; }).length;
    return { errors: wrongCount+zeroCount, missing, ok: rows.length - wrongCount - zeroCount };
}

