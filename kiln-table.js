// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
/* kiln-table.js — THE ONE TABLE (ROAD-3494) for the assay: an APKTable
   (vendor/apk-table, held to /FrontEnd/shared by check.sh webshared),
   reachable by any script as APKTable.get('dronekiln-assay'). One row per
   METRICS entry; renderAssay() writes the row's values and redraws. Classic
   script after vendor/apk-table/apk-table.js; CommonJS under Node. */
function kilnAssayTable(host, metrics) {
  var rows = metrics.map(function (m) {
    return { k: m.k, label: m.label, note: m.note, sv: '—', dv: '—', srcPend: true, drPend: true, fate: '—', fateCls: 'none' };
  });
  function el(tag, text, cls) { var e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; }
  var table = APKTable.create(host, {
    id: 'dronekiln-assay',
    editable: false,
    sortable: false,
    toolbar: false,
    columns: [
      { key: 'label', label: 'Measure', cellClass: function () { return 'm'; },
        render: function (v, r) { var f = el('span', ''); f.appendChild(el('b', v)); f.appendChild(el('span', r.note)); return f; } },
      { key: 'sv', label: 'Source', cellClass: function (v, r) { return 'v src' + (r.srcPend ? ' pend' : ''); } },
      { key: 'dv', label: 'Drone', cellClass: function (v, r) { return 'v dr' + (r.drPend ? ' pend' : ''); } },
      { key: 'fate', label: 'Fate', render: function (v, r) { return el('span', v, 'chip ' + r.fateCls); } },
    ],
    rows: rows,
  });
  return {
    table: table,
    /** One measure's values; call draw() once all are set. */
    set: function (k, sv, dv, srcPend, drPend, fate, fateCls) {
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].k !== k) continue;
        rows[i].sv = sv; rows[i].dv = dv; rows[i].srcPend = !!srcPend; rows[i].drPend = !!drPend;
        rows[i].fate = fate; rows[i].fateCls = fateCls;
      }
    },
    draw: function () { table.setRows(rows); },
  };
}

if (typeof module !== 'undefined' && module.exports) module.exports = { kilnAssayTable: kilnAssayTable };
