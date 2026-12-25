"use strict";

(function () {
  var TASKS_KEY = "todo_app_tasks_v1";
  var INITIALIZED_KEY = "todo_app_initialized_v1";
  var THEME_KEY = "todo_app_theme_v1";

  var PRIORITIES = ["high", "medium", "low"];
  var CATEGORIES = ["genel", "is", "kisisel", "alisveris", "egitim"];

  var PRIORITY_LABELS = {
    high: "Yüksek",
    medium: "Orta",
    low: "Düşük"
  };

  var CATEGORY_LABELS = {
    genel: "Genel",
    is: "İş",
    kisisel: "Kişisel",
    alisveris: "Alışveriş",
    egitim: "Eğitim"
  };

  var PRIORITY_WEIGHT = { high: 0, medium: 1, low: 2 };

  function $(id) {
    return document.getElementById(id);
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function todayYMD(date) {
    var d = date || new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function offsetYMD(days) {
    var d = new Date();
    d.setDate(d.getDate() + days);
    return todayYMD(d);
  }

  function formatDateTR(ymd) {
    var parts = String(ymd || "").split("-");
    if (parts.length !== 3) return String(ymd || "");
    var y = Number(parts[0]);
    var m = Number(parts[1]);
    var day = Number(parts[2]);
    if (!y || !m || !day) return String(ymd || "");
    var d = new Date(y, m - 1, day);
    return d.toLocaleDateString("tr-TR", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

  function isOverdue(task) {
    return Boolean(
      task && !task.completed && task.dueDate && task.dueDate < todayYMD()
    );
  }

  function createId() {
    if (typeof crypto !== "undefined" && crypto && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return (
      "task-" +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2, 10)
    );
  }

  function storageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {
      /* storage unavailable: app keeps working in memory */
    }
  }

  function isValidDateStr(s) {
    return /^\d{4}-\d{2}-\d{2}$/.test(s || "");
  }

  function sanitizeTask(input, fallbackNow) {
    if (!input || typeof input !== "object") return null;
    var title = typeof input.title === "string" ? input.title.trim() : "";
    if (!title) return null;
    var now = typeof fallbackNow === "number" ? fallbackNow : Date.now();
    var createdAt =
      typeof input.createdAt === "number" && isFinite(input.createdAt)
        ? input.createdAt
        : now;
    var updatedAt =
      typeof input.updatedAt === "number" && isFinite(input.updatedAt)
        ? input.updatedAt
        : createdAt;
    return {
      id: typeof input.id === "string" && input.id ? input.id : createId(),
      title: title,
      description: typeof input.description === "string" ? input.description : "",
      priority: PRIORITIES.indexOf(input.priority) !== -1 ? input.priority : "medium",
      category: CATEGORIES.indexOf(input.category) !== -1 ? input.category : "genel",
      dueDate: isValidDateStr(input.dueDate) ? input.dueDate : "",
      completed: input.completed === true,
      createdAt: createdAt,
      updatedAt: updatedAt
    };
  }

  function seedTasks() {
    var now = Date.now();
    var hour = 60 * 60 * 1000;
    var raw = [
      {
        id: createId(),
        title: "Q3 bütçe raporunu hazırla",
        description: "Finans ekibiyle toplantı öncesi harcama özetini ve tahminleri tamamla.",
        priority: "high",
        category: "is",
        dueDate: offsetYMD(1),
        completed: false,
        createdAt: now - 3 * hour,
        updatedAt: now - 3 * hour
      },
      {
        id: createId(),
        title: "JavaScript ders notlarını özetle",
        description: "DOM ve olaylar bölümündeki önemli noktaları tek sayfada topla.",
        priority: "medium",
        category: "egitim",
        dueDate: offsetYMD(0),
        completed: false,
        createdAt: now - 6 * hour,
        updatedAt: now - 6 * hour
      },
      {
        id: createId(),
        title: "Haftalık market alışverişini yap",
        description: "Süt, yumurta, sebze ve kahve al; fişi dolaba yapıştır.",
        priority: "low",
        category: "alisveris",
        dueDate: "",
        completed: true,
        createdAt: now - 26 * hour,
        updatedAt: now - 24 * hour
      },
      {
        id: createId(),
        title: "Dişçi randevusunu planla",
        description: "Klinik çalışma saatlerine bakıp uygun bir saate randevu al.",
        priority: "low",
        category: "kisisel",
        dueDate: offsetYMD(3),
        completed: false,
        createdAt: now - 30 * hour,
        updatedAt: now - 30 * hour
      }
    ];
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var t = sanitizeTask(raw[i], now);
      if (t) out.push(t);
    }
    return out;
  }

  function loadTasks() {
    if (storageGet(INITIALIZED_KEY) !== "1") {
      var seeded = seedTasks();
      storageSet(TASKS_KEY, JSON.stringify(seeded));
      storageSet(INITIALIZED_KEY, "1");
      return seeded;
    }
    var rawText = storageGet(TASKS_KEY);
    if (!rawText) return [];
    try {
      var parsed = JSON.parse(rawText);
      if (!Array.isArray(parsed)) return [];
      var out = [];
      for (var i = 0; i < parsed.length; i++) {
        var t = sanitizeTask(parsed[i], Date.now());
        if (t) out.push(t);
      }
      return out;
    } catch (e) {
      return [];
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var els = {
      exportBtn: $("export-btn"),
      importInput: $("import-input"),
      themeToggle: $("theme-toggle"),
      statTotal: $("stat-total"),
      statActive: $("stat-active"),
      statCompleted: $("stat-completed"),
      statOverdue: $("stat-overdue"),
      progressLabel: $("progress-label"),
      progressFill: $("progress-fill"),
      form: $("task-form"),
      title: $("task-title"),
      description: $("task-description"),
      priority: $("task-priority"),
      category: $("task-category"),
      dueDate: $("task-due-date"),
      search: $("search-input"),
      categoryFilter: $("category-filter"),
      sortSelect: $("sort-select"),
      clearCompletedBtn: $("clear-completed-btn"),
      taskList: $("task-list"),
      emptyState: $("empty-state"),
      resetFiltersBtn: $("reset-filters-btn"),
      editModal: $("edit-modal"),
      editForm: $("edit-form"),
      editId: $("edit-id"),
      editTitle: $("edit-title"),
      editDescription: $("edit-description"),
      editPriority: $("edit-priority"),
      editCategory: $("edit-category"),
      editDueDate: $("edit-due-date"),
      closeModalBtn: $("close-modal-btn"),
      cancelEditBtn: $("cancel-edit-btn"),
      toastContainer: $("toast-container")
    };

    var filterPills = Array.prototype.slice.call(
      document.querySelectorAll(".filter-pill[data-filter]")
    );

    var tasks = loadTasks();
    var statusFilter = "all";
    var categoryFilter = "all";
    var searchQuery = "";
    var sortBy =
      els.sortSelect && els.sortSelect.value ? els.sortSelect.value : "newest";

    function saveTasks() {
      storageSet(TASKS_KEY, JSON.stringify(tasks));
    }

    /* ---------- Theme ---------- */
    function applyTheme(theme) {
      var t = theme === "dark" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", t);
      if (els.themeToggle) {
        els.themeToggle.textContent = t === "dark" ? "☀️" : "🌙";
        els.themeToggle.setAttribute(
          "aria-label",
          t === "dark" ? "Açık temaya geç" : "Koyu temaya geç"
        );
        els.themeToggle.setAttribute(
          "title",
          t === "dark" ? "Açık temaya geç" : "Koyu temaya geç"
        );
      }
      return t;
    }

    function initTheme() {
      var stored = storageGet(THEME_KEY);
      return applyTheme(stored === "dark" ? "dark" : "light");
    }

    function currentTheme() {
      return document.documentElement.getAttribute("data-theme") === "dark"
        ? "dark"
        : "light";
    }

    /* ---------- Toast ---------- */
    function showToast(message, options) {
      options = options || {};
      if (!els.toastContainer) return null;
      var toast = document.createElement("div");
      toast.className = "toast" + (options.error ? " toast-error" : "");
      toast.setAttribute("role", "status");

      var msg = document.createElement("span");
      msg.className = "toast-message";
      msg.textContent = message;
      toast.appendChild(msg);

      var dismissed = false;
      function dismiss() {
        if (dismissed) return;
        dismissed = true;
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }

      if (options.actionLabel && typeof options.onAction === "function") {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "toast-action";
        btn.textContent = options.actionLabel;
        btn.addEventListener("click", function () {
          options.onAction();
          dismiss();
        });
        toast.appendChild(btn);
      }

      var closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "toast-close";
      closeBtn.setAttribute("aria-label", "Bildirimi kapat");
      closeBtn.textContent = "×";
      closeBtn.addEventListener("click", dismiss);
      toast.appendChild(closeBtn);

      els.toastContainer.appendChild(toast);
      var duration = typeof options.duration === "number" ? options.duration : 3000;
      if (duration > 0) {
        window.setTimeout(dismiss, duration);
      }
      return toast;
    }

    /* ---------- Filtering / sorting ---------- */
    function getFilteredTasks() {
      var q = searchQuery;
      var filtered = tasks.filter(function (task) {
        if (statusFilter === "active" && task.completed) return false;
        if (statusFilter === "completed" && !task.completed) return false;
        if (statusFilter === "overdue" && !isOverdue(task)) return false;
        if (categoryFilter !== "all" && task.category !== categoryFilter) return false;
        if (q) {
          var haystack = (
            task.title +
            " " +
            (task.description || "")
          ).toLocaleLowerCase("tr-TR");
          if (haystack.indexOf(q) === -1) return false;
        }
        return true;
      });

      filtered.sort(function (a, b) {
        if (sortBy === "oldest") return a.createdAt - b.createdAt;
        if (sortBy === "priority") {
          var pw = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
          if (pw !== 0) return pw;
          return b.createdAt - a.createdAt;
        }
        if (sortBy === "dueDate") {
          if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          if (a.dueDate === b.dueDate) return b.createdAt - a.createdAt;
          return a.dueDate < b.dueDate ? -1 : 1;
        }
        if (sortBy === "title") {
          var cmp = a.title.localeCompare(b.title, "tr-TR");
          if (cmp !== 0) return cmp;
          return b.createdAt - a.createdAt;
        }
        /* newest (default) */
        return b.createdAt - a.createdAt;
      });

      return filtered;
    }

    /* ---------- Rendering ---------- */
    function renderStats() {
      var total = tasks.length;
      var completed = 0;
      var overdue = 0;
      for (var i = 0; i < tasks.length; i++) {
        if (tasks[i].completed) completed++;
        if (isOverdue(tasks[i])) overdue++;
      }
      var active = total - completed;
      if (els.statTotal) els.statTotal.textContent = String(total);
      if (els.statActive) els.statActive.textContent = String(active);
      if (els.statCompleted) els.statCompleted.textContent = String(completed);
      if (els.statOverdue) els.statOverdue.textContent = String(overdue);
      var percent = total === 0 ? 0 : Math.round((completed / total) * 100);
      if (els.progressLabel) els.progressLabel.textContent = "%" + percent + " tamamlandı";
      if (els.progressFill) els.progressFill.style.width = percent + "%";
    }

    function makeBadge(className, text) {
      var span = document.createElement("span");
      span.className = className;
      span.textContent = text;
      return span;
    }

    function renderTask(task) {
      var li = document.createElement("li");
      var overdue = isOverdue(task);
      li.className =
        "task-card" +
        (task.completed ? " completed" : "") +
        (overdue ? " overdue" : "");
      li.setAttribute("data-id", task.id);

      var checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "task-check";
      checkbox.checked = Boolean(task.completed);
      checkbox.setAttribute("aria-label", "Görevi tamamlandı olarak işaretle");

      var body = document.createElement("div");
      body.className = "task-body";

      var titleRow = document.createElement("div");
      titleRow.className = "task-title-row";
      var titleEl = document.createElement("span");
      titleEl.className = "task-title";
      titleEl.textContent = task.title;
      titleRow.appendChild(titleEl);
      body.appendChild(titleRow);

      if (task.description) {
        var descEl = document.createElement("p");
        descEl.className = "task-desc";
        descEl.textContent = task.description;
        body.appendChild(descEl);
      }

      var meta = document.createElement("div");
      meta.className = "task-meta";
      meta.appendChild(
        makeBadge(
          "badge badge-priority-" + task.priority,
          PRIORITY_LABELS[task.priority] || task.priority
        )
      );
      meta.appendChild(
        makeBadge("badge badge-category", CATEGORY_LABELS[task.category] || task.category)
      );
      if (task.dueDate) {
        var dateText = formatDateTR(task.dueDate) + (overdue ? " (Gecikmiş)" : "");
        meta.appendChild(
          makeBadge("badge badge-date" + (overdue ? " badge-overdue" : ""), dateText)
        );
      }
      body.appendChild(meta);

      var actions = document.createElement("div");
      actions.className = "task-actions";

      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "task-action-btn";
      editBtn.setAttribute("data-action", "edit");
      editBtn.setAttribute("aria-label", "Görevi düzenle");
      editBtn.title = "Düzenle";
      editBtn.textContent = "Düzenle";
      actions.appendChild(editBtn);

      var deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "task-action-btn task-action-delete";
      deleteBtn.setAttribute("data-action", "delete");
      deleteBtn.setAttribute("aria-label", "Görevi sil");
      deleteBtn.title = "Sil";
      deleteBtn.textContent = "Sil";
      actions.appendChild(deleteBtn);

      li.appendChild(checkbox);
      li.appendChild(body);
      li.appendChild(actions);
      return li;
    }

    function render() {
      renderStats();
      if (!els.taskList) return;
      var filtered = getFilteredTasks();
      while (els.taskList.firstChild) {
        els.taskList.removeChild(els.taskList.firstChild);
      }
      for (var i = 0; i < filtered.length; i++) {
        els.taskList.appendChild(renderTask(filtered[i]));
      }
      var isEmpty = filtered.length === 0;
      if (isEmpty) {
        els.taskList.hidden = true;
        els.taskList.setAttribute("hidden", "");
        if (els.emptyState) {
          els.emptyState.hidden = false;
          els.emptyState.removeAttribute("hidden");
        }
      } else {
        els.taskList.hidden = false;
        els.taskList.removeAttribute("hidden");
        if (els.emptyState) {
          els.emptyState.hidden = true;
          els.emptyState.setAttribute("hidden", "");
        }
      }
    }

    function findTaskIndex(id) {
      for (var i = 0; i < tasks.length; i++) {
        if (tasks[i].id === id) return i;
      }
      return -1;
    }

    /* ---------- Modal ---------- */
    function openModal(task) {
      if (!els.editModal) return;
      if (els.editId) els.editId.value = task.id;
      if (els.editTitle) els.editTitle.value = task.title;
      if (els.editDescription) els.editDescription.value = task.description || "";
      if (els.editPriority) els.editPriority.value = task.priority;
      if (els.editCategory) els.editCategory.value = task.category;
      if (els.editDueDate) els.editDueDate.value = task.dueDate || "";
      els.editModal.hidden = false;
      els.editModal.removeAttribute("hidden");
      els.editModal.classList.add("open");
      els.editModal.setAttribute("aria-hidden", "false");
      if (els.editTitle) {
        els.editTitle.focus();
        if (typeof els.editTitle.select === "function") els.editTitle.select();
      }
    }

    function closeModal() {
      if (!els.editModal) return;
      els.editModal.classList.remove("open");
      els.editModal.hidden = true;
      els.editModal.setAttribute("hidden", "");
      els.editModal.setAttribute("aria-hidden", "true");
    }

    function isModalOpen() {
      return Boolean(
        els.editModal &&
          !els.editModal.hidden &&
          !els.editModal.hasAttribute("hidden")
      );
    }

    /* ---------- CRUD handlers ---------- */
    function handleCreate(e) {
      e.preventDefault();
      var title = els.title ? els.title.value.trim() : "";
      if (!title) {
        showToast("Lütfen bir görev başlığı girin.", { error: true });
        if (els.title) els.title.focus();
        return;
      }
      var now = Date.now();
      var task = sanitizeTask(
        {
          id: createId(),
          title: title,
          description: els.description ? els.description.value.trim() : "",
          priority: els.priority ? els.priority.value : "medium",
          category: els.category ? els.category.value : "genel",
          dueDate: els.dueDate ? els.dueDate.value : "",
          completed: false,
          createdAt: now,
          updatedAt: now
        },
        now
      );
      if (!task) return;
      tasks.push(task);
      saveTasks();
      render();
      if (els.form) els.form.reset();
      showToast("Görev eklendi.");
      if (els.title) els.title.focus();
    }

    function handleToggle(taskId, checked) {
      var idx = findTaskIndex(taskId);
      if (idx === -1) return;
      tasks[idx].completed = Boolean(checked);
      tasks[idx].updatedAt = Date.now();
      saveTasks();
      render();
    }

    function handleEditSubmit(e) {
      e.preventDefault();
      var id = els.editId ? els.editId.value : "";
      var idx = findTaskIndex(id);
      if (idx === -1) {
        closeModal();
        return;
      }
      var title = els.editTitle ? els.editTitle.value.trim() : "";
      if (!title) {
        showToast("Lütfen bir görev başlığı girin.", { error: true });
        if (els.editTitle) els.editTitle.focus();
        return;
      }
      tasks[idx].title = title;
      tasks[idx].description = els.editDescription
        ? els.editDescription.value.trim()
        : "";
      var p = els.editPriority ? els.editPriority.value : tasks[idx].priority;
      tasks[idx].priority = PRIORITIES.indexOf(p) !== -1 ? p : "medium";
      var c = els.editCategory ? els.editCategory.value : tasks[idx].category;
      tasks[idx].category = CATEGORIES.indexOf(c) !== -1 ? c : "genel";
      var d = els.editDueDate ? els.editDueDate.value : "";
      tasks[idx].dueDate = isValidDateStr(d) ? d : "";
      tasks[idx].updatedAt = Date.now();
      saveTasks();
      render();
      closeModal();
      showToast("Görev güncellendi.");
    }

    function handleDelete(taskId) {
      var idx = findTaskIndex(taskId);
      if (idx === -1) return;
      var removed = tasks[idx];
      var removedIndex = idx;
      tasks.splice(idx, 1);
      saveTasks();
      render();
      showToast("Görev silindi.", {
        duration: 5000,
        actionLabel: "Geri Al",
        onAction: function () {
          if (findTaskIndex(removed.id) !== -1) return;
          var at = Math.min(removedIndex, tasks.length);
          tasks.splice(at, 0, removed);
          saveTasks();
          render();
        }
      });
    }

    function handleClearCompleted() {
      var before = tasks.length;
      tasks = tasks.filter(function (t) {
        return !t.completed;
      });
      var removedCount = before - tasks.length;
      saveTasks();
      render();
      if (removedCount === 0) {
        showToast("Silinecek tamamlanmış görev bulunamadı.");
      } else {
        showToast(removedCount + " tamamlanmış görev silindi.");
      }
    }

    /* ---------- Export / Import ---------- */
    function handleExport() {
      var data = JSON.stringify(tasks, null, 2);
      var blob = new Blob([data], { type: "application/json;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "todo-gorevler-" + todayYMD() + ".json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 0);
      showToast("Görevler dışa aktarıldı.");
    }

    function handleImportFile(file) {
      if (!file) return;
      function onText(text) {
        var parsed;
        try {
          parsed = JSON.parse(text);
        } catch (e) {
          showToast("İçe aktarma başarısız: geçersiz dosya.", { error: true });
          return;
        }
        var list = null;
        if (Array.isArray(parsed)) list = parsed;
        else if (parsed && Array.isArray(parsed.tasks)) list = parsed.tasks;
        if (!list) {
          showToast("İçe aktarma başarısız: geçersiz dosya biçimi.", { error: true });
          return;
        }
        var seen = {};
        var i;
        for (i = 0; i < tasks.length; i++) seen[tasks[i].id] = true;
        var added = 0;
        var skipped = 0;
        list.forEach(function (item) {
          var t = sanitizeTask(item, Date.now());
          if (!t) {
            skipped++;
            return;
          }
          if (seen[t.id]) {
            skipped++;
            return;
          }
          seen[t.id] = true;
          tasks.push(t);
          added++;
        });
        saveTasks();
        render();
        if (added === 0) {
          showToast("İçe aktarılacak yeni görev bulunamadı.", { error: skipped > 0 });
        } else if (skipped > 0) {
          showToast(added + " görev içe aktarıldı, " + skipped + " kayıt atlandı.");
        } else {
          showToast(added + " görev içe aktarıldı.");
        }
      }
      function onError() {
        showToast("İçe aktarma başarısız: dosya okunamadı.", { error: true });
      }
      if (typeof file.text === "function") {
        file.text().then(onText, onError);
      } else {
        var reader = new FileReader();
        reader.onload = function () {
          onText(String(reader.result || ""));
        };
        reader.onerror = onError;
        reader.readAsText(file);
      }
    }

    /* ---------- Filter pills ---------- */
    function setStatusFilter(value) {
      statusFilter = value || "all";
      filterPills.forEach(function (pill) {
        var isActive = pill.getAttribute("data-filter") === statusFilter;
        pill.classList.toggle("active", isActive);
        pill.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
    }

    function resetFilters() {
      searchQuery = "";
      if (els.search) els.search.value = "";
      setStatusFilter("all");
      categoryFilter = "all";
      if (els.categoryFilter) els.categoryFilter.value = "all";
      render();
    }

    /* ---------- Wiring ---------- */
    if (els.form) els.form.addEventListener("submit", handleCreate);
    if (els.editForm) els.editForm.addEventListener("submit", handleEditSubmit);
    if (els.closeModalBtn) els.closeModalBtn.addEventListener("click", closeModal);
    if (els.cancelEditBtn) els.cancelEditBtn.addEventListener("click", closeModal);
    if (els.editModal) {
      els.editModal.addEventListener("click", function (e) {
        if (e.target === els.editModal) closeModal();
      });
    }

    if (els.taskList) {
      els.taskList.addEventListener("change", function (e) {
        var target = e.target;
        if (!target.classList || !target.classList.contains("task-check")) return;
        var li = target.closest ? target.closest("[data-id]") : null;
        if (!li) return;
        handleToggle(li.getAttribute("data-id"), target.checked);
      });
      els.taskList.addEventListener("click", function (e) {
        var btn = e.target.closest ? e.target.closest("[data-action]") : null;
        if (!btn) return;
        var li = btn.closest ? btn.closest("[data-id]") : null;
        if (!li) return;
        var id = li.getAttribute("data-id");
        var action = btn.getAttribute("data-action");
        if (action === "edit") {
          var idx = findTaskIndex(id);
          if (idx !== -1) openModal(tasks[idx]);
        } else if (action === "delete") {
          handleDelete(id);
        }
      });
    }

    if (els.search) {
      els.search.addEventListener("input", function () {
        searchQuery = String(els.search.value || "")
          .trim()
          .toLocaleLowerCase("tr-TR");
        render();
      });
    }

    filterPills.forEach(function (pill) {
      pill.addEventListener("click", function () {
        setStatusFilter(pill.getAttribute("data-filter") || "all");
        render();
      });
    });

    if (els.categoryFilter) {
      els.categoryFilter.addEventListener("change", function () {
        categoryFilter = els.categoryFilter.value || "all";
        render();
      });
    }

    if (els.sortSelect) {
      els.sortSelect.addEventListener("change", function () {
        sortBy = els.sortSelect.value || "newest";
        render();
      });
    }

    if (els.clearCompletedBtn) {
      els.clearCompletedBtn.addEventListener("click", handleClearCompleted);
    }

    if (els.resetFiltersBtn) {
      els.resetFiltersBtn.addEventListener("click", resetFilters);
    }

    if (els.themeToggle) {
      els.themeToggle.addEventListener("click", function () {
        var next = currentTheme() === "dark" ? "light" : "dark";
        storageSet(THEME_KEY, next);
        applyTheme(next);
      });
    }

    if (els.exportBtn) {
      els.exportBtn.addEventListener("click", handleExport);
    }

    if (els.importInput) {
      els.importInput.addEventListener("change", function () {
        var file =
          els.importInput.files && els.importInput.files.length > 0
            ? els.importInput.files[0]
            : null;
        if (file) handleImportFile(file);
        els.importInput.value = "";
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isModalOpen()) {
        closeModal();
        return;
      }
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var t = e.target;
        var tag = t && t.tagName ? t.tagName.toLowerCase() : "";
        var typing =
          tag === "input" ||
          tag === "textarea" ||
          tag === "select" ||
          (t && t.isContentEditable);
        if (!typing && els.search) {
          e.preventDefault();
          els.search.focus();
        }
      }
    });

    /* ---------- Init ---------- */
    initTheme();
    setStatusFilter("all");
    if (els.categoryFilter) categoryFilter = els.categoryFilter.value || "all";
    saveTasks();
    render();
  });
})();


