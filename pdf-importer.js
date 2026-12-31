/* ============================================================
   CLIENT-SIDE PDF TIMETABLE IMPORTER (Powered by PDF.js)
   Works 100% in the browser — zero backend, GitHub Pages ready!
   Designed for GCET/CVM & similar grid-based college PDFs.
   ============================================================ */

(() => {
  const IMPORT_KEY = 'sem6_custom_tt_v1';
  const PDFJS_CDN = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
  const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
  const DAY_NAMES = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const HERO_POOL = ['spiderman', 'thor', 'ironman', 'doom'];
  const THEME_POOL = ['pe', 'ml', 'iot', 'ins', 'mpr', 'oe'];

  let pdfjsPromise = null;

  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfjsPromise) return pdfjsPromise;
    pdfjsPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = PDFJS_CDN;
      s.onload = () => {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
          resolve(window.pdfjsLib);
        } else {
          reject(new Error('PDF.js failed to initialize'));
        }
      };
      s.onerror = () => reject(new Error('Could not load PDF parser (check internet connection).'));
      document.head.appendChild(s);
    });
    return pdfjsPromise;
  }

  function parseTimeToMin(hStr, mStr, ampm) {
    let h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    const ap = (ampm || '').toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    else if (ap === 'am' && h === 12) h = 0;
    else if (!ap && h >= 1 && h <= 7) h += 12; // College afternoon heuristic (1:25 -> 13:25)
    return h * 60 + m;
  }

  function format12(min) {
    const h24 = Math.floor(min / 60) % 24;
    const m = min % 60;
    const ap = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 || 12;
    return `${h12}:${String(m).padStart(2, '0')} ${ap}`;
  }

  function titleCaseDay(upper) {
    return upper.charAt(0) + upper.slice(1).toLowerCase();
  }

  // Group raw PDF text items into clean visual lines/tokens
  function extractItems(textContent) {
    return textContent.items
      .map((it) => {
        const str = (it.str || '').trim();
        if (!str) return null;
        return {
          text: str,
          x: it.transform[4],
          y: it.transform[5],
          w: it.width || 0,
          h: it.height || 0
        };
      })
      .filter(Boolean);
  }

  function findDayColumns(items) {
    const found = [];
    for (const it of items) {
      const upper = it.text.toUpperCase().replace(/[^A-Z]/g, '');
      if (DAY_NAMES.includes(upper)) {
        if (!found.some((f) => f.key === upper)) {
          found.push({
            key: upper,
            name: titleCaseDay(upper),
            x: it.x + it.w / 2,
            y: it.y
          });
        }
      }
    }
    found.sort((a, b) => a.x - b.x);
    if (found.length < 3) return [];

    return found.map((d, i) => {
      const prevGap = i === 0 ? (found[1].x - d.x) / 2 : (d.x - found[i - 1].x) / 2;
      const nextGap = i === found.length - 1 ? (d.x - found[i - 1].x) / 2 : (found[i + 1].x - d.x) / 2;
      return {
        ...d,
        xMin: d.x - prevGap,
        xMax: d.x + nextGap
      };
    });
  }

  function findTimeRows(items, maxDayX) {
    const timeRe = /(\d{1,2})[:.](\d{2})\s*(am|pm)?\s*(?:to|-|–)\s*(\d{1,2})[:.](\d{2})\s*(am|pm)?/i;
    // Collect leftmost items near the time column
    const leftItems = items
      .filter((it) => it.x < (maxDayX || 999))
      .sort((a, b) => b.y - a.y || a.x - b.x);

    // Group nearby items on the same horizontal line (within 4pt Y)
    const lines = [];
    for (const it of leftItems) {
      let line = lines.find((l) => Math.abs(l.y - it.y) <= 4);
      if (!line) {
        line = { y: it.y, parts: [] };
        lines.push(line);
      }
      line.parts.push(it);
    }

    const rows = [];
    for (const line of lines) {
      const joined = line.parts.sort((a, b) => a.x - b.x).map((p) => p.text).join(' ');
      const m = joined.match(timeRe);
      if (m) {
        const startMin = parseTimeToMin(m[1], m[2], m[3] || m[6]);
        const endMin = parseTimeToMin(m[4], m[5], m[6] || m[3]);
        if (endMin > startMin) {
          rows.push({
            y: line.y,
            startMin,
            endMin,
            label: `${format12(startMin)} – ${format12(endMin)}`,
            short: format12(startMin).replace(/\s*(AM|PM)/, ''),
            isBreak: /break|lunch|recess/i.test(joined) || (startMin >= 740 && startMin <= 775 && endMin - startMin >= 30 && endMin - startMin <= 60)
          });
        }
      }
    }

    // Deduplicate closely overlapping rows and sort top-to-bottom (descending Y in PDF coords)
    rows.sort((a, b) => b.y - a.y);
    const unique = [];
    for (const r of rows) {
      if (!unique.some((u) => Math.abs(u.startMin - r.startMin) < 5 && Math.abs(u.endMin - r.endMin) < 5)) {
        unique.push(r);
      }
    }

    return unique.map((r, i) => {
      const topGap = i === 0 ? 18 : (unique[i - 1].y - r.y) / 2;
      const botGap = i === unique.length - 1 ? 18 : (r.y - unique[i + 1].y) / 2;
      return {
        ...r,
        id: i,
        yTop: r.y + topGap,
        yBottom: r.y - botGap
      };
    });
  }

  function extractMeta(items) {
    const fullText = items.map((i) => i.text).join(' ');
    const progMatch = fullText.match(/Program\s*:\s*([A-Z0-9.\s]+?)(?=Semester|Div|Room|Effective|$)/i);
    const semMatch = fullText.match(/Semester\s*:\s*(\d+)/i);
    const divMatch = fullText.match(/Div(?:\s*No)?\s*:\s*([A-Z0-9]+)/i);
    const roomMatch = fullText.match(/Room(?:\s*No)?\s*:\s*([A-Z0-9]+)/i);
    return {
      program: progMatch ? progMatch[1].trim() : 'Imported Class',
      semester: semMatch ? `Semester ${semMatch[1]}` : '',
      division: divMatch ? `Div ${divMatch[1]}` : '',
      defaultRoom: roomMatch ? roomMatch[1].trim() : 'Check PDF'
    };
  }

  function extractLegends(items) {
    const subjects = {};
    const faculty = {};
    // Pair lines near the bottom of the PDF
    const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    for (const it of sorted) {
      let line = lines.find((l) => Math.abs(l.y - it.y) <= 3.5);
      if (!line) {
        line = { y: it.y, parts: [] };
        lines.push(line);
      }
      line.parts.push(it);
    }

    for (const line of lines) {
      const txt = line.parts.sort((a, b) => a.x - b.x).map((p) => p.text).join(' ');
      // Subject code -> name (e.g. 202046708 INFORMATION NETWORK SECURITY)
      const codeRe = /(\d{7,10})\s+([A-Za-z][A-Za-z0-9 &()/-]{3,42})/g;
      let cm;
      while ((cm = codeRe.exec(txt)) !== null) {
        const name = cm[2].replace(/\s+\d+\s+\d+\s+\d+\s+\d+.*$/, '').trim();
        if (name.length >= 4 && !/Prepared|Verified|Principal/i.test(name)) {
          subjects[cm[1]] = name;
        }
      }
      // Faculty abbr - Name (e.g. RP - MR. RAHUL PATEL)
      const facRe = /\b([A-Z]{2,4})\s*[-–]\s*((?:DR\.|MR\.|MS\.|MRS\.|PROF\.)\s*[A-Z][A-Za-z\s]{3,28})/gi;
      let fm;
      while ((fm = facRe.exec(txt)) !== null) {
        faculty[fm[1].toUpperCase()] = fm[2].trim();
      }
    }
    return { subjects, faculty };
  }

  function parseGrid(items, dayCols, timeRows, meta, legends) {
    const schedule = {};
    const subjectMap = {};
    let colorIdx = 0;

    dayCols.forEach((d) => {
      schedule[d.name] = [];
    });

    const minTableY = timeRows[timeRows.length - 1].yBottom;
    const maxTableY = dayCols[0].y - 6;

    const getSubjectKey = (rawLabel, rawCode) => {
      const clean = (rawCode || rawLabel || 'CLASS').toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 12) || 'CLASS';
      if (!subjectMap[clean]) {
        const fullName = (rawCode && legends.subjects[rawCode]) || rawLabel || clean;
        const hero = HERO_POOL[colorIdx % HERO_POOL.length];
        const theme = /break/i.test(fullName) ? 'break' : THEME_POOL[colorIdx % THEME_POOL.length];
        colorIdx++;
        subjectMap[clean] = {
          key: clean,
          code: rawCode || clean,
          name: fullName,
          short: rawLabel && rawLabel.length <= 16 ? rawLabel : (rawCode || clean),
          ltpc: '—',
          credits: 0,
          hero,
          theme,
          defaultRoom: meta.defaultRoom,
          type: 'Imported'
        };
      }
      return clean;
    };

    for (const day of dayCols) {
      for (const row of timeRows) {
        if (row.isBreak) continue;
        const cellItems = items
          .filter(
            (it) =>
              it.x + it.w / 2 >= day.xMin &&
              it.x + it.w / 2 < day.xMax &&
              it.y <= Math.min(row.yTop, maxTableY) &&
              it.y >= Math.max(row.yBottom, minTableY)
          )
          .sort((a, b) => b.y - a.y || a.x - b.x);

        if (!cellItems.length) continue;
        const cellText = cellItems.map((i) => i.text).join(' ').replace(/\s+/g, ' ').trim();
        if (/^break$/i.test(cellText) || cellText.length < 2) continue;

        const codeMatch = cellText.match(/\b(\d{7,10})\b/);
        const roomMatch = cellText.match(/\b([A-F]\d{3}[A-Z]?)\b/);
        const isLab = /\b(1[A-D]\d{2}|LAB|MPR|BATCH)\b/i.test(cellText);
        const code = codeMatch ? codeMatch[1] : '';
        let shortLabel = code && legends.subjects[code]
          ? legends.subjects[code].split(/\s+/).map((w) => w[0]).join('').slice(0, 5).toUpperCase()
          : cellItems[0].text.slice(0, 14);
        if (/minor\s*lab/i.test(cellText)) shortLabel = 'Minor Lab';
        else if (/minor/i.test(cellText)) shortLabel = 'Minor Lect';
        else if (/oe\s*lab/i.test(cellText)) shortLabel = 'OE Lab';
        else if (/^oe$/i.test(cellText)) shortLabel = 'OE';

        // Pick faculty abbreviation if present
        let fac = '';
        for (const abbr of Object.keys(legends.faculty)) {
          if (new RegExp(`\\b${abbr}\\b`).test(cellText)) {
            fac = abbr;
            break;
          }
        }

        const subjKey = getSubjectKey(shortLabel, code);
        schedule[day.name].push({
          slotStart: row.id,
          slotEnd: row.id,
          kind: isLab ? 'importedLab' : 'lecture',
          subject: subjKey,
          faculty: fac,
          room: roomMatch ? roomMatch[1] : meta.defaultRoom,
          note: cellText.length > 18 ? cellText.slice(0, 80) : ''
        });
      }
    }

    const totalClasses = Object.values(schedule).reduce((sum, arr) => sum + arr.length, 0);
    return {
      meta,
      days: dayCols.map((d) => d.name),
      timeSlots: timeRows.map((r) => ({
        id: r.id,
        label: r.label,
        short: r.short,
        startMin: r.startMin,
        endMin: r.endMin,
        isBreak: r.isBreak
      })),
      subjects: subjectMap,
      faculty: legends.faculty,
      schedule,
      totalClasses
    };
  }

  async function parsePdfFile(file) {
    const pdfjsLib = await loadPdfJs();
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    const page = await pdf.getPage(1);
    const content = await page.getTextContent();
    const items = extractItems(content);

    if (items.length < 15) {
      throw new Error('This PDF looks like a scanned image without selectable text. Please upload the digital PDF exported from Excel/Word.');
    }

    const dayCols = findDayColumns(items);
    if (!dayCols.length) {
      throw new Error('Could not find day columns (MONDAY–FRIDAY/SATURDAY) in this PDF.');
    }

    const timeRows = findTimeRows(items, dayCols[0].xMin + 15);
    if (timeRows.length < 3) {
      throw new Error('Could not detect time slot rows (e.g. 9:05 to 9:55) in this PDF.');
    }

    const meta = extractMeta(items);
    const legends = extractLegends(items);
    const parsed = parseGrid(items, dayCols, timeRows, meta, legends);
    if (parsed.totalClasses === 0) {
      throw new Error('Detected grid headers, but no class entries could be read.');
    }
    return parsed;
  }

  function loadSavedImport() {
    try {
      return JSON.parse(localStorage.getItem(IMPORT_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function saveImport(data) {
    localStorage.setItem(IMPORT_KEY, JSON.stringify(data));
  }

  function clearImport() {
    localStorage.removeItem(IMPORT_KEY);
  }

  window.PDFTimetableImporter = {
    IMPORT_KEY,
    parsePdfFile,
    loadSavedImport,
    saveImport,
    clearImport
  };
})();
