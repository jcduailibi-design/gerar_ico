(() => {
  const TAMANHO_MAXIMO_ICO = 256;
  const TAMANHOS_DISPONIVEIS = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
  const TAMANHOS_PADRAO = [16, 24, 32, 48, 64, 128, 256];
  const MINI_MAX = 48;

  const state = {
    img: null,
    fileName: "",
    fileType: "",
    hasAlpha: false,
    outputEdited: false,
  };

  // Elementos DOM
  const fileInput = document.getElementById("fileInput");
  const browseBtn = document.getElementById("browseBtn");
  const dropzone = document.getElementById("dropzone");
  const fileNameLabel = document.getElementById("fileNameLabel");
  const previewCanvas = document.getElementById("previewCanvas");
  const imgInfo = document.getElementById("imgInfo");
  const minisWrap = document.getElementById("minisWrap");
  const minisList = document.getElementById("minisList");
  const sizesGrid = document.getElementById("sizesGrid");
  const btnDefault = document.getElementById("btnDefault");
  const btnAll = document.getElementById("btnAll");
  const btnNone = document.getElementById("btnNone");
  const customSizesInput = document.getElementById("customSizes");
  const allowUpscaleInput = document.getElementById("allowUpscale");
  const outputNameInput = document.getElementById("outputName");
  const statusMsg = document.getElementById("statusMsg");
  const generateBtn = document.getElementById("generateBtn");
  const themeBtn = document.getElementById("themeBtn");
  const themeIcon = document.getElementById("themeIcon");
  const themeText = document.getElementById("themeText");

  // ---------------- Tema ----------------
  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("ico-gen-theme", theme);
    const isDark = theme === "dark";
    themeIcon.textContent = isDark ? "☀" : "☾";
    themeText.textContent = isDark ? "Tema claro" : "Tema escuro";
  }

  const savedTheme = localStorage.getItem("ico-gen-theme");
  const systemDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  setTheme(savedTheme || (systemDark ? "dark" : "light"));

  themeBtn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    setTheme(current === "dark" ? "light" : "dark");
  });

  // ---------------- Checkboxes de tamanhos ----------------
  const sizeCheckboxes = new Map();
  TAMANHOS_DISPONIVEIS.forEach((size) => {
    const label = document.createElement("label");
    label.className = "check-label";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = TAMANHOS_PADRAO.includes(size);
    cb.addEventListener("change", updateUI);
    label.appendChild(cb);
    label.append(` ${size}×${size}`);
    sizesGrid.appendChild(label);
    sizeCheckboxes.set(size, cb);
  });

  function setSizes(list) {
    sizeCheckboxes.forEach((cb, size) => {
      cb.checked = list.includes(size);
    });
    updateUI();
  }

  btnDefault.addEventListener("click", () => {
    customSizesInput.value = "";
    setSizes(TAMANHOS_PADRAO);
  });
  btnAll.addEventListener("click", () => setSizes(TAMANHOS_DISPONIVEIS));
  btnNone.addEventListener("click", () => setSizes([]));

  // ---------------- Upload & Drag and Drop ----------------
  browseBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) {
      loadFile(e.target.files[0]);
    }
  });

  ["dragenter", "dragover"].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
  });

  ["dragleave", "drop"].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
    });
  });

  dropzone.addEventListener("drop", (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) loadFile(file);
  });

  function loadFile(file) {
    if (!file.type.startsWith("image/")) {
      setStatus("Formato de arquivo não reconhecido como imagem.", "err");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        state.img = img;
        state.fileName = file.name;
        state.fileType = (file.type.replace("image/", "") || "IMG").toUpperCase();
        state.hasAlpha = detectAlpha(img);

        fileNameLabel.textContent = file.name;
        fileNameLabel.style.color = "var(--text)";

        if (!state.outputEdited) {
          const base = file.name.replace(/\.[^.]+$/, "") || "icone";
          outputNameInput.value = `${base}.ico`;
        }

        imgInfo.innerHTML = `
          <strong>${escapeHtml(file.name)}</strong>
          ${img.naturalWidth} × ${img.naturalHeight} px • ${state.fileType}<br />
          Transparência: ${state.hasAlpha ? "sim" : "não"}
        `;

        updateUI();
      };
      img.onerror = () => {
        setStatus("Não foi possível decodificar esta imagem.", "err");
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function detectAlpha(img) {
    const c = document.createElement("canvas");
    const w = Math.min(img.naturalWidth, 256);
    const h = Math.min(img.naturalHeight, 256);
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) return true;
    }
    return false;
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (m) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[m]));
  }

  // ---------------- Processamento de imagem ----------------
  function getMode() {
    const checked = document.querySelector('input[name="modo"]:checked');
    return checked ? checked.value : "centralizar";
  }

  function resultingSide(w, h, mode) {
    return mode === "recortar" ? Math.min(w, h) : Math.max(w, h);
  }

  function createSquareCanvas(img, mode) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const side = resultingSide(w, h, mode);
    const canvas = document.createElement("canvas");
    canvas.width = side;
    canvas.height = side;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    if (w === h || mode === "esticar") {
      ctx.drawImage(img, 0, 0, side, side);
    } else if (mode === "recortar") {
      const sx = Math.floor((w - side) / 2);
      const sy = Math.floor((h - side) / 2);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, side, side);
    } else {
      const dx = Math.floor((side - w) / 2);
      const dy = Math.floor((side - h) / 2);
      ctx.drawImage(img, dx, dy, w, h);
    }
    return canvas;
  }

  function renderResizedCanvas(squareCanvas, targetSize) {
    // Redução progressiva em etapas quando a diferença for grande para preservar nitidez
    let current = squareCanvas;
    while (current.width / 2 >= targetSize) {
      const half = document.createElement("canvas");
      half.width = Math.floor(current.width / 2);
      half.height = Math.floor(current.height / 2);
      const hctx = half.getContext("2d");
      hctx.imageSmoothingEnabled = true;
      hctx.imageSmoothingQuality = "high";
      hctx.drawImage(current, 0, 0, half.width, half.height);
      current = half;
    }

    const out = document.createElement("canvas");
    out.width = targetSize;
    out.height = targetSize;
    const ctx = out.getContext("2d");
    ctx.imageSmoothingEnabled = current.width > targetSize;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(current, 0, 0, targetSize, targetSize);
    return out;
  }

  // ---------------- Validação de tamanhos ----------------
  function parseCustomSizes(raw) {
    const parts = raw.trim().split(/[\s,;]+/).filter(Boolean);
    const nums = [];
    for (const p of parts) {
      const clean = p.toLowerCase().replace(/px$/, "");
      if (!/^\d+$/.test(clean)) {
        throw new Error(`Tamanho inválido em "${raw}". Use números, ex.: 30, 72`);
      }
      nums.push(Number(clean));
    }
    return nums;
  }

  function getSelectedSizes() {
    const checked = [];
    sizeCheckboxes.forEach((cb, size) => {
      if (cb.checked) checked.push(size);
    });
    const extras = parseCustomSizes(customSizesInput.value);
    const all = Array.from(new Set([...checked, ...extras])).sort((a, b) => a - b);
    if (all.length === 0) {
      throw new Error("Escolha pelo menos um tamanho.");
    }
    const invalid = all.filter((t) => t < 1 || t > TAMANHO_MAXIMO_ICO);
    if (invalid.length > 0) {
      throw new Error(`Tamanhos fora do intervalo 1–${TAMANHO_MAXIMO_ICO}: ${invalid.join(", ")}`);
    }
    return all;
  }

  // ---------------- Prévia e Miniaturas ----------------
  function drawPreview(squareCanvas) {
    const ctx = previewCanvas.getContext("2d");
    ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    if (!squareCanvas) return;
    ctx.imageSmoothingEnabled = squareCanvas.width > previewCanvas.width;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(squareCanvas, 0, 0, previewCanvas.width, previewCanvas.height);
  }

  function drawMinis(squareCanvas, sizes) {
    minisList.innerHTML = "";
    const small = sizes.filter((t) => t <= MINI_MAX).slice(0, 4);
    if (!squareCanvas || small.length === 0) {
      minisWrap.style.display = "none";
      return;
    }
    minisWrap.style.display = "block";
    small.forEach((t) => {
      const item = document.createElement("div");
      item.className = "mini-item";
      const c = renderResizedCanvas(squareCanvas, t);
      c.style.border = "1px solid var(--border)";
      c.style.borderRadius = "3px";
      const lbl = document.createElement("span");
      lbl.textContent = String(t);
      item.appendChild(c);
      item.appendChild(lbl);
      minisList.appendChild(item);
    });
  }

  // ---------------- Status e UI ----------------
  function setStatus(text, type = "") {
    statusMsg.textContent = text;
    statusMsg.className = type ? `status ${type}` : "status";
  }

  function updateUI() {
    let sizes = [];
    let sizeError = null;
    try {
      sizes = getSelectedSizes();
    } catch (err) {
      sizeError = err.message;
    }

    const mode = getMode();
    const squareCanvas = state.img ? createSquareCanvas(state.img, mode) : null;
    drawPreview(squareCanvas);
    drawMinis(squareCanvas, sizes);

    let ready = false;
    if (!state.img) {
      setStatus("Escolha uma imagem para começar.");
    } else if (sizeError) {
      setStatus(sizeError, "err");
    } else if (!outputNameInput.value.trim()) {
      setStatus("Informe o nome do arquivo .ico de saída.", "warn");
    } else {
      const side = resultingSide(state.img.naturalWidth, state.img.naturalHeight, mode);
      const larger = sizes.filter((t) => t > side);
      const allowUpscale = allowUpscaleInput.checked;

      if (larger.length > 0 && !allowUpscale) {
        if (larger.length === sizes.length) {
          setStatus(
            `A imagem tem só ${side}px: todos os tamanhos escolhidos exigem ampliar. Marque “Permitir ampliar” ou escolha tamanhos menores.`,
            "err"
          );
        } else {
          setStatus(
            `A imagem tem ${side}px; serão ignorados: ${larger.join(", ")}. Marque “Permitir ampliar” para incluí-los.`,
            "warn"
          );
          ready = true;
        }
      } else {
        setStatus(`Pronto para gerar ${sizes.length} tamanho(s): ${sizes.join(", ")} px.`);
        ready = true;
      }
    }

    generateBtn.disabled = !ready;
  }

  document.querySelectorAll('input[name="modo"]').forEach((r) => {
    r.addEventListener("change", updateUI);
  });
  customSizesInput.addEventListener("input", updateUI);
  allowUpscaleInput.addEventListener("change", updateUI);
  outputNameInput.addEventListener("input", () => {
    state.outputEdited = true;
    updateUI();
  });

  // ---------------- Encoder Binário .ICO ----------------
  function canvasToPngBytes(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error("Falha ao codificar imagem PNG."));
          return;
        }
        blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)), reject);
      }, "image/png");
    });
  }

  function buildIcoBlob(entries) {
    // entries: [{ size: number, bytes: Uint8Array }]
    const count = entries.length;
    const headerSize = 6;
    const dirEntrySize = 16;
    let offset = headerSize + count * dirEntrySize;
    const totalSize = offset + entries.reduce((sum, e) => sum + e.bytes.byteLength, 0);

    const buffer = new ArrayBuffer(totalSize);
    const view = new DataView(buffer);
    const out = new Uint8Array(buffer);

    // ICONDIR (6 bytes)
    view.setUint16(0, 0, true);     // reservado = 0
    view.setUint16(2, 1, true);     // tipo = 1 (ICO)
    view.setUint16(4, count, true); // quantidade de imagens

    entries.forEach((entry, idx) => {
      const dirPos = headerSize + idx * dirEntrySize;
      const dim = entry.size === 256 ? 0 : entry.size; // 0 representa 256 no formato ICO
      view.setUint8(dirPos + 0, dim);                       // largura
      view.setUint8(dirPos + 1, dim);                       // altura
      view.setUint8(dirPos + 2, 0);                         // paleta de cores (0 = sem paleta)
      view.setUint8(dirPos + 3, 0);                         // reservado
      view.setUint16(dirPos + 4, 1, true);                  // planos de cor
      view.setUint16(dirPos + 6, 32, true);                 // bits por pixel (RGBA 32-bit)
      view.setUint32(dirPos + 8, entry.bytes.byteLength, true); // tamanho dos dados PNG
      view.setUint32(dirPos + 12, offset, true);            // offset no arquivo

      out.set(entry.bytes, offset);
      offset += entry.bytes.byteLength;
    });

    return new Blob([buffer], { type: "image/x-icon" });
  }

  generateBtn.addEventListener("click", async () => {
    if (!state.img || generateBtn.disabled) return;

    try {
      generateBtn.disabled = true;
      const sizes = getSelectedSizes();
      const mode = getMode();
      const squareCanvas = createSquareCanvas(state.img, mode);
      const side = squareCanvas.width;
      const validSizes = allowUpscaleInput.checked ? sizes : sizes.filter((t) => t <= side);

      if (validSizes.length === 0) {
        throw new Error("Nenhum tamanho válido para gerar.");
      }

      const entries = [];
      for (const size of validSizes) {
        const resized = renderResizedCanvas(squareCanvas, size);
        const pngBytes = await canvasToPngBytes(resized);
        entries.push({ size, bytes: pngBytes });
      }

      const icoBlob = buildIcoBlob(entries);
      let fileName = outputNameInput.value.trim() || "icone.ico";
      if (!fileName.toLowerCase().endsWith(".ico")) {
        fileName += ".ico";
      }

      const url = URL.createObjectURL(icoBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);

      setStatus(`✔ Ícone "${fileName}" gerado (${validSizes.join(", ")} px).`, "ok");
    } catch (err) {
      setStatus(`Erro ao gerar: ${err.message}`, "err");
    } finally {
      updateUI();
    }
  });
})();
